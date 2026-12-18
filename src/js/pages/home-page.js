/**
 * @file Página inicial ("Para onde nós iremos hoje?").
 * Renderiza ou hidrata o mapa SVG interativo, o painel Spotlight e a lista dos 7 municípios,
 * mantendo todos sincronizados pelo store sem apagar HTML pré-renderizado.
 */

import { clearNode, el, svgEl } from '../utils/dom.js';
import { getState, setState, subscribe } from '../state.js';
import { DEFAULT_DESCRIPTION, SITE_NAME, buildHomeJsonLd, updateSeo } from '../utils/seo.js';
import { createMapaSvg } from '../components/mapa-svg.js';
import { createSpotlight } from '../components/spotlight.js';
import { createListaCidades } from '../components/lista-cidades.js';

/**
 * Cria as formas orgânicas decorativas de fundo da página inicial.
 *
 * @returns {SVGElement[]}
 */
function createBackgroundBlobs() {
  const topLeft = svgEl(
    'svg',
    {
      className:
        'pointer-events-none absolute -top-16 -left-20 w-72 h-72 sm:w-96 sm:h-96 text-forest-card opacity-65',
      viewBox: '0 0 200 200',
      fill: 'currentColor',
      'aria-hidden': 'true',
      focusable: 'false'
    },
    svgEl('path', {
      d: 'M42.7,-62.9C55.9,-54.3,67.6,-42.9,74.8,-28.9C82,-14.9,84.7,1.7,80.4,16.5C76.1,31.3,64.8,44.3,51.6,54.8C38.4,65.3,23.3,73.3,7.1,76.4C-9.1,79.5,-26.4,77.7,-41.4,69.5C-56.4,61.3,-69.1,46.7,-75.9,29.8C-82.7,12.9,-83.6,-6.3,-77.2,-23.1C-70.8,-39.9,-57.1,-54.3,-41.7,-62.3C-26.3,-70.3,-9.2,-71.9,3.7,-77C16.6,-82.1,29.5,-71.5,42.7,-62.9Z',
      transform: 'translate(100 100)'
    })
  );

  const bottomRight = svgEl(
    'svg',
    {
      className:
        'pointer-events-none absolute -bottom-20 -right-16 w-80 h-80 sm:w-[26rem] sm:h-[26rem] text-terracotta opacity-15',
      viewBox: '0 0 200 200',
      fill: 'currentColor',
      'aria-hidden': 'true',
      focusable: 'false'
    },
    svgEl('path', {
      d: 'M38.1,-57.4C50.2,-49.4,61.3,-39.8,68.6,-27.4C75.9,-15,79.4,0.2,75.8,13.9C72.2,27.6,61.5,39.8,49.4,49.8C37.3,59.8,23.8,67.6,9.1,70.7C-5.6,73.8,-21.5,72.2,-35.4,64.8C-49.3,57.4,-61.2,44.2,-68.2,28.7C-75.2,13.2,-77.3,-4.6,-71.7,-19.8C-66.1,-35,-52.8,-47.6,-38.6,-54.9C-24.4,-62.2,-9.3,-64.2,2.8,-68.1C14.9,-72,26,-65.4,38.1,-57.4Z',
      transform: 'translate(100 100)'
    })
  );

  return [topLeft, bottomRight];
}

/**
 * Monta (ou hidrata, se pré-renderizada) a página inicial dentro de <main>.
 *
 * @param {object} options
 * @param {HTMLElement} options.container
 * @param {object} options.geometria
 * @param {Array<Record<string, unknown>>} options.municipios
 * @param {{ navigate: (to: string) => Promise<void> }} options.router
 * @returns {{
 *   type: 'home',
 *   announcement: string,
 *   focusTarget: string,
 *   destroy: () => void
 * }}
 */
export function mountHomePage({ container, geometria, municipios, router }) {
  const initialId = String(getState('destaqueMapaId') || municipios[0]?.id || '4');
  const isPrerendered = container.dataset.prerenderedRoute === '/';

  const existingSvg = isPrerendered ? container.querySelector('#mapa-litoral-svg') : null;
  const existingSpotlight = isPrerendered ? container.querySelector('#spotlight-bar') : null;
  const existingList = isPrerendered ? container.querySelector('#lista-cidades') : null;
  const canHydrate = Boolean(
    existingSvg instanceof SVGElement &&
    existingSpotlight instanceof HTMLElement &&
    existingList instanceof HTMLUListElement
  );
  delete container.dataset.prerenderedRoute;

  /** @type {ReturnType<typeof createSpotlight> | null} */
  let spotlightController = null;

  const handleHighlight = (municipioId) => {
    setState('destaqueMapaId', String(municipioId));
  };

  const handleSelectMunicipio = (slug) => {
    if (!slug) return;
    void router.navigate(`/${slug}`);
  };

  const mapaController = createMapaSvg({
    geometria,
    municipios,
    activeId: initialId,
    onHighlight: handleHighlight,
    onSelect: handleSelectMunicipio,
    onPauseCycle: () => spotlightController?.pauseTemporary('mapa'),
    onResumeCycle: () => spotlightController?.resumeTemporary('mapa'),
    onStopCycle: () => spotlightController?.stopAutoCycle(),
    existingSvg: canHydrate ? /** @type {SVGElement} */ (existingSvg) : null
  });

  spotlightController = createSpotlight({
    municipios,
    initialId,
    onChange: handleHighlight,
    existingElement: canHydrate ? /** @type {HTMLElement} */ (existingSpotlight) : null
  });

  const listaController = createListaCidades({
    municipios,
    highlightedId: initialId,
    onHighlight: handleHighlight,
    onPauseCycle: () => spotlightController?.pauseTemporary('lista'),
    onResumeCycle: () => spotlightController?.resumeTemporary('lista'),
    existingList: canHydrate ? /** @type {HTMLUListElement} */ (existingList) : null
  });

  if (!canHydrate) {
    delete container.dataset.prerenderedRoute;
    clearNode(container);

    const hero = el(
      'div',
      { className: 'flex flex-col items-center text-center max-w-3xl mx-auto' },
      el(
        'div',
        {
          className:
            'inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-terracotta text-ink border-2 border-ink shadow-gravura text-[11px] sm:text-xs font-nav-clean font-extrabold tracking-wider uppercase mb-4'
        },
        el('span', { className: 'w-2 h-2 rounded-full bg-ink', 'aria-hidden': 'true' }),
        '7 Territórios Vivos • Paraná'
      ),
      el(
        'h1',
        {
          id: 'home-titulo',
          tabindex: '-1',
          className:
            'font-editorial text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] mb-3.5 text-cream'
        },
        'Para onde nós ',
        el('span', { className: 'italic text-ochre' }, 'iremos'),
        ' hoje?'
      ),
      el(
        'p',
        {
          className:
            'text-cream-dark text-sm sm:text-base lg:text-lg leading-relaxed max-w-2xl mx-auto'
        },
        'Explore o mapa orgânico do Litoral Paranaense. Clique em qualquer território para mergulhar em sua história, sabores caiçaras, trilhas e anfitriões locais.'
      )
    );

    const mapCardHeader = el(
      'div',
      {
        className:
          'px-4 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-2 border-b-2 border-ink/10'
      },
      el(
        'span',
        {
          className:
            'inline-flex items-center gap-2 px-3 py-1 rounded-full bg-forest text-cream font-nav-clean text-[11px] sm:text-xs font-bold'
        },
        el('span', { className: 'w-2 h-2 rounded-full bg-lime', 'aria-hidden': 'true' }),
        'Mapa Interativo • Serra & Mar'
      ),
      el(
        'span',
        { className: 'text-[11px] sm:text-xs font-nav-clean font-bold text-forest' },
        el('span', { className: 'sm:hidden' }, '1º toque destaca • 2º abre'),
        el('span', { className: 'hidden sm:inline' }, 'Passe o mouse ou clique')
      )
    );

    const mapCanvas = el(
      'div',
      {
        className:
          'relative px-2 sm:px-6 py-4 bg-gradient-to-br from-[#EDF5EE] via-[#E5F2F2] to-[#CFE9EC] select-none surface-light'
      },
      el('div', { className: 'w-full max-w-[500px] mx-auto' }, mapaController.element)
    );

    const mapSection = el(
      'div',
      { className: 'w-full max-w-2xl' },
      el(
        'div',
        {
          className:
            'w-full bg-cream text-ink border-2 border-ink rounded-3xl shadow-gravura overflow-hidden'
        },
        mapCardHeader,
        mapCanvas,
        spotlightController.element
      )
    );

    const listCard = el(
      'section',
      {
        'aria-labelledby': 'titulo-lista-cidades',
        className:
          'w-full bg-cream text-ink border-2 border-ink rounded-3xl p-4 sm:p-6 shadow-gravura'
      },
      el(
        'div',
        { className: 'flex items-center justify-between gap-2 mb-4 px-1' },
        el(
          'h2',
          {
            id: 'titulo-lista-cidades',
            className:
              'font-nav-clean text-xs sm:text-sm font-extrabold uppercase tracking-wider text-forest'
          },
          'Escolha seu Destino'
        ),
        el(
          'span',
          {
            className:
              'font-nav-clean text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-lime text-ink border border-ink'
          },
          `${municipios.length} municípios`
        )
      ),
      listaController.element
    );

    const wrapper = el(
      'section',
      {
        id: 'view-mapa',
        className:
          'flex-1 flex flex-col justify-center relative overflow-hidden bg-forest textura-organica text-cream py-6 sm:py-10 lg:py-12 px-4 sm:px-6 lg:px-8 animate-view'
      },
      ...createBackgroundBlobs(),
      el(
        'div',
        {
          className:
            'max-w-5xl w-full mx-auto relative z-10 flex flex-col items-center gap-6 sm:gap-8'
        },
        hero,
        mapSection,
        listCard
      )
    );

    container.appendChild(wrapper);
  }

  const unsubscribeDestaque = subscribe('destaqueMapaId', (nextId) => {
    const idStr = String(nextId || '');
    const municipio = municipios.find((m) => String(m.id) === idStr);
    if (!municipio) return;

    mapaController.setActive(idStr);
    spotlightController?.setMunicipio(municipio);
    listaController.setHighlighted(idStr);
  });

  spotlightController.startAutoCycle();

  updateSeo({
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    path: '/',
    siteUrl: window.location.origin,
    jsonLd: buildHomeJsonLd({ siteUrl: window.location.origin, municipios })
  });

  return {
    type: 'home',
    announcement: SITE_NAME,
    focusTarget: '#conteudo-principal',
    destroy() {
      unsubscribeDestaque();
      mapaController.destroy();
      spotlightController?.destroy();
      listaController.destroy();
    }
  };
}
