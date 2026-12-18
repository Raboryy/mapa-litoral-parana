/**
 * @file Template único parametrizado para os 7 municípios do Litoral do Paraná.
 * Oculta automaticamente seções opcionais vazias sem nenhuma condicional por nome ou slug.
 * Suporta hidratação sem apagar HTML pré-renderizado e troca de abas in-place.
 */

import { clearNode, el, formatTelHref, svgEl } from '../utils/dom.js';
import { SITE_NAME, buildMunicipioJsonLd, updateSeo } from '../utils/seo.js';
import { renderMiniMapa } from '../components/mapa-svg.js';
import { createTabsMunicipio, getTabPanelAttributes } from '../components/tabs-municipio.js';
import { createVideoFacade } from '../components/video-facade.js';

/**
 * Cria um ícone SVG decorativo simples.
 *
 * @param {string} pathD
 * @param {string} [className='w-4 h-4 shrink-0']
 * @returns {SVGElement}
 */
function createOutlineIcon(pathD, className = 'w-4 h-4 shrink-0') {
  return svgEl(
    'svg',
    {
      className,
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
 * Renderiza o conteúdo da aba "História".
 *
 * @param {Record<string, unknown>} municipioMeta
 * @param {Record<string, unknown>} municipioData
 * @returns {HTMLElement[]}
 */
function renderHistoriaTab(municipioMeta, municipioData) {
  const historia = /** @type {{ resumo?: string, marcos?: Array<Record<string, string>> }} */ (
    municipioData.historia || {}
  );
  const marcos = Array.isArray(historia.marcos) ? historia.marcos : [];

  const resumoCard = el(
    'article',
    { className: 'lg:col-span-5 card-gravura p-5 sm:p-8' },
    el('span', { className: 'tag-gravura tag-ochre mb-3' }, 'Origens & Formação'),
    el(
      'h2',
      {
        className: 'font-editorial text-2xl sm:text-3xl font-extrabold text-ink mb-4 leading-tight'
      },
      `A História de ${municipioMeta.nome}`
    ),
    el(
      'p',
      { className: 'text-sm sm:text-base text-ink/85 leading-relaxed' },
      historia.resumo || ''
    )
  );

  const blocks = [resumoCard];

  if (marcos.length > 0) {
    const timelineItems = marcos.map((marco) =>
      el(
        'li',
        { className: 'p-4 rounded-2xl bg-cream border-2 border-ink list-none' },
        el(
          'span',
          {
            className:
              'inline-block font-nav-clean text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-forest text-cream mb-2'
          },
          marco.ano || ''
        ),
        el(
          'h3',
          { className: 'font-nav-clean font-extrabold text-sm sm:text-base text-ink mb-1' },
          marco.titulo || ''
        ),
        el('p', { className: 'text-xs sm:text-sm text-ink/80 leading-relaxed' }, marco.desc || '')
      )
    );

    blocks.push(
      el(
        'section',
        {
          'aria-labelledby': 'titulo-linha-tempo',
          className: 'lg:col-span-7 card-gravura-sand p-5 sm:p-8'
        },
        el(
          'h2',
          {
            id: 'titulo-linha-tempo',
            className: 'font-editorial text-xl sm:text-2xl font-extrabold text-ink mb-5'
          },
          'Linha do Tempo Histórica'
        ),
        el('ol', { className: 'space-y-3.5' }, ...timelineItems)
      )
    );
  }

  return [el('div', { className: 'grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6' }, ...blocks)];
}

/**
 * Renderiza o conteúdo da aba "Gastronomia".
 *
 * @param {Record<string, unknown>} municipioMeta
 * @param {Record<string, unknown>} municipioData
 * @returns {HTMLElement[]}
 */
function renderGastronomiaTab(municipioMeta, municipioData) {
  const gastronomia =
    /** @type {{ pratos?: Array<Record<string, string>>, diretorio?: Array<Record<string, string>> }} */ (
      municipioData.gastronomia || {}
    );
  const pratos = Array.isArray(gastronomia.pratos) ? gastronomia.pratos : [];
  const diretorio = Array.isArray(gastronomia.diretorio) ? gastronomia.diretorio : [];

  const nodes = [
    el(
      'div',
      { className: 'mb-5' },
      el(
        'h2',
        { className: 'font-editorial text-2xl sm:text-3xl font-extrabold text-ink' },
        `Sabores Típicos de ${municipioMeta.nome}`
      ),
      el(
        'p',
        { className: 'text-ink/80 text-sm sm:text-base mt-1' },
        'Pratos tradicionais, ingredientes locais e onde experimentar a gastronomia caiçara e serrana.'
      )
    )
  ];

  if (pratos.length > 0) {
    nodes.push(
      el(
        'div',
        { className: 'grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6' },
        ...pratos.map((item) =>
          el(
            'article',
            { className: 'card-gravura p-5 sm:p-6' },
            item.onde
              ? el(
                  'div',
                  { className: 'tag-gravura tag-ochre mb-3' },
                  `Onde encontrar: ${item.onde}`
                )
              : null,
            el(
              'h3',
              { className: 'font-nav-clean text-base sm:text-lg font-extrabold text-ink mb-2' },
              item.prato || ''
            ),
            el('p', { className: 'text-sm text-ink/85 leading-relaxed' }, item.desc || '')
          )
        )
      )
    );
  }

  if (diretorio.length > 0) {
    nodes.push(
      el(
        'section',
        {
          'aria-labelledby': 'titulo-diretorio-gastronomico',
          className: 'mt-8 card-gravura-sand p-5 sm:p-7'
        },
        el('span', { className: 'tag-gravura tag-forest mb-3' }, 'Diretório Gastronômico'),
        el(
          'h3',
          {
            id: 'titulo-diretorio-gastronomico',
            className: 'font-editorial text-xl sm:text-2xl font-extrabold text-ink mb-4'
          },
          `Bares e Restaurantes em ${municipioMeta.nome}`
        ),
        el(
          'div',
          { className: 'grid grid-cols-1 md:grid-cols-3 gap-4' },
          ...diretorio.map((loc) =>
            el(
              'article',
              { className: 'bg-cream rounded-2xl p-4 border-2 border-ink' },
              el(
                'h4',
                { className: 'font-nav-clean font-extrabold text-sm text-ink mb-1.5' },
                loc.nome || ''
              ),
              el(
                'p',
                { className: 'text-xs sm:text-sm text-ink/80 leading-relaxed' },
                loc.detalhe || ''
              )
            )
          )
        )
      )
    );
  }

  return nodes;
}

/**
 * Renderiza o conteúdo da aba "Roteiros" (O que Fazer + Eventos opcionais).
 *
 * @param {Record<string, unknown>} municipioMeta
 * @param {Record<string, unknown>} municipioData
 * @returns {HTMLElement[]}
 */
function renderRoteirosTab(municipioMeta, municipioData) {
  const roteiros =
    /** @type {{ atracoes?: Array<Record<string, string>>, eventos?: Array<Record<string, string>> }} */ (
      municipioData.roteiros || {}
    );
  const atracoes = Array.isArray(roteiros.atracoes) ? roteiros.atracoes : [];
  const eventos = Array.isArray(roteiros.eventos) ? roteiros.eventos : [];

  const nodes = [
    el(
      'div',
      { className: 'mb-5' },
      el(
        'h2',
        { className: 'font-editorial text-2xl sm:text-3xl font-extrabold text-ink' },
        `Roteiros e Experiências em ${municipioMeta.nome}`
      ),
      el(
        'p',
        { className: 'text-ink/80 text-sm sm:text-base mt-1' },
        'Atrações naturais, passeios históricos, esportes e atividades ao ar livre recomendadas.'
      )
    )
  ];

  if (atracoes.length > 0) {
    nodes.push(
      el(
        'div',
        { className: 'grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6' },
        ...atracoes.map((atr) =>
          el(
            'article',
            { className: 'card-gravura p-5 sm:p-6' },
            atr.tipo ? el('span', { className: 'tag-gravura tag-lime mb-3' }, atr.tipo) : null,
            el(
              'h3',
              { className: 'font-nav-clean text-base sm:text-lg font-extrabold text-ink mb-2' },
              atr.titulo || ''
            ),
            el('p', { className: 'text-sm text-ink/85 leading-relaxed' }, atr.desc || '')
          )
        )
      )
    );
  }

  if (eventos.length > 0) {
    nodes.push(
      el(
        'section',
        {
          'aria-labelledby': 'titulo-eventos',
          className: 'mt-8 card-gravura-sand p-5 sm:p-7'
        },
        el('span', { className: 'tag-gravura tag-terracotta mb-3' }, 'Calendário Oficial'),
        el(
          'h3',
          {
            id: 'titulo-eventos',
            className: 'font-editorial text-xl sm:text-2xl font-extrabold text-ink mb-4'
          },
          `Principais Eventos em ${municipioMeta.nome}`
        ),
        el(
          'div',
          { className: 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' },
          ...eventos.map((ev) =>
            el(
              'article',
              { className: 'bg-cream rounded-2xl p-4 border-2 border-ink' },
              ev.periodo
                ? el(
                    'span',
                    {
                      className:
                        'inline-block font-nav-clean text-[11px] font-extrabold text-ink bg-lime px-2.5 py-0.5 rounded-full border border-ink mb-2'
                    },
                    ev.periodo
                  )
                : null,
              el(
                'h4',
                { className: 'font-nav-clean font-extrabold text-sm sm:text-base text-ink mb-1' },
                ev.nome || ''
              ),
              el(
                'p',
                { className: 'text-xs sm:text-sm text-ink/80 leading-relaxed' },
                ev.desc || ''
              )
            )
          )
        )
      )
    );
  }

  return nodes;
}

/**
 * Renderiza um cartão de serviço dentro das seções de Guias e Anfitriões.
 *
 * @param {Record<string, string>} item
 * @returns {HTMLElement}
 */
function renderCardServico(item) {
  const telHref = item.telefone ? formatTelHref(item.telefone) : null;

  const metaLines = [];

  if (item.local) {
    metaLines.push(
      el(
        'p',
        { className: 'flex items-start gap-2 leading-snug' },
        el('span', { className: 'font-extrabold text-forest shrink-0' }, 'Local:'),
        el('span', { className: 'text-ink/85' }, item.local)
      )
    );
  }

  if (item.horario) {
    metaLines.push(
      el(
        'p',
        { className: 'flex items-start gap-2 leading-snug' },
        el('span', { className: 'font-extrabold text-forest shrink-0' }, 'Funcionamento:'),
        el('span', { className: 'text-ink/85' }, item.horario)
      )
    );
  }

  if (item.telefone) {
    metaLines.push(
      el(
        'p',
        { className: 'flex items-start gap-2 leading-snug' },
        el('span', { className: 'font-extrabold text-forest shrink-0' }, 'Telefone:'),
        telHref
          ? el('a', { href: telHref, className: 'link-territorio' }, item.telefone)
          : el('span', { className: 'font-bold' }, item.telefone)
      )
    );
  }

  if (item.extra) {
    metaLines.push(
      el('p', { className: 'text-[11px] font-medium text-forest pt-0.5 leading-snug' }, item.extra)
    );
  }

  return el(
    'article',
    {
      className:
        'bg-cream rounded-2xl p-4 sm:p-5 border-2 border-ink flex flex-col justify-between gap-3'
    },
    el(
      'div',
      {},
      el(
        'div',
        { className: 'flex items-start justify-between gap-2 mb-2' },
        el(
          'h3',
          { className: 'font-nav-clean font-extrabold text-sm sm:text-base text-ink leading-snug' },
          item.nome || ''
        ),
        item.tag
          ? el(
              'span',
              {
                className:
                  'shrink-0 font-nav-clean text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-md bg-ochre text-ink border border-ink'
              },
              item.tag
            )
          : null
      ),
      el('p', { className: 'text-xs sm:text-sm text-ink/85 leading-relaxed' }, item.desc || '')
    ),
    metaLines.length > 0
      ? el(
          'div',
          { className: 'pt-3 border-t border-ink/15 space-y-1.5 text-xs text-ink' },
          ...metaLines
        )
      : null
  );
}

/**
 * Renderiza o conteúdo da aba "Guias e Anfitriões".
 *
 * @param {Record<string, unknown>} municipioData
 * @returns {HTMLElement[]}
 */
function renderGuiasTab(municipioData) {
  const guias = /** @type {{ secoes?: Array<Record<string, unknown>> }} */ (
    municipioData.guias || {}
  );
  const secoes = (Array.isArray(guias.secoes) ? guias.secoes : []).filter(
    (secao) => Array.isArray(secao.itens) && secao.itens.length > 0
  );

  return [
    el(
      'div',
      { className: 'space-y-6 sm:space-y-8' },
      ...secoes.map((secao) => {
        const itens = /** @type {Array<Record<string, string>>} */ (secao.itens || []);
        return el(
          'section',
          { className: 'card-gravura-sand p-5 sm:p-7' },
          el(
            'div',
            { className: 'flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5' },
            el(
              'div',
              {},
              secao.badge
                ? el('span', { className: 'tag-gravura tag-forest mb-2.5' }, String(secao.badge))
                : null,
              el(
                'h2',
                {
                  className:
                    'font-editorial text-xl sm:text-2xl font-extrabold text-ink leading-tight'
                },
                String(secao.titulo || '')
              ),
              secao.subtitulo
                ? el(
                    'p',
                    { className: 'text-xs sm:text-sm text-ink/80 mt-1 max-w-2xl leading-relaxed' },
                    String(secao.subtitulo)
                  )
                : null
            ),
            secao.linkOficial
              ? el(
                  'a',
                  {
                    href: String(secao.linkOficial),
                    target: '_blank',
                    rel: 'noopener noreferrer external',
                    className: 'btn-gravura btn-gravura-cream text-xs shrink-0'
                  },
                  String(secao.linkLabel || 'Ver no portal oficial ↗')
                )
              : null
          ),
          el(
            'div',
            { className: 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' },
            ...itens.map(renderCardServico)
          )
        );
      })
    )
  ];
}

/**
 * Renderiza o conteúdo da aba "Informações e Ajuda".
 *
 * @param {Record<string, unknown>} municipioData
 * @returns {HTMLElement[]}
 */
function renderAjudaTab(municipioData) {
  const ajuda = /** @type {{ emergencia?: Array<Record<string, string>>, dicas?: string[] }} */ (
    municipioData.ajuda || {}
  );
  const emergencia = Array.isArray(ajuda.emergencia) ? ajuda.emergencia : [];
  const dicas = Array.isArray(ajuda.dicas) ? ajuda.dicas : [];

  const columns = [];

  if (emergencia.length > 0) {
    columns.push(
      el(
        'section',
        { className: 'lg:col-span-6 card-gravura p-5 sm:p-8' },
        el(
          'div',
          { className: 'flex items-center gap-3 mb-5' },
          el(
            'span',
            {
              className:
                'w-10 h-10 rounded-xl bg-coral-ui text-cream border-2 border-ink flex items-center justify-center shrink-0',
              'aria-hidden': 'true'
            },
            createOutlineIcon(
              'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z',
              'w-5 h-5'
            )
          ),
          el(
            'h2',
            { className: 'font-nav-clean text-lg sm:text-xl font-extrabold text-ink' },
            'Saúde, Turismo & Emergência'
          )
        ),
        el(
          'div',
          { className: 'space-y-3' },
          ...emergencia.map((item) =>
            el(
              'article',
              { className: 'p-4 rounded-2xl bg-cream border-2 border-ink' },
              el(
                'h3',
                { className: 'font-nav-clean font-extrabold text-ink text-sm' },
                item.servico || ''
              ),
              el(
                'p',
                { className: 'text-xs sm:text-sm text-ink/80 mt-1 leading-relaxed' },
                item.detalhe || ''
              ),
              item.site
                ? el(
                    'p',
                    { className: 'mt-2' },
                    el(
                      'a',
                      {
                        href: item.site,
                        target: '_blank',
                        rel: 'noopener noreferrer external',
                        className: 'link-territorio text-xs sm:text-sm break-all'
                      },
                      `Site oficial: ${item.site} ↗`
                    )
                  )
                : null
            )
          )
        )
      )
    );
  }

  if (dicas.length > 0) {
    columns.push(
      el(
        'section',
        { className: 'lg:col-span-6 card-gravura p-5 sm:p-8' },
        el(
          'div',
          { className: 'flex items-center gap-3 mb-5' },
          el(
            'span',
            {
              className:
                'w-10 h-10 rounded-xl bg-lime text-ink border-2 border-ink flex items-center justify-center shrink-0',
              'aria-hidden': 'true'
            },
            createOutlineIcon('M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z', 'w-5 h-5')
          ),
          el(
            'h2',
            { className: 'font-nav-clean text-lg sm:text-xl font-extrabold text-ink' },
            'Dicas Práticas ao Visitante'
          )
        ),
        el(
          'ul',
          { className: 'space-y-3' },
          ...dicas.map((dica) =>
            el(
              'li',
              {
                className:
                  'flex items-start gap-3 p-4 rounded-2xl bg-cream-dark/65 border-2 border-ink text-sm text-ink leading-relaxed list-none'
              },
              el('span', {
                className:
                  'w-2.5 h-2.5 rounded-full bg-terracotta border border-ink mt-1.5 shrink-0',
                'aria-hidden': 'true'
              }),
              el('span', {}, dica)
            )
          )
        )
      )
    );
  }

  return [el('div', { className: 'grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6' }, ...columns)];
}

/**
 * Constrói o <section role="tabpanel"> da aba selecionada.
 *
 * @param {string} abaSlug
 * @param {Record<string, unknown>} municipioMeta
 * @param {Record<string, unknown>} municipioData
 * @returns {HTMLElement}
 */
export function buildTabPanel(abaSlug, municipioMeta, municipioData) {
  let contentNodes = [];

  switch (abaSlug) {
    case 'gastronomia':
      contentNodes = renderGastronomiaTab(municipioMeta, municipioData);
      break;
    case 'roteiros':
      contentNodes = renderRoteirosTab(municipioMeta, municipioData);
      break;
    case 'guias':
      contentNodes = renderGuiasTab(municipioData);
      break;
    case 'ajuda':
      contentNodes = renderAjudaTab(municipioData);
      break;
    case 'historia':
    default:
      contentNodes = renderHistoriaTab(municipioMeta, municipioData);
      break;
  }

  return el(
    'section',
    {
      ...getTabPanelAttributes(abaSlug),
      className: 'animate-view surface-light'
    },
    ...contentNodes
  );
}

/**
 * Monta ou hidrata a página de um município e seu controlador de abas + vídeo facade.
 *
 * @param {object} options
 * @param {HTMLElement} options.container
 * @param {object} options.geometria
 * @param {Array<Record<string, unknown>>} options.municipios
 * @param {Array<{ slug: string, label: string, tituloSeo?: string, descricaoSeo?: string, icone?: string }>} options.abas
 * @param {Record<string, unknown>} options.municipioMeta
 * @param {Record<string, unknown>} options.municipioData
 * @param {string} options.abaSlug
 * @param {boolean} [options.isDefaultAba=false]
 * @param {{ navigate: (to: string, opts?: { preserveScroll?: boolean }) => Promise<void> }} options.router
 * @returns {{
 *   type: 'municipio',
 *   slug: string,
 *   announcement: string,
 *   focusTarget: string,
 *   updateTab: (nextAbaSlug: string, opts?: { focusTab?: boolean, isDefaultAba?: boolean }) => { announcement: string },
 *   destroy: () => void
 * }}
 */
export function mountMunicipioPage({
  container,
  geometria,
  municipios,
  abas,
  municipioMeta,
  municipioData,
  abaSlug,
  isDefaultAba = false,
  router
}) {
  const slug = String(municipioMeta.slug);
  const nome = String(municipioMeta.nome);
  const prerenderedRoute = container.dataset.prerenderedRoute || '';
  const matchesPrerender =
    prerenderedRoute === `/${slug}` || prerenderedRoute === `/${slug}/${abaSlug}`;

  const existingTablist = matchesPrerender ? container.querySelector('#tabs-navigation') : null;
  const existingPanelContainer = matchesPrerender
    ? container.querySelector('#tab-content-container')
    : null;
  const existingMobileSelect = matchesPrerender
    ? container.querySelector('#mobile-city-select')
    : null;
  const canHydrate = Boolean(
    existingTablist instanceof HTMLElement && existingPanelContainer instanceof HTMLElement
  );
  delete container.dataset.prerenderedRoute;

  const tabsController = createTabsMunicipio({
    abas,
    municipioSlug: slug,
    municipioNome: nome,
    activeSlug: abaSlug,
    existingElement: canHydrate ? /** @type {HTMLElement} */ (existingTablist) : null,
    onSelectTab(nextAbaSlug) {
      void router.navigate(`/${slug}/${nextAbaSlug}`, { preserveScroll: true });
    }
  });

  /** @type {HTMLElement} */
  let panelContainer;
  /** @type {HTMLSelectElement | null} */
  let mobileSelect = null;

  if (canHydrate) {
    panelContainer = /** @type {HTMLElement} */ (existingPanelContainer);
    mobileSelect = existingMobileSelect instanceof HTMLSelectElement ? existingMobileSelect : null;
  } else {
    delete container.dataset.prerenderedRoute;
    clearNode(container);

    const bannerBg = String(municipioMeta.corUi || municipioMeta.corMapa || '#1D3494');

    mobileSelect = /** @type {HTMLSelectElement} */ (
      el(
        'select',
        {
          id: 'mobile-city-select',
          className:
            'w-full appearance-none px-3.5 py-2 pr-8 rounded-xl bg-cream text-ink border-2 border-ink shadow-gravura-ink font-nav-clean font-extrabold text-xs'
        },
        ...municipios.map((m) =>
          el(
            'option',
            {
              value: String(m.slug),
              selected: m.slug === slug
            },
            `${m.id} — ${m.nome}`
          )
        )
      )
    );

    const desktopCityNav = el(
      'nav',
      {
        id: 'desktop-nav-cidades',
        'aria-label': 'Trocar município',
        className: 'hidden md:flex items-center gap-1.5 flex-wrap justify-end'
      },
      ...municipios.map((m) => {
        const isCurrent = m.slug === slug;
        return el(
          'a',
          {
            href: `/${m.slug}`,
            'aria-current': isCurrent ? 'page' : null,
            className: isCurrent
              ? 'px-3 py-1.5 rounded-xl bg-ochre text-ink border-2 border-ink font-nav-clean font-extrabold text-xs shadow-gravura-ink'
              : 'px-3 py-1.5 rounded-xl bg-cream text-ink hover:bg-ochre border-2 border-ink font-nav-clean font-bold text-xs transition-colors'
          },
          String(m.nome)
        );
      })
    );

    const metaCards = [
      ['Fundação', municipioMeta.fundacao],
      ['Área Territorial', municipioMeta.area],
      ['População', municipioMeta.populacao],
      ['Acesso Principal', municipioMeta.acesso]
    ].map(([label, value]) =>
      el(
        'div',
        { className: 'px-3.5 py-2.5 rounded-xl bg-cream text-ink border-2 border-ink' },
        el(
          'span',
          {
            className:
              'text-forest block text-[10px] font-nav-clean font-bold uppercase tracking-wider'
          },
          String(label)
        ),
        el(
          'strong',
          { className: 'font-nav-clean font-extrabold text-xs sm:text-sm block mt-0.5' },
          String(value || '')
        )
      )
    );

    const bannerBlob = svgEl(
      'svg',
      {
        className:
          'pointer-events-none absolute -right-24 -bottom-24 w-96 h-96 opacity-15 text-black',
        viewBox: '0 0 200 200',
        fill: 'currentColor',
        'aria-hidden': 'true',
        focusable: 'false'
      },
      svgEl('path', {
        d: 'M44.7,-76.4C58.8,-69.2,71.8,-59.1,79.6,-45.8C87.4,-32.6,90,-16.3,88.5,-0.9C87,14.6,81.4,29.2,73.1,42.2C64.8,55.2,53.8,66.6,40.5,74.3C27.2,82,11.6,86,-3.2,91.5C-18,97,-32,104,-44.6,98.6C-57.2,93.2,-68.4,75.4,-76.3,58.8C-84.2,42.2,-88.8,26.8,-90.1,11.1C-91.4,-4.6,-89.4,-20.6,-82.3,-34.4C-75.2,-48.2,-63,-59.8,-49.1,-67.1C-35.2,-74.4,-19.6,-77.4,-3.1,-72C13.4,-66.6,30.6,-83.6,44.7,-76.4Z',
        transform: 'translate(100 100)'
      })
    );

    const heroBanner = el(
      'div',
      {
        id: 'cidade-banner',
        className:
          'municipio-surface relative overflow-hidden border-b-4 border-ink transition-colors duration-300',
        dataset: { temaCor: bannerBg }
      },
      bannerBlob,
      el(
        'div',
        { className: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 relative z-10' },
        el(
          'div',
          {
            className:
              'flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6 sm:mb-8'
          },
          el(
            'div',
            { className: 'flex items-center justify-between gap-2.5 w-full md:w-auto' },
            el(
              'a',
              {
                href: '/',
                className:
                  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cream hover:bg-ochre text-ink border-2 border-ink shadow-gravura-ink font-nav-clean font-extrabold text-xs sm:text-sm transition-colors shrink-0'
              },
              createOutlineIcon('M15 19l-7-7 7-7'),
              el('span', {}, 'Voltar ao Mapa')
            ),
            el(
              'div',
              { className: 'relative flex-1 max-w-[215px] md:hidden surface-light' },
              el('label', { for: 'mobile-city-select', className: 'sr-only' }, 'Trocar município'),
              mobileSelect,
              createOutlineIcon(
                'M19 9l-7 7-7-7',
                'w-4 h-4 text-ink pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2'
              )
            )
          ),
          desktopCityNav
        ),
        el(
          'div',
          { className: 'grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center' },
          el(
            'div',
            { className: 'lg:col-span-8' },
            el(
              'div',
              {
                className:
                  'inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cream text-ink border-2 border-ink font-nav-clean text-[11px] font-extrabold uppercase tracking-wider mb-3'
              },
              el('span', {}, `Território Nº ${municipioMeta.id}`),
              el('span', { 'aria-hidden': 'true' }, '•'),
              el('span', {}, 'Litoral do Paraná')
            ),
            el(
              'h1',
              {
                id: 'cidade-titulo',
                tabindex: '-1',
                className:
                  'font-editorial text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight mb-2.5 leading-tight'
              },
              nome
            ),
            el(
              'p',
              {
                id: 'cidade-subtitulo',
                className: 'text-sm sm:text-lg font-medium max-w-2xl leading-relaxed opacity-95'
              },
              String(municipioMeta.subtitulo || '')
            ),
            el(
              'div',
              { className: 'mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3' },
              ...metaCards
            )
          ),
          el(
            'div',
            { className: 'hidden lg:flex lg:col-span-4 justify-end' },
            el(
              'div',
              {
                className:
                  'bg-cream text-ink border-2 border-ink rounded-2xl p-4 w-52 text-center shadow-gravura-ink'
              },
              el(
                'span',
                {
                  className:
                    'font-nav-clean text-[11px] font-extrabold uppercase tracking-wider text-forest block mb-2'
                },
                'Localização'
              ),
              el(
                'div',
                { id: 'mini-mapa-container', className: 'w-36 mx-auto' },
                renderMiniMapa(geometria, municipios, slug)
              )
            )
          )
        )
      )
    );

    const tabsStickyBar = el(
      'div',
      { className: 'bg-cream-dark border-b-2 border-ink sticky top-16 z-30' },
      el('div', { className: 'max-w-7xl mx-auto px-3 sm:px-6 lg:px-8' }, tabsController.element)
    );

    panelContainer = el(
      'div',
      { id: 'tab-content-container' },
      buildTabPanel(abaSlug, municipioMeta, municipioData)
    );

    const currentIdx = Math.max(
      0,
      municipios.findIndex((m) => m.slug === slug)
    );
    const prevCity = municipios[(currentIdx - 1 + municipios.length) % municipios.length];
    const nextCity = municipios[(currentIdx + 1) % municipios.length];

    const bottomPagination = el(
      'nav',
      {
        'aria-label': 'Navegação entre municípios',
        className:
          'mt-12 pt-6 border-t-2 border-ink/15 flex items-center justify-between gap-3 surface-light'
      },
      el(
        'a',
        {
          id: 'btn-prev-cidade',
          href: `/${prevCity.slug}`,
          className:
            'flex-1 sm:flex-initial inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-white hover:bg-ochre text-ink border-2 border-ink shadow-gravura-ink font-nav-clean transition-colors text-left'
        },
        createOutlineIcon('M15 19l-7-7 7-7'),
        el(
          'span',
          { className: 'min-w-0' },
          el(
            'span',
            { className: 'block text-[10px] font-bold uppercase text-forest' },
            'Anterior'
          ),
          el(
            'strong',
            { className: 'block text-xs sm:text-sm font-extrabold truncate' },
            String(prevCity.nome)
          )
        )
      ),
      el(
        'a',
        {
          id: 'btn-next-cidade',
          href: `/${nextCity.slug}`,
          className:
            'flex-1 sm:flex-initial inline-flex items-center justify-end gap-2.5 px-4 py-3 rounded-2xl bg-white hover:bg-ochre text-ink border-2 border-ink shadow-gravura-ink font-nav-clean transition-colors text-right'
        },
        el(
          'span',
          { className: 'min-w-0' },
          el('span', { className: 'block text-[10px] font-bold uppercase text-forest' }, 'Próximo'),
          el(
            'strong',
            { className: 'block text-xs sm:text-sm font-extrabold truncate' },
            String(nextCity.nome)
          )
        ),
        createOutlineIcon('M9 5l7 7-7 7')
      )
    );

    const viewSection = el(
      'div',
      {
        id: 'view-cidade',
        className: 'flex-1 bg-cream textura-organica text-ink pb-20 animate-view'
      },
      heroBanner,
      tabsStickyBar,
      el(
        'div',
        { className: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8' },
        panelContainer,
        bottomPagination
      )
    );

    container.appendChild(viewSection);
  }

  const handleMobileSelectChange = (event) => {
    const target = event.target;
    if (target instanceof HTMLSelectElement && target.value && target.value !== slug) {
      void router.navigate(`/${target.value}`);
    }
  };
  mobileSelect?.addEventListener('change', handleMobileSelectChange);

  const videoInfo =
    /** @type {{ id?: string, titulo?: string, labelMinimizado?: string, descricao?: string } | null} */ (
      municipioMeta.videoYoutube || null
    );
  const videoController = videoInfo?.id
    ? createVideoFacade({
        video: {
          id: videoInfo.id,
          titulo: videoInfo.titulo || `Conheça ${nome}`,
          labelMinimizado: videoInfo.labelMinimizado,
          descricao: videoInfo.descricao
        },
        municipioNome: nome
      })
    : null;

  if (videoController) {
    document.body.appendChild(videoController.element);
  }

  /**
   * Atualiza SEO para a combinação município + aba ativa.
   *
   * @param {string} targetAbaSlug
   * @param {boolean} isDefault
   * @returns {string}
   */
  function syncSeo(targetAbaSlug, isDefault) {
    const aba = abas.find((item) => item.slug === targetAbaSlug) || abas[0];
    // Canonical de /:municipio aponta sempre para /:municipio/historia para evitar duplicidade
    const canonicalPath = `/${slug}/${aba.slug}`;
    const pageTitle = isDefault
      ? `${nome} — ${SITE_NAME}`
      : `${nome}: ${aba.tituloSeo || aba.label} — ${SITE_NAME}`;
    const pageDescription = isDefault
      ? String(municipioMeta.subtitulo || '')
      : `${aba.descricaoSeo || aba.label} em ${nome}. ${municipioMeta.subtitulo || ''}`.trim();

    updateSeo({
      title: pageTitle,
      description: pageDescription,
      path: canonicalPath,
      siteUrl: window.location.origin,
      jsonLd: buildMunicipioJsonLd({
        siteUrl: window.location.origin,
        municipio:
          /** @type {{ slug: string, nome: string, subtitulo?: string, coordenadas?: { lat: number, lng: number } }} */ (
            municipioMeta
          ),
        aba
      })
    });

    return `${nome} — ${aba.label}`;
  }

  const initialAnnouncement = syncSeo(abaSlug, isDefaultAba);

  /**
   * Troca apenas o painel e o estado da aba ativa sem recriar o cabeçalho nem o vídeo.
   *
   * @param {string} nextAbaSlug
   * @param {{ focusTab?: boolean, isDefaultAba?: boolean }} [opts={}]
   * @returns {{ announcement: string }}
   */
  function updateTab(nextAbaSlug, { focusTab = false, isDefaultAba: nextIsDefault = false } = {}) {
    tabsController.setActiveTab(nextAbaSlug, { focus: focusTab });
    clearNode(panelContainer);
    panelContainer.appendChild(buildTabPanel(nextAbaSlug, municipioMeta, municipioData));
    const announcement = syncSeo(nextAbaSlug, nextIsDefault);
    return { announcement };
  }

  return {
    type: 'municipio',
    slug,
    announcement: initialAnnouncement,
    focusTarget: '#cidade-titulo',
    updateTab,
    destroy() {
      mobileSelect?.removeEventListener('change', handleMobileSelectChange);
      tabsController.destroy();
      videoController?.destroy();
    }
  };
}
