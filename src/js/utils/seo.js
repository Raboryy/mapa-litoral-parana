/**
 * @file Gerenciamento dinâmico de metadados SEO, Open Graph, canonical e JSON-LD
 * sem uso de innerHTML e sempre substituindo o JSON-LD da rota anterior.
 */

export const SITE_NAME = 'Litoral do Paraná — Mapa Interativo';
export const DEFAULT_DESCRIPTION =
  'Portal turístico interativo e guia territorial dos 7 municípios do Litoral do Paraná: Paranaguá, Guaratuba, Matinhos, Pontal do Paraná, Morretes, Antonina e Guaraqueçaba.';

/**
 * Normaliza uma URL absoluta combinando origem do site e caminho da rota.
 *
 * @param {string} siteUrl
 * @param {string} path
 * @returns {string}
 */
export function buildCanonicalUrl(siteUrl, path = '/') {
  const cleanOrigin = String(siteUrl || '').replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanOrigin}${normalizedPath === '/' ? '/' : normalizedPath.replace(/\/+$/, '')}`;
}

/**
 * Cria ou atualiza uma tag <meta> no <head> sem innerHTML.
 *
 * @param {'name' | 'property'} attrName
 * @param {string} attrValue
 * @param {string} content
 */
function upsertMeta(attrName, attrValue, content) {
  if (typeof document === 'undefined' || !document.head) return;

  const selector = `meta[${attrName}="${attrValue}"]`;
  let meta = document.head.querySelector(selector);

  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attrName, attrValue);
    document.head.appendChild(meta);
  }

  meta.setAttribute('content', content);
}

/**
 * Cria ou atualiza a tag <link rel="canonical"> no <head>.
 *
 * @param {string} href
 */
function upsertCanonical(href) {
  if (typeof document === 'undefined' || !document.head) return;

  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }

  link.setAttribute('href', href);
}

/**
 * Remove qualquer bloco JSON-LD anterior e insere o novo via textContent (sem innerHTML).
 *
 * @param {Record<string, unknown> | null} jsonLd
 */
export function replaceJsonLd(jsonLd) {
  if (typeof document === 'undefined' || !document.head) return;

  const existingScripts = document.head.querySelectorAll('script[type="application/ld+json"]');
  for (const node of existingScripts) {
    node.remove();
  }

  if (!jsonLd) return;

  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.dataset.seoJsonld = 'true';
  script.textContent = JSON.stringify(jsonLd);
  document.head.appendChild(script);
}

/**
 * Atualiza título, meta tags, canonical e JSON-LD da rota ativa.
 *
 * @param {object} options
 * @param {string} options.title
 * @param {string} [options.description]
 * @param {string} [options.path='/']
 * @param {string} [options.siteUrl]
 * @param {string} [options.ogType='website']
 * @param {string} [options.robots='index, follow']
 * @param {Record<string, unknown> | null} [options.jsonLd=null]
 */
export function updateSeo({
  title,
  description = DEFAULT_DESCRIPTION,
  path = '/',
  siteUrl = typeof window !== 'undefined' ? window.location.origin : '',
  ogType = 'website',
  robots = 'index, follow',
  jsonLd = null
}) {
  if (typeof document === 'undefined') return;

  const fullTitle = title ? String(title) : SITE_NAME;
  const cleanDescription = description ? String(description) : DEFAULT_DESCRIPTION;
  const canonicalUrl = buildCanonicalUrl(siteUrl, path);
  const ogImageUrl = buildCanonicalUrl(siteUrl, '/og-cover.png');

  document.title = fullTitle;

  upsertMeta('name', 'description', cleanDescription);
  upsertMeta('name', 'robots', robots);
  upsertCanonical(canonicalUrl);

  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:locale', 'pt_BR');
  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:title', fullTitle);
  upsertMeta('property', 'og:description', cleanDescription);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', ogImageUrl);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', fullTitle);
  upsertMeta('name', 'twitter:description', cleanDescription);
  upsertMeta('name', 'twitter:image', ogImageUrl);

  replaceJsonLd(jsonLd);
}

/**
 * Gera dados estruturados JSON-LD para a página inicial do portal.
 *
 * @param {object} params
 * @param {string} params.siteUrl
 * @param {Array<{ slug: string, nome: string, subtitulo?: string }>} [params.municipios=[]]
 * @returns {Record<string, unknown>}
 */
export function buildHomeJsonLd({ siteUrl, municipios = [] }) {
  const homeUrl = buildCanonicalUrl(siteUrl, '/');

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: SITE_NAME,
        url: homeUrl,
        inLanguage: 'pt-BR',
        description: DEFAULT_DESCRIPTION
      },
      {
        '@type': 'ItemList',
        name: 'Os 7 Municípios do Litoral do Paraná',
        itemListOrder: 'https://schema.org/ItemListOrderAscending',
        numberOfItems: municipios.length,
        itemListElement: municipios.map((municipio, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: municipio.nome,
          description: municipio.subtitulo || undefined,
          url: buildCanonicalUrl(siteUrl, `/${municipio.slug}`)
        }))
      }
    ]
  };
}

/**
 * Gera dados estruturados JSON-LD para a página de um município (e aba ativa).
 *
 * @param {object} params
 * @param {string} params.siteUrl
 * @param {{ slug: string, nome: string, subtitulo?: string, coordenadas?: { lat: number, lng: number } }} params.municipio
 * @param {{ slug: string, label: string, tituloSeo?: string } | null} [params.aba=null]
 * @returns {Record<string, unknown>}
 */
export function buildMunicipioJsonLd({ siteUrl, municipio, aba = null }) {
  const homeUrl = buildCanonicalUrl(siteUrl, '/');
  const municipioUrl = buildCanonicalUrl(siteUrl, `/${municipio.slug}`);
  const abaUrl = aba ? buildCanonicalUrl(siteUrl, `/${municipio.slug}/${aba.slug}`) : municipioUrl;

  const breadcrumbs = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Litoral do Paraná',
      item: homeUrl
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: municipio.nome,
      item: municipioUrl
    }
  ];

  if (aba && aba.slug !== 'historia') {
    breadcrumbs.push({
      '@type': 'ListItem',
      position: 3,
      name: aba.label,
      item: abaUrl
    });
  }

  /** @type {Record<string, unknown>} */
  const destination = {
    '@type': 'TouristDestination',
    name: `${municipio.nome} — Litoral do Paraná`,
    description: municipio.subtitulo || DEFAULT_DESCRIPTION,
    url: abaUrl,
    inLanguage: 'pt-BR',
    containedInPlace: {
      '@type': 'AdministrativeArea',
      name: 'Litoral do Paraná, Brasil'
    }
  };

  if (
    municipio.coordenadas &&
    typeof municipio.coordenadas.lat === 'number' &&
    typeof municipio.coordenadas.lng === 'number'
  ) {
    destination.geo = {
      '@type': 'GeoCoordinates',
      latitude: municipio.coordenadas.lat,
      longitude: municipio.coordenadas.lng
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      destination,
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs
      }
    ]
  };
}
