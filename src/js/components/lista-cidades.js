/**
 * @file Lista textual acessível dos 7 municípios sincronizada com o mapa e o spotlight.
 */

import { el } from '../utils/dom.js';

/**
 * Constrói o elemento <ul> com os 7 municípios em links semânticos acessíveis.
 *
 * @param {Array<Record<string, unknown>>} municipios
 * @param {string} [highlightedId='']
 * @returns {HTMLUListElement}
 */
export function buildListaCidadesElement(municipios, highlightedId = '') {
  const items = municipios.map((municipio) => {
    const id = String(municipio.id);
    const isHighlighted = id === String(highlightedId);
    const corUi = String(municipio.corUi || municipio.corMapa || '#113524');

    const badge = el(
      'span',
      {
        className:
          'municipio-surface w-9 h-9 rounded-xl flex items-center justify-center font-display font-extrabold text-sm shrink-0 border-2 border-ink',
        dataset: { temaCor: corUi },
        'aria-hidden': 'true'
      },
      id
    );

    const textCol = el(
      'span',
      { className: 'min-w-0 flex-1' },
      el(
        'span',
        {
          className:
            'font-nav-clean font-extrabold text-sm sm:text-base block leading-tight truncate'
        },
        String(municipio.nome)
      ),
      el(
        'span',
        { className: 'item-vocacao text-[11px] sm:text-xs font-medium block truncate mt-0.5' },
        String(municipio.vocacao || '')
      )
    );

    const link = el(
      'a',
      {
        href: `/${municipio.slug}`,
        className: `item-lista-cidade w-full flex items-center gap-3 p-3 rounded-2xl text-left${
          isHighlighted ? ' is-highlighted' : ''
        }`,
        dataset: {
          municipioId: id,
          municipioSlug: String(municipio.slug)
        }
      },
      badge,
      textCol
    );

    return el('li', { className: 'list-none' }, link);
  });

  return /** @type {HTMLUListElement} */ (
    el(
      'ul',
      {
        id: 'lista-cidades',
        className: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 surface-light'
      },
      ...items
    )
  );
}

/**
 * Monta ou hidrata a lista dos 7 municípios e sincroniza o destaque com mapa/spotlight.
 *
 * @param {object} options
 * @param {Array<Record<string, unknown>>} options.municipios
 * @param {string} [options.highlightedId='']
 * @param {(municipioId: string) => void} [options.onHighlight]
 * @param {() => void} [options.onPauseCycle]
 * @param {() => void} [options.onResumeCycle]
 * @param {HTMLUListElement | null} [options.existingList=null]
 * @returns {{
 *   element: HTMLUListElement,
 *   setHighlighted: (municipioId: string) => void,
 *   destroy: () => void
 * }}
 */
export function createListaCidades({
  municipios,
  highlightedId = '',
  onHighlight,
  onPauseCycle,
  onResumeCycle,
  existingList = null
}) {
  const list = existingList || buildListaCidadesElement(municipios, highlightedId);
  const links = Array.from(list.querySelectorAll('a[data-municipio-id]'));
  const cleanups = [];

  /**
   * Sincroniza o estado visual de destaque do item correspondente.
   *
   * @param {string} municipioId
   */
  function setHighlighted(municipioId) {
    const targetId = String(municipioId || '');
    for (const link of links) {
      const isMatch = link.getAttribute('data-municipio-id') === targetId;
      link.classList.toggle('is-highlighted', isMatch);
    }
  }

  for (const link of links) {
    const id = link.getAttribute('data-municipio-id') || '';

    const handleHighlight = () => {
      onPauseCycle?.();
      onHighlight?.(id);
    };

    const handleLeave = () => {
      onResumeCycle?.();
    };

    link.addEventListener('mouseenter', handleHighlight);
    link.addEventListener('focus', handleHighlight);
    link.addEventListener('mouseleave', handleLeave);
    link.addEventListener('blur', handleLeave);

    cleanups.push(() => {
      link.removeEventListener('mouseenter', handleHighlight);
      link.removeEventListener('focus', handleHighlight);
      link.removeEventListener('mouseleave', handleLeave);
      link.removeEventListener('blur', handleLeave);
    });
  }

  if (highlightedId) {
    setHighlighted(highlightedId);
  }

  return {
    element: list,
    setHighlighted,
    destroy() {
      for (const cleanup of cleanups) {
        cleanup();
      }
    }
  };
}
