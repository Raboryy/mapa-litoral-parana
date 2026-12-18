/**
 * @file Painel de destaque interativo acoplado ao mapa (Spotlight)
 * com navegação Anterior/Próximo, controle WCAG 2.2.2 (Pausar/Retomar rotação)
 * e ciclo automático que respeita prefers-reduced-motion e visibilitychange.
 */

import { el, svgEl } from '../utils/dom.js';
import { prefersReducedMotion } from '../utils/a11y.js';
import { SPOTLIGHT_CYCLE_INTERVAL_MS } from '../state.js';

/**
 * Cria um ícone SVG decorativo de traço para os botões do painel.
 *
 * @param {string} pathD
 * @returns {SVGElement}
 */
function createOutlineIcon(pathD) {
  return svgEl(
    'svg',
    {
      className: 'w-4 h-4',
      fill: 'none',
      stroke: 'currentColor',
      viewBox: '0 0 24 24',
      'aria-hidden': 'true',
      focusable: 'false'
    },
    svgEl('path', {
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-width': '2.5',
      d: pathD
    })
  );
}

/**
 * Cria o ícone SVG de pausar ou retomar rotação.
 *
 * @param {boolean} isPaused
 * @returns {SVGElement}
 */
function createToggleCycleIcon(isPaused) {
  if (isPaused) {
    return svgEl(
      'svg',
      {
        className: 'w-4 h-4',
        fill: 'currentColor',
        viewBox: '0 0 24 24',
        'aria-hidden': 'true',
        focusable: 'false'
      },
      svgEl('path', { d: 'M8 5.5v13l10.5-6.5L8 5.5z' })
    );
  }

  return svgEl(
    'svg',
    {
      className: 'w-4 h-4',
      fill: 'currentColor',
      viewBox: '0 0 24 24',
      'aria-hidden': 'true',
      focusable: 'false'
    },
    svgEl('rect', { x: '6', y: '5', width: '4', height: '14', rx: '1' }),
    svgEl('rect', { x: '14', y: '5', width: '4', height: '14', rx: '1' })
  );
}

/**
 * Constrói a estrutura DOM do painel de destaque do mapa sem innerHTML.
 *
 * @param {Record<string, unknown>} municipio
 * @returns {HTMLElement}
 */
export function buildSpotlightElement(municipio) {
  const corUi = String(municipio.corUi || municipio.corMapa || '#113524');

  const badge = el(
    'span',
    {
      id: 'spotlight-badge',
      className:
        'municipio-surface w-10 h-10 rounded-xl flex items-center justify-center font-display font-extrabold text-sm shrink-0 border-2 border-ink',
      dataset: { temaCor: corUi },
      'aria-hidden': 'true'
    },
    String(municipio.id || '')
  );

  const nome = el(
    'h2',
    {
      id: 'spotlight-nome',
      className: 'font-nav-clean font-extrabold text-base sm:text-lg text-ink leading-tight'
    },
    String(municipio.nome || '')
  );

  const vocacao = el(
    'span',
    {
      id: 'spotlight-vocacao',
      className:
        'text-[11px] font-nav-clean font-bold px-2 py-0.5 rounded-md bg-cream text-forest border border-ink/25'
    },
    String(municipio.vocacao || '')
  );

  const desc = el(
    'p',
    {
      id: 'spotlight-desc',
      className: 'text-xs sm:text-sm text-ink/85 mt-0.5 line-clamp-2'
    },
    String(municipio.subtitulo || '')
  );

  const infoCol = el(
    'div',
    { className: 'flex items-start sm:items-center gap-3 min-w-0' },
    badge,
    el(
      'div',
      { className: 'min-w-0' },
      el('div', { className: 'flex items-center gap-2 flex-wrap' }, nome, vocacao),
      desc
    )
  );

  const btnToggleCycle = el(
    'button',
    {
      type: 'button',
      'data-spotlight-toggle-cycle': 'true',
      'aria-pressed': 'false',
      'aria-label': 'Pausar rotação',
      title: 'Pausar rotação',
      className:
        'w-10 h-10 rounded-xl bg-cream hover:bg-ochre text-ink border-2 border-ink flex items-center justify-center transition-colors shrink-0'
    },
    createToggleCycleIcon(false)
  );

  const btnPrev = el(
    'button',
    {
      type: 'button',
      'data-spotlight-prev': 'true',
      'aria-label': 'Município anterior',
      title: 'Município anterior',
      className:
        'w-10 h-10 rounded-xl bg-cream hover:bg-ochre text-ink border-2 border-ink flex items-center justify-center transition-colors shrink-0'
    },
    createOutlineIcon('M15 19l-7-7 7-7')
  );

  const btnNext = el(
    'button',
    {
      type: 'button',
      'data-spotlight-next': 'true',
      'aria-label': 'Próximo município',
      title: 'Próximo município',
      className:
        'w-10 h-10 rounded-xl bg-cream hover:bg-ochre text-ink border-2 border-ink flex items-center justify-center transition-colors shrink-0'
    },
    createOutlineIcon('M9 5l7 7-7 7')
  );

  const ctaLink = el(
    'a',
    {
      id: 'spotlight-cta',
      href: `/${municipio.slug}`,
      className:
        'flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-xl bg-forest hover:bg-terracotta text-cream hover:text-ink border-2 border-ink shadow-gravura-ink font-nav-clean text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap'
    },
    el('span', {}, 'Explorar'),
    createOutlineIcon('M13 7l5 5m0 0l-5 5m5-5H6')
  );

  const actionsCol = el(
    'div',
    { className: 'flex items-center gap-2 shrink-0' },
    btnToggleCycle,
    btnPrev,
    btnNext,
    ctaLink
  );

  return el(
    'div',
    {
      id: 'spotlight-bar',
      className:
        'px-4 sm:px-6 py-4 bg-cream-dark border-t-2 border-ink flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 surface-light'
    },
    infoCol,
    actionsCol
  );
}

/**
 * Monta ou hidrata o painel Spotlight e gerencia o ciclo automático acessível.
 *
 * @param {object} options
 * @param {Array<Record<string, unknown>>} options.municipios
 * @param {string} [options.initialId]
 * @param {(municipioId: string) => void} [options.onChange]
 * @param {number} [options.intervalMs]
 * @param {HTMLElement | null} [options.existingElement=null]
 * @returns {{
 *   element: HTMLElement,
 *   setMunicipio: (municipio: Record<string, unknown>) => void,
 *   step: (delta: number) => void,
 *   startAutoCycle: () => void,
 *   pauseTemporary: (source: string) => void,
 *   resumeTemporary: (source: string) => void,
 *   stopAutoCycle: () => void,
 *   resumeAutoCycle: () => void,
 *   destroy: () => void
 * }}
 */
export function createSpotlight({
  municipios,
  initialId,
  onChange,
  intervalMs = SPOTLIGHT_CYCLE_INTERVAL_MS,
  existingElement = null
}) {
  const initialMunicipio =
    municipios.find((m) => String(m.id) === String(initialId)) || municipios[0];

  const element = existingElement || buildSpotlightElement(initialMunicipio);

  const badgeEl = element.querySelector('#spotlight-badge');
  const nomeEl = element.querySelector('#spotlight-nome');
  const vocacaoEl = element.querySelector('#spotlight-vocacao');
  const descEl = element.querySelector('#spotlight-desc');
  const ctaEl = element.querySelector('#spotlight-cta');
  const toggleBtn = element.querySelector('[data-spotlight-toggle-cycle]');
  const prevBtn = element.querySelector('[data-spotlight-prev]');
  const nextBtn = element.querySelector('[data-spotlight-next]');

  let currentId = String(initialMunicipio?.id || '');
  /** @type {number | null} */
  let timerId = null;
  let userPaused = false;
  let destroyed = false;
  /** @type {Set<string>} */
  const tempPauseSources = new Set();

  /**
   * Sincroniza o botão WCAG 2.2.2 (Pausar rotação / Retomar rotação) com o estado atual.
   */
  function syncToggleButton() {
    if (!(toggleBtn instanceof HTMLButtonElement)) return;

    const reducedMotion = prefersReducedMotion();
    const isEffectivelyPaused = userPaused || reducedMotion;
    const label = reducedMotion
      ? 'Rotação pausada (movimento reduzido ativo)'
      : isEffectivelyPaused
        ? 'Retomar rotação'
        : 'Pausar rotação';

    toggleBtn.setAttribute('aria-pressed', isEffectivelyPaused ? 'true' : 'false');
    toggleBtn.setAttribute('aria-label', label);
    toggleBtn.setAttribute('title', label);
    toggleBtn.disabled = reducedMotion;

    toggleBtn.className = reducedMotion
      ? 'w-10 h-10 rounded-xl bg-cream/70 text-ink/75 border-2 border-ink/70 flex items-center justify-center shrink-0 cursor-not-allowed'
      : isEffectivelyPaused
        ? 'w-10 h-10 rounded-xl bg-ochre hover:bg-cream text-ink border-2 border-ink flex items-center justify-center transition-colors shrink-0'
        : 'w-10 h-10 rounded-xl bg-cream hover:bg-ochre text-ink border-2 border-ink flex items-center justify-center transition-colors shrink-0';

    toggleBtn.replaceChildren(createToggleCycleIcon(isEffectivelyPaused));
  }

  /**
   * Atualiza visualmente os dados do município destacado no painel.
   *
   * @param {Record<string, unknown>} municipio
   */
  function setMunicipio(municipio) {
    if (!municipio) return;
    currentId = String(municipio.id);

    const corUi = String(municipio.corUi || municipio.corMapa || '#113524');

    if (badgeEl instanceof HTMLElement) {
      badgeEl.textContent = currentId;
      badgeEl.dataset.temaCor = corUi;
    }

    if (nomeEl instanceof HTMLElement) {
      nomeEl.textContent = String(municipio.nome || '');
    }

    if (vocacaoEl instanceof HTMLElement) {
      vocacaoEl.textContent = String(municipio.vocacao || '');
    }

    if (descEl instanceof HTMLElement) {
      descEl.textContent = String(municipio.subtitulo || '');
    }

    if (ctaEl instanceof HTMLAnchorElement) {
      ctaEl.setAttribute('href', `/${municipio.slug}`);
      ctaEl.setAttribute('aria-label', `Explorar ${municipio.nome}`);
    }
  }

  /**
   * Avança ou retrocede no carrossel circular dos municípios.
   *
   * @param {number} delta
   */
  function step(delta) {
    if (municipios.length === 0) return;
    const currentIndex = Math.max(
      0,
      municipios.findIndex((m) => String(m.id) === currentId)
    );
    const nextIndex = (currentIndex + delta + municipios.length) % municipios.length;
    const nextMunicipio = municipios[nextIndex];
    setMunicipio(nextMunicipio);
    onChange?.(String(nextMunicipio.id));
  }

  function clearTimer() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function canRunAutoCycle() {
    if (destroyed || userPaused || tempPauseSources.size > 0 || municipios.length <= 1) {
      return false;
    }
    if (prefersReducedMotion()) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    return true;
  }

  function startAutoCycle() {
    clearTimer();
    syncToggleButton();
    if (!canRunAutoCycle()) return;

    timerId = window.setInterval(() => {
      if (!canRunAutoCycle()) {
        clearTimer();
        return;
      }
      step(1);
    }, intervalMs);
  }

  /**
   * Pausa temporariamente o ciclo enquanto o usuário explora com mouse ou foco de teclado.
   *
   * @param {string} source
   */
  function pauseTemporary(source) {
    tempPauseSources.add(source);
    clearTimer();
  }

  /**
   * Retoma o ciclo após saída de mouse ou perda de foco, caso não haja pausa definitiva.
   *
   * @param {string} source
   */
  function resumeTemporary(source) {
    tempPauseSources.delete(source);
    if (canRunAutoCycle()) {
      startAutoCycle();
    }
  }

  /**
   * Para definitivamente o ciclo (botões Anterior/Próximo, toque em território ou botão Pausar).
   */
  function stopAutoCycle() {
    userPaused = true;
    clearTimer();
    syncToggleButton();
  }

  /**
   * Retoma o ciclo manualmente a partir do botão "Retomar rotação".
   */
  function resumeAutoCycle() {
    userPaused = false;
    syncToggleButton();
    startAutoCycle();
  }

  const handleToggleClick = () => {
    if (prefersReducedMotion()) {
      syncToggleButton();
      return;
    }

    if (userPaused) {
      resumeAutoCycle();
    } else {
      stopAutoCycle();
    }
  };

  const handlePrevClick = () => {
    stopAutoCycle();
    step(-1);
  };

  const handleNextClick = () => {
    stopAutoCycle();
    step(1);
  };

  const handleVisibilityChange = () => {
    if (document.hidden) {
      clearTimer();
    } else if (canRunAutoCycle()) {
      startAutoCycle();
    }
  };

  const reducedMotionQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

  const handleMotionChange = () => {
    syncToggleButton();
    if (prefersReducedMotion()) {
      clearTimer();
    } else if (canRunAutoCycle()) {
      startAutoCycle();
    }
  };

  toggleBtn?.addEventListener('click', handleToggleClick);
  prevBtn?.addEventListener('click', handlePrevClick);
  nextBtn?.addEventListener('click', handleNextClick);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  reducedMotionQuery?.addEventListener?.('change', handleMotionChange);

  setMunicipio(initialMunicipio);
  syncToggleButton();

  return {
    element,
    setMunicipio,
    step,
    startAutoCycle,
    pauseTemporary,
    resumeTemporary,
    stopAutoCycle,
    resumeAutoCycle,
    destroy() {
      destroyed = true;
      tempPauseSources.clear();
      clearTimer();
      toggleBtn?.removeEventListener('click', handleToggleClick);
      prevBtn?.removeEventListener('click', handlePrevClick);
      nextBtn?.removeEventListener('click', handleNextClick);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      reducedMotionQuery?.removeEventListener?.('change', handleMotionChange);
    }
  };
}
