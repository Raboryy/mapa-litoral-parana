/**
 * @file Carregador assíncrono de dados JSON em /data/* com cache somente de sucessos,
 * suporte a AbortController e integração com estado de erro amigável.
 */

import { clearNode, createErrorState } from './dom.js';

const DATA_BASE_PATH = '/data';

/** @type {Map<string, unknown>} */
const responseCache = new Map();

/**
 * Cria um erro padronizado de cancelamento compatível com AbortError.
 *
 * @returns {Error}
 */
function createAbortError() {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('Requisição cancelada.', 'AbortError');
  }
  const error = new Error('Requisição cancelada.');
  error.name = 'AbortError';
  return error;
}

/**
 * Verifica se um erro foi gerado pelo cancelamento via AbortController.
 *
 * @param {unknown} error
 * @returns {boolean}
 */
export function isAbortError(error) {
  return Boolean(
    error && typeof error === 'object' && 'name' in error && error.name === 'AbortError'
  );
}

/**
 * Faz o fetch de um recurso JSON com cache em memória apenas quando bem-sucedido.
 * Falhas de rede, respostas HTTP >= 400, JSON inválido ou aborts nunca entram no cache.
 *
 * @template T
 * @param {string} url
 * @param {{ signal?: AbortSignal }} [options={}]
 * @returns {Promise<T>}
 */
export async function fetchJson(url, { signal } = {}) {
  if (signal?.aborted) {
    throw createAbortError();
  }

  if (responseCache.has(url)) {
    return /** @type {T} */ (responseCache.get(url));
  }

  const response = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/json'
    }
  });

  if (!response.ok) {
    const error = new Error(`Falha ao carregar ${url} (HTTP ${response.status}).`);
    error.name = 'DataLoadError';
    throw error;
  }

  const data = await response.json();

  if (signal?.aborted) {
    throw createAbortError();
  }

  responseCache.set(url, data);
  return /** @type {T} */ (data);
}

/**
 * Carrega a definição oficial das 5 abas temáticas.
 *
 * @param {{ signal?: AbortSignal }} [options={}]
 * @returns {Promise<Array<Record<string, unknown>>>}
 */
export function loadAbas(options = {}) {
  return fetchJson(`${DATA_BASE_PATH}/abas.json`, options);
}

/**
 * Carrega a geometria vetorial SVG dos 7 municípios do Litoral do Paraná.
 *
 * @param {{ signal?: AbortSignal }} [options={}]
 * @returns {Promise<Record<string, unknown>>}
 */
export function loadGeometriaMapa(options = {}) {
  return fetchJson(`${DATA_BASE_PATH}/geometria-mapa.json`, options);
}

/**
 * Carrega o índice resumido dos 7 municípios.
 *
 * @param {{ signal?: AbortSignal }} [options={}]
 * @returns {Promise<Array<Record<string, unknown>>>}
 */
export function loadMunicipiosIndex(options = {}) {
  return fetchJson(`${DATA_BASE_PATH}/municipios-index.json`, options);
}

/**
 * Carrega os dados completos de um município específico pelo slug.
 *
 * @param {string} slug
 * @param {{ signal?: AbortSignal }} [options={}]
 * @returns {Promise<Record<string, unknown>>}
 */
export function loadMunicipio(slug, options = {}) {
  const normalizedSlug = String(slug || '').trim();
  if (!normalizedSlug || !/^[a-z0-9-]+$/.test(normalizedSlug)) {
    return Promise.reject(new Error(`Slug de município inválido: "${slug}".`));
  }

  return fetchJson(
    `${DATA_BASE_PATH}/municipios/${encodeURIComponent(normalizedSlug)}.json`,
    options
  );
}

/**
 * Carrega em paralelo o índice de municípios e o catálogo de abas.
 *
 * @param {{ signal?: AbortSignal }} [options={}]
 * @returns {Promise<{ municipios: Array<Record<string, unknown>>, abas: Array<Record<string, unknown>> }>}
 */
export async function loadBootstrapData(options = {}) {
  const [municipios, abas] = await Promise.all([loadMunicipiosIndex(options), loadAbas(options)]);

  return { municipios, abas };
}

/**
 * Limpa uma entrada específica ou todo o cache em memória.
 *
 * @param {string} [url]
 */
export function clearDataCache(url) {
  if (url) {
    responseCache.delete(url);
    return;
  }
  responseCache.clear();
}

/**
 * Renderiza o estado de erro amigável com botão "Tentar de novo" dentro de um container.
 *
 * @param {Element} container
 * @param {{ titulo?: string, mensagem?: string, onRetry?: () => void }} [options={}]
 * @returns {HTMLElement}
 */
export function renderLoadError(container, options = {}) {
  clearNode(container);
  const errorCard = createErrorState(options);
  container.appendChild(errorCard);
  return errorCard;
}
