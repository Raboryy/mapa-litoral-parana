/**
 * @file Roteador SPA baseado em History API (URLs limpas):
 * - Um único listener delegado de links internos
 * - Preserva skip links (#conteudo-principal) e âncoras locais (#...)
 * - Migração segura de hash legado (/#slug) via replaceState apenas para slugs válidos
 * - Primeira carga sem mover foco nem anunciar em aria-live; navegações seguintes fazem ambos
 * - Controle de concorrência com AbortController + token de navegação
 * - Restauração de rolagem no Voltar/Avançar e topo em novas navegações
 */

import { announce, moveFocusToElement, restoreScroll, scrollToTop } from './utils/a11y.js';

export const DEFAULT_ABA_SLUG = 'historia';

/**
 * Normaliza o pathname removendo barras extras finais (exceto na raiz "/").
 *
 * @param {string} pathname
 * @returns {string}
 */
export function normalizePath(pathname) {
  if (!pathname || pathname === '/') return '/';
  const withLeadingSlash = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const trimmed = withLeadingSlash.replace(/\/+$/, '');
  return trimmed || '/';
}

/**
 * Resolve o objeto de rota a partir do pathname e das listas de slugs válidos.
 *
 * @param {string} pathname
 * @param {{ validMunicipios?: Set<string> | string[], validAbas?: Set<string> | string[] }} [config={}]
 * @returns {{
 *   name: 'home' | 'municipio' | 'not-found',
 *   path: string,
 *   municipioSlug: string | null,
 *   abaSlug: string | null,
 *   isDefaultAba: boolean
 * }}
 */
export function parseRoute(pathname, { validMunicipios = [], validAbas = [] } = {}) {
  const municipiosSet = validMunicipios instanceof Set ? validMunicipios : new Set(validMunicipios);
  const abasSet = validAbas instanceof Set ? validAbas : new Set(validAbas);

  const path = normalizePath(pathname);
  if (path === '/') {
    return {
      name: 'home',
      path: '/',
      municipioSlug: null,
      abaSlug: null,
      isDefaultAba: false
    };
  }

  const segments = path
    .slice(1)
    .split('/')
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });

  if (segments.length === 1) {
    const [municipioSlug] = segments;
    if (municipiosSet.has(municipioSlug)) {
      return {
        name: 'municipio',
        path: `/${municipioSlug}`,
        municipioSlug,
        abaSlug: DEFAULT_ABA_SLUG,
        isDefaultAba: true
      };
    }
  }

  if (segments.length === 2) {
    const [municipioSlug, abaSlug] = segments;
    if (municipiosSet.has(municipioSlug) && abasSet.has(abaSlug)) {
      return {
        name: 'municipio',
        path: `/${municipioSlug}/${abaSlug}`,
        municipioSlug,
        abaSlug,
        isDefaultAba: false
      };
    }
  }

  return {
    name: 'not-found',
    path,
    municipioSlug: null,
    abaSlug: null,
    isDefaultAba: false
  };
}

/**
 * Converte hash legado (ex.: /#pontal-do-parana) para URL limpa via replaceState
 * somente quando o slug do município existir no conjunto válido.
 * Hashes desconhecidos ou âncoras (ex.: #conteudo-principal) são ignorados.
 *
 * @param {Set<string>} validMunicipios
 * @returns {boolean} True se houve conversão via replaceState.
 */
function migrateLegacyHash(validMunicipios) {
  if (typeof window === 'undefined') return false;

  const currentPath = normalizePath(window.location.pathname);
  const rawHash = window.location.hash;

  if (currentPath !== '/' || !rawHash || rawHash === '#') {
    return false;
  }

  const candidateSlug = rawHash.slice(1).replace(/^\/+|\/+$/g, '');
  if (!candidateSlug || !validMunicipios.has(candidateSlug)) {
    return false;
  }

  const targetUrl = `/${candidateSlug}${window.location.search}`;
  window.history.replaceState(window.history.state, '', targetUrl);
  return true;
}

/**
 * Cria e controla o roteador SPA.
 *
 * @param {object} options
 * @param {Iterable<string>} options.validMunicipios
 * @param {Iterable<string>} options.validAbas
 * @param {(context: {
 *   route: ReturnType<typeof parseRoute>,
 *   isInitial: boolean,
 *   isPopState: boolean,
 *   signal: AbortSignal,
 *   token: number
 * }) => Promise<{ announcement?: string | false, focusMain?: boolean } | void> | { announcement?: string | false, focusMain?: boolean } | void} options.onRoute
 */
export function createRouter({ validMunicipios, validAbas, onRoute }) {
  const municipiosSet = new Set(validMunicipios);
  const abasSet = new Set(validAbas);

  /** @type {Map<number, number>} */
  const scrollPositions = new Map();

  let historyKeyCounter = 1;
  let currentHistoryKey = historyKeyCounter;
  let navigationToken = 0;
  /** @type {AbortController | null} */
  let activeController = null;
  let started = false;

  /**
   * Garante que a entrada atual de history.state possua uma chave numérica para rastrear rolagem.
   *
   * @returns {number}
   */
  function ensureHistoryKey() {
    const existingKey = window.history.state?.__routerKey;
    if (typeof existingKey === 'number') {
      currentHistoryKey = existingKey;
      if (existingKey >= historyKeyCounter) {
        historyKeyCounter = existingKey + 1;
      }
      return existingKey;
    }

    const nextKey = historyKeyCounter++;
    currentHistoryKey = nextKey;
    const nextState = {
      ...(window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {}),
      __routerKey: nextKey
    };
    window.history.replaceState(nextState, '', window.location.href);
    return nextKey;
  }

  /**
   * Salva a posição atual de rolagem para a entrada de histórico ativa.
   */
  function saveCurrentScrollPosition() {
    if (typeof window === 'undefined') return;
    scrollPositions.set(currentHistoryKey, window.scrollY || 0);
  }

  /**
   * Executa o pipeline da rota com cancelamento de corridas, foco, aria-live e rolagem.
   *
   * @param {string} pathname
   * @param {{ isInitial?: boolean, isPopState?: boolean, preserveScroll?: boolean, targetScrollY?: number }} [meta={}]
   */
  async function dispatch(
    pathname,
    { isInitial = false, isPopState = false, preserveScroll = false, targetScrollY = 0 } = {}
  ) {
    if (activeController) {
      activeController.abort();
    }

    const controller = new AbortController();
    activeController = controller;
    const token = ++navigationToken;

    const route = parseRoute(pathname, {
      validMunicipios: municipiosSet,
      validAbas: abasSet
    });

    const result = await onRoute({
      route,
      isInitial,
      isPopState,
      signal: controller.signal,
      token
    });

    if (token !== navigationToken || controller.signal.aborted) {
      return;
    }

    if (!isInitial) {
      if (isPopState) {
        restoreScroll(targetScrollY);
      } else if (!preserveScroll) {
        scrollToTop();
      }

      if (result?.focusMain !== false) {
        const targetSelector =
          typeof result?.focusTarget === 'string' && result.focusTarget
            ? result.focusTarget
            : '#conteudo-principal';
        if (!moveFocusToElement(targetSelector)) {
          moveFocusToElement('#conteudo-principal');
        }
      }

      if (result?.announcement !== false) {
        const message =
          typeof result?.announcement === 'string' && result.announcement.trim()
            ? result.announcement
            : document.title;
        if (message) {
          announce(message);
        }
      }
    }
  }

  /**
   * Navega programaticamente para uma rota interna.
   *
   * @param {string} to
   * @param {{ replace?: boolean, preserveScroll?: boolean }} [options={}]
   * @returns {Promise<void>}
   */
  async function navigate(to, { replace = false, preserveScroll = false } = {}) {
    const targetUrl = new URL(to, window.location.origin);
    const currentUrl = new URL(window.location.href);

    if (targetUrl.origin !== currentUrl.origin) {
      window.location.assign(targetUrl.href);
      return;
    }

    const targetFullPath = `${normalizePath(targetUrl.pathname)}${targetUrl.search}${targetUrl.hash}`;
    const currentFullPath = `${normalizePath(currentUrl.pathname)}${currentUrl.search}${currentUrl.hash}`;

    if (targetFullPath === currentFullPath) {
      return;
    }

    saveCurrentScrollPosition();

    if (replace) {
      const nextState = {
        ...(window.history.state && typeof window.history.state === 'object'
          ? window.history.state
          : {}),
        __routerKey: currentHistoryKey
      };
      window.history.replaceState(nextState, '', targetFullPath);
    } else {
      const nextKey = historyKeyCounter++;
      currentHistoryKey = nextKey;
      window.history.pushState({ __routerKey: nextKey }, '', targetFullPath);
    }

    await dispatch(targetUrl.pathname, {
      isInitial: false,
      isPopState: false,
      preserveScroll
    });
  }

  /**
   * Listener delegado único para interceptação segura de links internos.
   *
   * @param {MouseEvent} event
   */
  function handleDocumentClick(event) {
    if (event.defaultPrevented) return;
    if (event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;

    const link = event.target.closest('a[href]');
    if (!(link instanceof HTMLAnchorElement)) return;

    if (link.hasAttribute('download')) return;
    if (link.target && link.target !== '_self') return;
    if (link.dataset.routerIgnore === 'true') return;

    const relTokens = (link.getAttribute('rel') || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (relTokens.includes('external')) return;

    const rawHref = (link.getAttribute('href') || '').trim();
    if (!rawHref || rawHref.startsWith('#')) {
      return;
    }

    let url;
    try {
      url = new URL(link.href, window.location.href);
    } catch {
      return;
    }

    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    if (url.origin !== window.location.origin) return;

    const currentUrl = new URL(window.location.href);
    if (
      normalizePath(url.pathname) === normalizePath(currentUrl.pathname) &&
      url.search === currentUrl.search &&
      url.hash
    ) {
      return;
    }

    event.preventDefault();
    void navigate(`${normalizePath(url.pathname)}${url.search}${url.hash}`);
  }

  /**
   * Handler de navegação pelo histórico do navegador (Voltar/Avançar).
   *
   * @param {PopStateEvent} event
   */
  function handlePopState(event) {
    saveCurrentScrollPosition();

    const stateKey = event.state?.__routerKey;
    const restoredKey = typeof stateKey === 'number' ? stateKey : ensureHistoryKey();
    currentHistoryKey = restoredKey;

    const savedScrollY = scrollPositions.get(restoredKey) ?? 0;

    void dispatch(window.location.pathname, {
      isInitial: false,
      isPopState: true,
      targetScrollY: savedScrollY
    });
  }

  /**
   * Inicia o roteador, converte hash legado válido e despacha a rota inicial.
   *
   * @returns {Promise<void>}
   */
  async function start() {
    if (started) return;
    started = true;

    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    migrateLegacyHash(municipiosSet);
    ensureHistoryKey();

    document.addEventListener('click', handleDocumentClick);
    window.addEventListener('popstate', handlePopState);

    await dispatch(window.location.pathname, {
      isInitial: true,
      isPopState: false
    });
  }

  /**
   * Encerra listeners e cancela qualquer navegação em voo.
   */
  function destroy() {
    if (!started) return;
    started = false;

    if (activeController) {
      activeController.abort();
      activeController = null;
    }

    document.removeEventListener('click', handleDocumentClick);
    window.removeEventListener('popstate', handlePopState);
  }

  /**
   * Reexecuta o pipeline da rota atual (útil para retry após falha de rede).
   *
   * @returns {Promise<void>}
   */
  async function reload() {
    await dispatch(window.location.pathname, {
      isInitial: false,
      isPopState: false,
      preserveScroll: true
    });
  }

  return {
    start,
    destroy,
    navigate,
    reload,
    getCurrentRoute: () =>
      parseRoute(window.location.pathname, {
        validMunicipios: municipiosSet,
        validAbas: abasSet
      })
  };
}
