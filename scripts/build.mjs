/**
 * @file Pipeline de build de produção e pré-renderização estática (Zero frameworks).
 * - Compila CSS via Tailwind CLI com hash de conteúdo: dist/assets/styles.[hash].css
 * - Copia src/data -> dist/data, src/js -> dist/js e public -> dist (mesmo mapeamento do dev-server)
 * - Pré-renderiza as 43 rotas estáticas (/, 7x /:municipio, 35x /:municipio/:aba) + 404.html
 * - Gera dist/sitemap.xml e dist/robots.txt usando process.env.SITE_URL
 */

import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform as esbuildTransform } from 'esbuild';

import { INITIAL_MAP_HIGHLIGHT_ID } from '../src/js/state.js';
import {
  DEFAULT_DESCRIPTION,
  SITE_NAME,
  buildCanonicalUrl,
  buildHomeJsonLd,
  buildMunicipioJsonLd
} from '../src/js/utils/seo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DIST_ASSETS_DIR = path.join(DIST_DIR, 'assets');
const DIST_DATA_DIR = path.join(DIST_DIR, 'data');
const DIST_JS_DIR = path.join(DIST_DIR, 'js');

const SRC_DATA_DIR = path.join(ROOT_DIR, 'src', 'data');
const SRC_JS_DIR = path.join(ROOT_DIR, 'src', 'js');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SHELL_HTML_PATH = path.join(ROOT_DIR, 'index.html');
const TAILWIND_CLI_PATH = path.join(ROOT_DIR, 'node_modules', 'tailwindcss', 'lib', 'cli.js');

const SITE_URL = (process.env.SITE_URL || 'https://litoral-parana.vercel.app').replace(/\/+$/, '');
const DEFAULT_ABA_SLUG = 'historia';

const CORE_PRELOAD_MODULES = [
  '/js/main.js',
  '/js/state.js',
  '/js/router.js',
  '/js/utils/dom.js',
  '/js/utils/a11y.js',
  '/js/utils/data-loader.js',
  '/js/utils/seo.js'
];

const HOME_PRELOAD_MODULES = [
  ...CORE_PRELOAD_MODULES,
  '/js/pages/home-page.js',
  '/js/components/mapa-svg.js',
  '/js/components/spotlight.js',
  '/js/components/lista-cidades.js'
];

const MUNICIPIO_PRELOAD_MODULES = [
  ...CORE_PRELOAD_MODULES,
  '/js/pages/municipio-page.js',
  '/js/components/tabs-municipio.js',
  '/js/components/video-facade.js',
  '/js/components/mapa-svg.js'
];

const NOT_FOUND_PRELOAD_MODULES = [...CORE_PRELOAD_MODULES, '/js/pages/not-found-page.js'];

/**
 * Escapa caracteres especiais HTML para interpolação segura no SSR estático.
 *
 * @param {unknown} value
 * @returns {string}
 */
function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Serializa JSON-LD escapando "<" para prevenir fechamento prematuro de </script>.
 *
 * @param {Record<string, unknown>} data
 * @returns {string}
 */
function serializeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/**
 * Formata um telefone brasileiro em href tel:+55...
 *
 * @param {string} telefone
 * @returns {string | null}
 */
function formatTelHref(telefone) {
  if (!telefone) return null;
  const primeiro = String(telefone).split('/')[0];
  const digitos = primeiro.replace(/\D/g, '');
  return digitos ? `tel:+55${digitos}` : null;
}

/**
 * Lê e interpreta um arquivo JSON UTF-8.
 *
 * @param {string} filePath
 * @returns {Promise<any>}
 */
async function readJson(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  return JSON.parse(raw);
}

/**
 * Copia recursivamente um diretório inteiro se ele existir.
 *
 * @param {string} sourceDir
 * @param {string} targetDir
 */
async function copyDirectory(sourceDir, targetDir) {
  try {
    await fs.access(sourceDir);
  } catch {
    return;
  }

  await fs.mkdir(targetDir, { recursive: true });
  const entries = await fs.readdir(sourceDir, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(sourceDir, entry.name);
    const destPath = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      await copyDirectory(srcPath, destPath);
    } else if (entry.isFile()) {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

/**
 * Minifica todos os módulos ES em src/js para dist/js via esbuild (sem bundling, mantendo /js/*).
 *
 * @param {string} sourceDir
 * @param {string} targetDir
 * @returns {Promise<{ count: number, rawBytes: number, minifiedBytes: number }>}
 */
async function buildMinifiedJs(sourceDir, targetDir) {
  await fs.mkdir(targetDir, { recursive: true });
  const entries = await fs.readdir(sourceDir, { withFileTypes: true });
  let count = 0;
  let rawBytes = 0;
  let minifiedBytes = 0;

  for (const entry of entries) {
    const srcPath = path.join(sourceDir, entry.name);
    const destPath = path.join(targetDir, entry.name);

    if (entry.isDirectory()) {
      const sub = await buildMinifiedJs(srcPath, destPath);
      count += sub.count;
      rawBytes += sub.rawBytes;
      minifiedBytes += sub.minifiedBytes;
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      const source = await fs.readFile(srcPath, 'utf8');
      const result = await esbuildTransform(source, {
        loader: 'js',
        format: 'esm',
        target: 'es2022',
        minify: true,
        legalComments: 'none'
      });
      await fs.writeFile(destPath, result.code, 'utf8');
      count += 1;
      rawBytes += Buffer.byteLength(source, 'utf8');
      minifiedBytes += Buffer.byteLength(result.code, 'utf8');
    } else if (entry.isFile()) {
      await fs.copyFile(srcPath, destPath);
    }
  }

  return { count, rawBytes, minifiedBytes };
}

/**
 * Compila src/css/main.css com Tailwind CLI e gera dist/assets/styles.[hash].css.
 *
 * @returns {Promise<{ fileName: string, href: string, bytes: number }>}
 */
async function buildHashedCss() {
  await fs.mkdir(DIST_ASSETS_DIR, { recursive: true });
  const tempCssPath = path.join(DIST_ASSETS_DIR, 'styles.tmp.css');

  execFileSync(
    process.execPath,
    [TAILWIND_CLI_PATH, '-i', './src/css/main.css', '-o', tempCssPath, '--minify'],
    {
      cwd: ROOT_DIR,
      stdio: 'inherit'
    }
  );

  const cssBuffer = await fs.readFile(tempCssPath);
  const hash = crypto.createHash('sha256').update(cssBuffer).digest('hex').slice(0, 8);
  const fileName = `styles.${hash}.css`;
  const finalPath = path.join(DIST_ASSETS_DIR, fileName);

  await fs.rename(tempCssPath, finalPath);
  return {
    fileName,
    href: `/assets/${fileName}`,
    bytes: cssBuffer.byteLength
  };
}

/**
 * Renderiza o SVG interativo completo da Home (idêntico ao mapa-svg.js para hidratação limpa).
 *
 * @param {any} geometria
 * @param {any[]} municipios
 * @param {string} activeId
 * @returns {string}
 */
function renderPrerenderedMapaSvg(geometria, municipios, activeId) {
  const municipiosBySlug = new Map(municipios.map((m) => [m.slug, m]));

  const labelsHtml = (geometria.rotulosCartograficos || [])
    .map((rotulo) => {
      const transform =
        typeof rotulo.rotacao === 'number'
          ? ` transform="rotate(${rotulo.rotacao} ${rotulo.x} ${rotulo.y})"`
          : '';
      return `<text x="${esc(rotulo.x)}" y="${esc(rotulo.y)}" font-family="'Plus Jakarta Sans', sans-serif" font-size="${esc(rotulo.tamanho)}" font-weight="800" fill="${esc(rotulo.cor)}" fill-opacity="${esc(rotulo.opacidade)}" text-anchor="middle" letter-spacing="${esc(rotulo.espacamento)}" aria-hidden="true"${transform}>${esc(rotulo.texto)}</text>`;
    })
    .join('');

  const compass = geometria.rosaDosVentos
    ? `<g transform="translate(${esc(geometria.rosaDosVentos.x)}, ${esc(geometria.rosaDosVentos.y)})" opacity="0.42" fill="#113524" aria-hidden="true">
        <circle cx="0" cy="0" r="24" fill="none" stroke="#113524" stroke-width="1.5" stroke-dasharray="3 3" />
        <polygon points="0,-20 5,-4 0,-8 -5,-4" />
        <polygon points="0,20 4,4 0,8 -4,4" opacity="0.45" />
        <polygon points="20,0 4,4 8,0 4,-4" opacity="0.45" />
        <polygon points="-20,0 -4,4 -8,0 -4,-4" opacity="0.45" />
        <text x="0" y="-27" font-family="'Syne', sans-serif" font-size="10" font-weight="800" text-anchor="middle">N</text>
      </g>`
    : '';

  const groupsHtml = (geometria.territorios || [])
    .map((territorio) => {
      const m = municipiosBySlug.get(territorio.slug);
      const id = String(m?.id || territorio.id);
      const nome = String(m?.nome || territorio.slug);
      const corMapa = String(m?.corMapa || '#1B5E3A');
      const focoEscuroAttr = m?.focoEscuro ? ' data-foco-escuro="true"' : '';
      const activeClass = id === String(activeId) ? ' is-active' : '';
      const marcador = territorio.marcador || { cx: 0, cy: 0, r: 15 };

      const pathsHtml = (territorio.paths || [])
        .map((d) => `<path class="municipio-path" fill="${esc(corMapa)}" d="${esc(d)}" />`)
        .join('');

      return `<g class="municipio-group${activeClass}" tabindex="0" role="link" aria-label="${esc(`${id} — ${nome}. Explorar município`)}" data-id="${esc(id)}" data-slug="${esc(territorio.slug)}" data-nome="${esc(`${id} — ${nome}`)}" data-cor="${esc(corMapa)}"${focoEscuroAttr}>
        ${pathsHtml}
        <circle class="marcador-pulso" cx="${esc(marcador.cx)}" cy="${esc(marcador.cy)}" r="${esc(marcador.r || 15)}" aria-hidden="true" />
        <circle class="marcador-circulo" cx="${esc(marcador.cx)}" cy="${esc(marcador.cy)}" r="${esc(marcador.r || 15)}" aria-hidden="true" />
        <text class="marcador-texto" x="${esc(marcador.cx)}" y="${esc(marcador.cy)}" aria-hidden="true">${esc(id)}</text>
      </g>`;
    })
    .join('');

  return `<svg id="mapa-litoral-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${esc(geometria.viewBox || '0 0 700 750')}" role="group" aria-label="Mapa interativo dos 7 municípios do Litoral do Paraná" class="w-full h-auto block overflow-visible">
    <defs>
      <pattern id="ondas-oceano" width="60" height="28" patternUnits="userSpaceOnUse">
        <path d="M 0 14 Q 15 8 30 14 T 60 14" fill="none" stroke="#1D3494" stroke-opacity="0.08" stroke-width="1.6" />
      </pattern>
    </defs>
    <rect x="0" y="0" width="${esc(geometria.width || 700)}" height="${esc(geometria.height || 750)}" fill="url(#ondas-oceano)" rx="18" aria-hidden="true" />
    ${labelsHtml}
    ${compass}
    ${groupsHtml}
  </svg>`;
}

/**
 * Renderiza o mini-mapa puramente decorativo para páginas de município.
 *
 * @param {any} geometria
 * @param {any[]} municipios
 * @param {string} activeSlug
 * @returns {string}
 */
function renderPrerenderedMiniMapa(geometria, municipios, activeSlug) {
  const municipiosBySlug = new Map(municipios.map((m) => [m.slug, m]));

  const shapesHtml = (geometria.territorios || [])
    .map((territorio) => {
      const isActive = territorio.slug === activeSlug;
      const m = municipiosBySlug.get(territorio.slug);
      const fill = isActive ? String(m?.corMapa || '#1B5E3A') : '#EAE1CE';

      const pathsHtml = (territorio.paths || [])
        .map(
          (d) =>
            `<path d="${esc(d)}" fill="${esc(fill)}" stroke="#11241B" stroke-width="${isActive ? '5' : '2.6'}" stroke-linejoin="round" opacity="${isActive ? '1' : '0.68'}" />`
        )
        .join('');

      const dotHtml =
        isActive && territorio.marcador
          ? `<circle cx="${esc(territorio.marcador.cx)}" cy="${esc(territorio.marcador.cy)}" r="16" fill="#F7F2E7" stroke="#11241B" stroke-width="5" />`
          : '';

      return `<g>${pathsHtml}${dotHtml}</g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${esc(geometria.viewBox || '0 0 700 750')}" class="w-full h-auto block" aria-hidden="true" focusable="false">${shapesHtml}</svg>`;
}

/**
 * Renderiza o HTML interno do <main> para a Home (compatível com hidratação em home-page.js).
 *
 * @param {any} geometria
 * @param {any[]} municipios
 * @returns {string}
 */
function renderHomeMainHtml(geometria, municipios) {
  const initialMunicipio =
    municipios.find((m) => String(m.id) === String(INITIAL_MAP_HIGHLIGHT_ID)) || municipios[0];
  const initialId = String(initialMunicipio.id);
  const badgeBg = String(initialMunicipio.corUi || initialMunicipio.corMapa || '#113524');

  const listItemsHtml = municipios
    .map((m) => {
      const id = String(m.id);
      const isHighlighted = id === initialId;
      const corUi = String(m.corUi || m.corMapa || '#113524');

      return `<li class="list-none">
        <a href="/${esc(m.slug)}" class="item-lista-cidade w-full flex items-center gap-3 p-3 rounded-2xl text-left${isHighlighted ? ' is-highlighted' : ''}" data-municipio-id="${esc(id)}" data-municipio-slug="${esc(m.slug)}">
          <span class="municipio-surface w-9 h-9 rounded-xl flex items-center justify-center font-display font-extrabold text-sm shrink-0 border-2 border-ink" data-tema-cor="${esc(corUi)}" aria-hidden="true">${esc(id)}</span>
          <span class="min-w-0 flex-1">
            <span class="font-nav-clean font-extrabold text-sm sm:text-base block leading-tight truncate">${esc(m.nome)}</span>
            <span class="item-vocacao text-[11px] sm:text-xs font-medium block truncate mt-0.5">${esc(m.vocacao || '')}</span>
          </span>
        </a>
      </li>`;
    })
    .join('');

  return `<section id="view-mapa" class="flex-1 flex flex-col justify-center relative overflow-hidden bg-forest textura-organica text-cream py-6 sm:py-10 lg:py-12 px-4 sm:px-6 lg:px-8 animate-view">
    <svg class="pointer-events-none absolute -top-16 -left-20 w-72 h-72 sm:w-96 sm:h-96 text-forest-card opacity-65" viewBox="0 0 200 200" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M42.7,-62.9C55.9,-54.3,67.6,-42.9,74.8,-28.9C82,-14.9,84.7,1.7,80.4,16.5C76.1,31.3,64.8,44.3,51.6,54.8C38.4,65.3,23.3,73.3,7.1,76.4C-9.1,79.5,-26.4,77.7,-41.4,69.5C-56.4,61.3,-69.1,46.7,-75.9,29.8C-82.7,12.9,-83.6,-6.3,-77.2,-23.1C-70.8,-39.9,-57.1,-54.3,-41.7,-62.3C-26.3,-70.3,-9.2,-71.9,3.7,-77C16.6,-82.1,29.5,-71.5,42.7,-62.9Z" transform="translate(100 100)" />
    </svg>
    <svg class="pointer-events-none absolute -bottom-20 -right-16 w-80 h-80 sm:w-[26rem] sm:h-[26rem] text-terracotta opacity-15" viewBox="0 0 200 200" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M38.1,-57.4C50.2,-49.4,61.3,-39.8,68.6,-27.4C75.9,-15,79.4,0.2,75.8,13.9C72.2,27.6,61.5,39.8,49.4,49.8C37.3,59.8,23.8,67.6,9.1,70.7C-5.6,73.8,-21.5,72.2,-35.4,64.8C-49.3,57.4,-61.2,44.2,-68.2,28.7C-75.2,13.2,-77.3,-4.6,-71.7,-19.8C-66.1,-35,-52.8,-47.6,-38.6,-54.9C-24.4,-62.2,-9.3,-64.2,2.8,-68.1C14.9,-72,26,-65.4,38.1,-57.4Z" transform="translate(100 100)" />
    </svg>
    <div class="max-w-5xl w-full mx-auto relative z-10 flex flex-col items-center gap-6 sm:gap-8">
      <div class="flex flex-col items-center text-center max-w-3xl mx-auto">
        <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-terracotta text-ink border-2 border-ink shadow-gravura text-[11px] sm:text-xs font-nav-clean font-extrabold tracking-wider uppercase mb-4">
          <span class="w-2 h-2 rounded-full bg-ink" aria-hidden="true"></span>
          7 Territórios Vivos • Paraná
        </div>
        <h1 id="home-titulo" tabindex="-1" class="font-editorial text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] mb-3.5 text-cream">
          Para onde nós <span class="italic text-ochre">iremos</span> hoje?
        </h1>
        <p class="text-cream-dark text-sm sm:text-base lg:text-lg leading-relaxed max-w-2xl mx-auto">
          Explore o mapa orgânico do Litoral Paranaense. Clique em qualquer território para mergulhar em sua história, sabores caiçaras, trilhas e anfitriões locais.
        </p>
      </div>

      <div class="w-full max-w-2xl">
        <div class="w-full bg-cream text-ink border-2 border-ink rounded-3xl shadow-gravura overflow-hidden">
          <div class="px-4 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-2 border-b-2 border-ink/10">
            <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-forest text-cream font-nav-clean text-[11px] sm:text-xs font-bold">
              <span class="w-2 h-2 rounded-full bg-lime" aria-hidden="true"></span>
              Mapa Interativo • Serra &amp; Mar
            </span>
            <span class="text-[11px] sm:text-xs font-nav-clean font-bold text-forest">
              <span class="sm:hidden">1º toque destaca • 2º abre</span>
              <span class="hidden sm:inline">Passe o mouse ou clique</span>
            </span>
          </div>

          <div class="relative px-2 sm:px-6 py-4 bg-gradient-to-br from-[#EDF5EE] via-[#E5F2F2] to-[#CFE9EC] select-none surface-light">
            <div class="w-full max-w-[500px] mx-auto">
              ${renderPrerenderedMapaSvg(geometria, municipios, initialId)}
            </div>
          </div>

          <div id="spotlight-bar" class="px-4 sm:px-6 py-4 bg-cream-dark border-t-2 border-ink flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 surface-light">
            <div class="flex items-start sm:items-center gap-3 min-w-0">
              <span id="spotlight-badge" class="municipio-surface w-10 h-10 rounded-xl flex items-center justify-center font-display font-extrabold text-sm shrink-0 border-2 border-ink" data-tema-cor="${esc(badgeBg)}" aria-hidden="true">${esc(initialId)}</span>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 id="spotlight-nome" class="font-nav-clean font-extrabold text-base sm:text-lg text-ink leading-tight">${esc(initialMunicipio.nome)}</h2>
                  <span id="spotlight-vocacao" class="text-[11px] font-nav-clean font-bold px-2 py-0.5 rounded-md bg-cream text-forest border border-ink/25">${esc(initialMunicipio.vocacao || '')}</span>
                </div>
                <p id="spotlight-desc" class="text-xs sm:text-sm text-ink/85 mt-0.5 line-clamp-2">${esc(initialMunicipio.subtitulo || '')}</p>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button" data-spotlight-toggle-cycle="true" aria-pressed="false" aria-label="Pausar rotação" title="Pausar rotação" class="w-10 h-10 rounded-xl bg-cream hover:bg-ochre text-ink border-2 border-ink flex items-center justify-center transition-colors shrink-0">
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
              </button>
              <button type="button" data-spotlight-prev="true" aria-label="Município anterior" title="Município anterior" class="w-10 h-10 rounded-xl bg-cream hover:bg-ochre text-ink border-2 border-ink flex items-center justify-center transition-colors shrink-0">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7" /></svg>
              </button>
              <button type="button" data-spotlight-next="true" aria-label="Próximo município" title="Próximo município" class="w-10 h-10 rounded-xl bg-cream hover:bg-ochre text-ink border-2 border-ink flex items-center justify-center transition-colors shrink-0">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7" /></svg>
              </button>
              <a id="spotlight-cta" href="/${esc(initialMunicipio.slug)}" aria-label="${esc(`Explorar ${initialMunicipio.nome}`)}" class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-xl bg-forest hover:bg-terracotta text-cream hover:text-ink border-2 border-ink shadow-gravura-ink font-nav-clean text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap">
                <span>Explorar</span>
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
              </a>
            </div>
          </div>
        </div>
      </div>

      <section aria-labelledby="titulo-lista-cidades" class="w-full bg-cream text-ink border-2 border-ink rounded-3xl p-4 sm:p-6 shadow-gravura">
        <div class="flex items-center justify-between gap-2 mb-4 px-1">
          <h2 id="titulo-lista-cidades" class="font-nav-clean text-xs sm:text-sm font-extrabold uppercase tracking-wider text-forest">Escolha seu Destino</h2>
          <span class="font-nav-clean text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-lime text-ink border border-ink">${esc(municipios.length)} municípios</span>
        </div>
        <ul id="lista-cidades" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 surface-light">${listItemsHtml}</ul>
      </section>
    </div>
  </section>`;
}

/**
 * Renderiza o conteúdo do <section role="tabpanel"> da aba selecionada (SSR estático).
 *
 * @param {string} abaSlug
 * @param {any} municipioMeta
 * @param {any} municipioData
 * @returns {string}
 */
function renderPrerenderedTabPanel(abaSlug, municipioMeta, municipioData) {
  let innerHtml = '';

  if (abaSlug === 'historia') {
    const historia = municipioData.historia || {};
    const marcos = Array.isArray(historia.marcos) ? historia.marcos : [];
    const marcosHtml =
      marcos.length > 0
        ? `<section aria-labelledby="titulo-linha-tempo" class="lg:col-span-7 card-gravura-sand p-5 sm:p-8">
            <h2 id="titulo-linha-tempo" class="font-editorial text-xl sm:text-2xl font-extrabold text-ink mb-5">Linha do Tempo Histórica</h2>
            <ol class="space-y-3.5">
              ${marcos
                .map(
                  (marco) => `<li class="p-4 rounded-2xl bg-cream border-2 border-ink list-none">
                    <span class="inline-block font-nav-clean text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-forest text-cream mb-2">${esc(marco.ano)}</span>
                    <h3 class="font-nav-clean font-extrabold text-sm sm:text-base text-ink mb-1">${esc(marco.titulo)}</h3>
                    <p class="text-xs sm:text-sm text-ink/80 leading-relaxed">${esc(marco.desc)}</p>
                  </li>`
                )
                .join('')}
            </ol>
          </section>`
        : '';

    innerHtml = `<div class="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
      <article class="lg:col-span-5 card-gravura p-5 sm:p-8">
        <span class="tag-gravura tag-ochre mb-3">Origens &amp; Formação</span>
        <h2 class="font-editorial text-2xl sm:text-3xl font-extrabold text-ink mb-4 leading-tight">A História de ${esc(municipioMeta.nome)}</h2>
        <p class="text-sm sm:text-base text-ink/85 leading-relaxed">${esc(historia.resumo || '')}</p>
      </article>
      ${marcosHtml}
    </div>`;
  } else if (abaSlug === 'gastronomia') {
    const gastronomia = municipioData.gastronomia || {};
    const pratos = Array.isArray(gastronomia.pratos) ? gastronomia.pratos : [];
    const diretorio = Array.isArray(gastronomia.diretorio) ? gastronomia.diretorio : [];

    const pratosHtml =
      pratos.length > 0
        ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            ${pratos
              .map(
                (item) => `<article class="card-gravura p-5 sm:p-6">
                  ${item.onde ? `<div class="tag-gravura tag-ochre mb-3">Onde encontrar: ${esc(item.onde)}</div>` : ''}
                  <h3 class="font-nav-clean text-base sm:text-lg font-extrabold text-ink mb-2">${esc(item.prato)}</h3>
                  <p class="text-sm text-ink/85 leading-relaxed">${esc(item.desc)}</p>
                </article>`
              )
              .join('')}
          </div>`
        : '';

    const diretorioHtml =
      diretorio.length > 0
        ? `<section aria-labelledby="titulo-diretorio-gastronomico" class="mt-8 card-gravura-sand p-5 sm:p-7">
            <span class="tag-gravura tag-forest mb-3">Diretório Gastronômico</span>
            <h3 id="titulo-diretorio-gastronomico" class="font-editorial text-xl sm:text-2xl font-extrabold text-ink mb-4">Bares e Restaurantes em ${esc(municipioMeta.nome)}</h3>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              ${diretorio
                .map(
                  (loc) => `<article class="bg-cream rounded-2xl p-4 border-2 border-ink">
                    <h4 class="font-nav-clean font-extrabold text-sm text-ink mb-1.5">${esc(loc.nome)}</h4>
                    <p class="text-xs sm:text-sm text-ink/80 leading-relaxed">${esc(loc.detalhe)}</p>
                  </article>`
                )
                .join('')}
            </div>
          </section>`
        : '';

    innerHtml = `<div class="mb-5">
      <h2 class="font-editorial text-2xl sm:text-3xl font-extrabold text-ink">Sabores Típicos de ${esc(municipioMeta.nome)}</h2>
      <p class="text-ink/80 text-sm sm:text-base mt-1">Pratos tradicionais, ingredientes locais e onde experimentar a gastronomia caiçara e serrana.</p>
    </div>${pratosHtml}${diretorioHtml}`;
  } else if (abaSlug === 'roteiros') {
    const roteiros = municipioData.roteiros || {};
    const atracoes = Array.isArray(roteiros.atracoes) ? roteiros.atracoes : [];
    const eventos = Array.isArray(roteiros.eventos) ? roteiros.eventos : [];

    const atracoesHtml =
      atracoes.length > 0
        ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            ${atracoes
              .map(
                (atr) => `<article class="card-gravura p-5 sm:p-6">
                  ${atr.tipo ? `<span class="tag-gravura tag-lime mb-3">${esc(atr.tipo)}</span>` : ''}
                  <h3 class="font-nav-clean text-base sm:text-lg font-extrabold text-ink mb-2">${esc(atr.titulo)}</h3>
                  <p class="text-sm text-ink/85 leading-relaxed">${esc(atr.desc)}</p>
                </article>`
              )
              .join('')}
          </div>`
        : '';

    const eventosHtml =
      eventos.length > 0
        ? `<section aria-labelledby="titulo-eventos" class="mt-8 card-gravura-sand p-5 sm:p-7">
            <span class="tag-gravura tag-terracotta mb-3">Calendário Oficial</span>
            <h3 id="titulo-eventos" class="font-editorial text-xl sm:text-2xl font-extrabold text-ink mb-4">Principais Eventos em ${esc(municipioMeta.nome)}</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              ${eventos
                .map(
                  (ev) => `<article class="bg-cream rounded-2xl p-4 border-2 border-ink">
                    ${ev.periodo ? `<span class="inline-block font-nav-clean text-[11px] font-extrabold text-ink bg-lime px-2.5 py-0.5 rounded-full border border-ink mb-2">${esc(ev.periodo)}</span>` : ''}
                    <h4 class="font-nav-clean font-extrabold text-sm sm:text-base text-ink mb-1">${esc(ev.nome)}</h4>
                    <p class="text-xs sm:text-sm text-ink/80 leading-relaxed">${esc(ev.desc)}</p>
                  </article>`
                )
                .join('')}
            </div>
          </section>`
        : '';

    innerHtml = `<div class="mb-5">
      <h2 class="font-editorial text-2xl sm:text-3xl font-extrabold text-ink">Roteiros e Experiências em ${esc(municipioMeta.nome)}</h2>
      <p class="text-ink/80 text-sm sm:text-base mt-1">Atrações naturais, passeios históricos, esportes e atividades ao ar livre recomendadas.</p>
    </div>${atracoesHtml}${eventosHtml}`;
  } else if (abaSlug === 'guias') {
    const secoes = (municipioData.guias?.secoes || []).filter(
      (secao) => Array.isArray(secao.itens) && secao.itens.length > 0
    );

    innerHtml = `<div class="space-y-6 sm:space-y-8">
      ${secoes
        .map(
          (secao) => `<section class="card-gravura-sand p-5 sm:p-7">
            <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
              <div>
                ${secao.badge ? `<span class="tag-gravura tag-forest mb-2.5">${esc(secao.badge)}</span>` : ''}
                <h2 class="font-editorial text-xl sm:text-2xl font-extrabold text-ink leading-tight">${esc(secao.titulo)}</h2>
                ${secao.subtitulo ? `<p class="text-xs sm:text-sm text-ink/80 mt-1 max-w-2xl leading-relaxed">${esc(secao.subtitulo)}</p>` : ''}
              </div>
              ${
                secao.linkOficial
                  ? `<a href="${esc(secao.linkOficial)}" target="_blank" rel="noopener noreferrer external" class="btn-gravura btn-gravura-cream text-xs shrink-0">${esc(secao.linkLabel || 'Ver no portal oficial ↗')}</a>`
                  : ''
              }
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              ${secao.itens
                .map((item) => {
                  const telHref = item.telefone ? formatTelHref(item.telefone) : null;
                  const metaParts = [
                    item.local
                      ? `<p class="flex items-start gap-2 leading-snug"><span class="font-extrabold text-forest shrink-0">Local:</span><span class="text-ink/85">${esc(item.local)}</span></p>`
                      : '',
                    item.horario
                      ? `<p class="flex items-start gap-2 leading-snug"><span class="font-extrabold text-forest shrink-0">Funcionamento:</span><span class="text-ink/85">${esc(item.horario)}</span></p>`
                      : '',
                    item.telefone
                      ? `<p class="flex items-start gap-2 leading-snug"><span class="font-extrabold text-forest shrink-0">Telefone:</span>${
                          telHref
                            ? `<a href="${esc(telHref)}" class="link-territorio">${esc(item.telefone)}</a>`
                            : `<span class="font-bold">${esc(item.telefone)}</span>`
                        }</p>`
                      : '',
                    item.extra
                      ? `<p class="text-[11px] font-medium text-forest pt-0.5 leading-snug">${esc(item.extra)}</p>`
                      : ''
                  ].filter(Boolean);

                  return `<article class="bg-cream rounded-2xl p-4 sm:p-5 border-2 border-ink flex flex-col justify-between gap-3">
                    <div>
                      <div class="flex items-start justify-between gap-2 mb-2">
                        <h3 class="font-nav-clean font-extrabold text-sm sm:text-base text-ink leading-snug">${esc(item.nome)}</h3>
                        ${item.tag ? `<span class="shrink-0 font-nav-clean text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-md bg-ochre text-ink border border-ink">${esc(item.tag)}</span>` : ''}
                      </div>
                      <p class="text-xs sm:text-sm text-ink/85 leading-relaxed">${esc(item.desc)}</p>
                    </div>
                    ${metaParts.length > 0 ? `<div class="pt-3 border-t border-ink/15 space-y-1.5 text-xs text-ink">${metaParts.join('')}</div>` : ''}
                  </article>`;
                })
                .join('')}
            </div>
          </section>`
        )
        .join('')}
    </div>`;
  } else if (abaSlug === 'ajuda') {
    const emergencia = Array.isArray(municipioData.ajuda?.emergencia)
      ? municipioData.ajuda.emergencia
      : [];
    const dicas = Array.isArray(municipioData.ajuda?.dicas) ? municipioData.ajuda.dicas : [];

    const emergHtml =
      emergencia.length > 0
        ? `<section class="lg:col-span-6 card-gravura p-5 sm:p-8">
            <div class="flex items-center gap-3 mb-5">
              <span class="w-10 h-10 rounded-xl bg-coral-ui text-cream border-2 border-ink flex items-center justify-center shrink-0" aria-hidden="true">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </span>
              <h2 class="font-nav-clean text-lg sm:text-xl font-extrabold text-ink">Saúde, Turismo &amp; Emergência</h2>
            </div>
            <div class="space-y-3">
              ${emergencia
                .map(
                  (item) => `<article class="p-4 rounded-2xl bg-cream border-2 border-ink">
                    <h3 class="font-nav-clean font-extrabold text-ink text-sm">${esc(item.servico)}</h3>
                    <p class="text-xs sm:text-sm text-ink/80 mt-1 leading-relaxed">${esc(item.detalhe)}</p>
                    ${
                      item.site
                        ? `<p class="mt-2"><a href="${esc(item.site)}" target="_blank" rel="noopener noreferrer external" class="link-territorio text-xs sm:text-sm break-all">Site oficial: ${esc(item.site)} ↗</a></p>`
                        : ''
                    }
                  </article>`
                )
                .join('')}
            </div>
          </section>`
        : '';

    const dicasHtml =
      dicas.length > 0
        ? `<section class="lg:col-span-6 card-gravura p-5 sm:p-8">
            <div class="flex items-center gap-3 mb-5">
              <span class="w-10 h-10 rounded-xl bg-lime text-ink border-2 border-ink flex items-center justify-center shrink-0" aria-hidden="true">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </span>
              <h2 class="font-nav-clean text-lg sm:text-xl font-extrabold text-ink">Dicas Práticas ao Visitante</h2>
            </div>
            <ul class="space-y-3">
              ${dicas
                .map(
                  (
                    dica
                  ) => `<li class="flex items-start gap-3 p-4 rounded-2xl bg-cream-dark/65 border-2 border-ink text-sm text-ink leading-relaxed list-none">
                    <span class="w-2.5 h-2.5 rounded-full bg-terracotta border border-ink mt-1.5 shrink-0" aria-hidden="true"></span>
                    <span>${esc(dica)}</span>
                  </li>`
                )
                .join('')}
            </ul>
          </section>`
        : '';

    innerHtml = `<div class="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">${emergHtml}${dicasHtml}</div>`;
  }

  return `<section id="panel-${esc(abaSlug)}" role="tabpanel" aria-labelledby="tab-${esc(abaSlug)}" tabindex="0" class="animate-view surface-light">${innerHtml}</section>`;
}

/**
 * Renderiza o HTML interno do <main> para um município e aba (compatível com hidratação).
 *
 * @param {object} params
 * @param {any} params.geometria
 * @param {any[]} params.municipios
 * @param {any[]} params.abas
 * @param {any} params.municipioMeta
 * @param {any} params.municipioData
 * @param {string} params.abaSlug
 * @returns {string}
 */
function renderMunicipioMainHtml({
  geometria,
  municipios,
  abas,
  municipioMeta,
  municipioData,
  abaSlug
}) {
  const slug = String(municipioMeta.slug);
  const bannerBg = String(municipioMeta.corUi || municipioMeta.corMapa || '#1D3494');

  const mobileOptionsHtml = municipios
    .map(
      (m) =>
        `<option value="${esc(m.slug)}"${m.slug === slug ? ' selected' : ''}>${esc(`${m.id} — ${m.nome}`)}</option>`
    )
    .join('');

  const desktopPillsHtml = municipios
    .map((m) => {
      const isCurrent = m.slug === slug;
      const cls = isCurrent
        ? 'px-3 py-1.5 rounded-xl bg-ochre text-ink border-2 border-ink font-nav-clean font-extrabold text-xs shadow-gravura-ink'
        : 'px-3 py-1.5 rounded-xl bg-cream text-ink hover:bg-ochre border-2 border-ink font-nav-clean font-bold text-xs transition-colors';
      return `<a href="/${esc(m.slug)}"${isCurrent ? ' aria-current="page"' : ''} class="${cls}">${esc(m.nome)}</a>`;
    })
    .join('');

  const metaCardsHtml = [
    ['Fundação', municipioMeta.fundacao],
    ['Área Territorial', municipioMeta.area],
    ['População', municipioMeta.populacao],
    ['Acesso Principal', municipioMeta.acesso]
  ]
    .map(
      ([
        label,
        val
      ]) => `<div class="px-3.5 py-2.5 rounded-xl bg-cream text-ink border-2 border-ink">
        <span class="text-forest block text-[10px] font-nav-clean font-bold uppercase tracking-wider">${esc(label)}</span>
        <strong class="font-nav-clean font-extrabold text-xs sm:text-sm block mt-0.5">${esc(val)}</strong>
      </div>`
    )
    .join('');

  const tabsHtml = abas
    .map((aba) => {
      const isActive = aba.slug === abaSlug;
      const tabCls = isActive
        ? 'inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl font-nav-clean font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors bg-forest text-cream border-2 border-ink shadow-gravura-ink'
        : 'inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl font-nav-clean font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors bg-cream text-ink border-2 border-ink hover:bg-ochre hover:text-ink';
      const iconHtml = aba.icone
        ? `<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="${esc(aba.icone)}" /></svg>`
        : '';

      return `<a id="tab-${esc(aba.slug)}" href="/${esc(slug)}/${esc(aba.slug)}" role="tab" aria-selected="${isActive ? 'true' : 'false'}" aria-controls="panel-${esc(aba.slug)}" tabindex="${isActive ? '0' : '-1'}" data-aba-slug="${esc(aba.slug)}" data-router-ignore="true" class="${tabCls}">${iconHtml}<span>${esc(aba.label)}</span></a>`;
    })
    .join('');

  const currentIdx = Math.max(
    0,
    municipios.findIndex((m) => m.slug === slug)
  );
  const prevCity = municipios[(currentIdx - 1 + municipios.length) % municipios.length];
  const nextCity = municipios[(currentIdx + 1) % municipios.length];

  return `<div id="view-cidade" class="flex-1 bg-cream textura-organica text-ink pb-20 animate-view">
    <div id="cidade-banner" class="municipio-surface relative overflow-hidden border-b-4 border-ink transition-colors duration-300" data-tema-cor="${esc(bannerBg)}">
      <svg class="pointer-events-none absolute -right-24 -bottom-24 w-96 h-96 opacity-15 text-black" viewBox="0 0 200 200" fill="currentColor" aria-hidden="true" focusable="false">
        <path d="M44.7,-76.4C58.8,-69.2,71.8,-59.1,79.6,-45.8C87.4,-32.6,90,-16.3,88.5,-0.9C87,14.6,81.4,29.2,73.1,42.2C64.8,55.2,53.8,66.6,40.5,74.3C27.2,82,11.6,86,-3.2,91.5C-18,97,-32,104,-44.6,98.6C-57.2,93.2,-68.4,75.4,-76.3,58.8C-84.2,42.2,-88.8,26.8,-90.1,11.1C-91.4,-4.6,-89.4,-20.6,-82.3,-34.4C-75.2,-48.2,-63,-59.8,-49.1,-67.1C-35.2,-74.4,-19.6,-77.4,-3.1,-72C13.4,-66.6,30.6,-83.6,44.7,-76.4Z" transform="translate(100 100)" />
      </svg>
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 relative z-10">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6 sm:mb-8">
          <div class="flex items-center justify-between gap-2.5 w-full md:w-auto">
            <a href="/" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cream hover:bg-ochre text-ink border-2 border-ink shadow-gravura-ink font-nav-clean font-extrabold text-xs sm:text-sm transition-colors shrink-0">
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7" /></svg>
              <span>Voltar ao Mapa</span>
            </a>
            <div class="relative flex-1 max-w-[215px] md:hidden surface-light">
              <label for="mobile-city-select" class="sr-only">Trocar município</label>
              <select id="mobile-city-select" class="w-full appearance-none px-3.5 py-2 pr-8 rounded-xl bg-cream text-ink border-2 border-ink shadow-gravura-ink font-nav-clean font-extrabold text-xs">${mobileOptionsHtml}</select>
              <svg class="w-4 h-4 text-ink pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7" /></svg>
            </div>
          </div>
          <nav id="desktop-nav-cidades" aria-label="Trocar município" class="hidden md:flex items-center gap-1.5 flex-wrap justify-end">${desktopPillsHtml}</nav>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div class="lg:col-span-8">
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cream text-ink border-2 border-ink font-nav-clean text-[11px] font-extrabold uppercase tracking-wider mb-3">
              <span>Território Nº ${esc(municipioMeta.id)}</span>
              <span aria-hidden="true">•</span>
              <span>Litoral do Paraná</span>
            </div>
            <h1 id="cidade-titulo" tabindex="-1" class="font-editorial text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight mb-2.5 leading-tight">${esc(municipioMeta.nome)}</h1>
            <p id="cidade-subtitulo" class="text-sm sm:text-lg font-medium max-w-2xl leading-relaxed opacity-95">${esc(municipioMeta.subtitulo || '')}</p>
            <div class="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">${metaCardsHtml}</div>
          </div>
          <div class="hidden lg:flex lg:col-span-4 justify-end">
            <div class="bg-cream text-ink border-2 border-ink rounded-2xl p-4 w-52 text-center shadow-gravura-ink">
              <span class="font-nav-clean text-[11px] font-extrabold uppercase tracking-wider text-forest block mb-2">Localização</span>
              <div id="mini-mapa-container" class="w-36 mx-auto">${renderPrerenderedMiniMapa(geometria, municipios, slug)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="bg-cream-dark border-b-2 border-ink sticky top-16 z-30">
      <div class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div id="tabs-navigation" role="tablist" aria-label="${esc(`Seções de ${municipioMeta.nome}`)}" class="flex items-center gap-2 overflow-x-auto no-scrollbar py-3 surface-light">${tabsHtml}</div>
      </div>
    </div>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
      <div id="tab-content-container">${renderPrerenderedTabPanel(abaSlug, municipioMeta, municipioData)}</div>
      <nav aria-label="Navegação entre municípios" class="mt-12 pt-6 border-t-2 border-ink/15 flex items-center justify-between gap-3 surface-light">
        <a id="btn-prev-cidade" href="/${esc(prevCity.slug)}" class="flex-1 sm:flex-initial inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-white hover:bg-ochre text-ink border-2 border-ink shadow-gravura-ink font-nav-clean transition-colors text-left">
          <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7" /></svg>
          <span class="min-w-0">
            <span class="block text-[10px] font-bold uppercase text-forest">Anterior</span>
            <strong class="block text-xs sm:text-sm font-extrabold truncate">${esc(prevCity.nome)}</strong>
          </span>
        </a>
        <a id="btn-next-cidade" href="/${esc(nextCity.slug)}" class="flex-1 sm:flex-initial inline-flex items-center justify-end gap-2.5 px-4 py-3 rounded-2xl bg-white hover:bg-ochre text-ink border-2 border-ink shadow-gravura-ink font-nav-clean transition-colors text-right">
          <span class="min-w-0">
            <span class="block text-[10px] font-bold uppercase text-forest">Próximo</span>
            <strong class="block text-xs sm:text-sm font-extrabold truncate">${esc(nextCity.nome)}</strong>
          </span>
          <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7" /></svg>
        </a>
      </nav>
    </div>
  </div>`;
}

/**
 * Renderiza o HTML interno do <main> para a página 404.html.
 *
 * @param {any[]} municipios
 * @returns {string}
 */
function renderNotFoundMainHtml(municipios) {
  const cityLinksHtml = municipios
    .map(
      (m) =>
        `<a href="/${esc(m.slug)}" class="px-3 py-1.5 rounded-xl bg-cream-dark hover:bg-ochre text-ink border-2 border-ink font-nav-clean text-xs font-extrabold transition-colors">${esc(`${m.id} — ${m.nome}`)}</a>`
    )
    .join('');

  return `<div class="flex-1 flex items-center justify-center bg-forest textura-organica py-12 px-4 sm:px-6 lg:px-8 animate-view">
    <section class="max-w-2xl w-full mx-auto card-gravura-cream p-6 sm:p-10 text-center surface-light">
      <span class="tag-gravura tag-coral-ui mb-4">Erro 404</span>
      <h1 id="not-found-titulo" tabindex="-1" class="font-editorial text-3xl sm:text-4xl font-extrabold text-ink mb-3">Território não encontrado</h1>
      <p class="text-sm sm:text-base text-ink/85 leading-relaxed mb-6">Não encontramos o endereço solicitado no guia do Litoral do Paraná.</p>
      <div class="mb-8">
        <a href="/" class="btn-gravura btn-gravura-primary text-sm">← Voltar ao Mapa Interativo</a>
      </div>
      <div class="pt-6 border-t-2 border-ink/15">
        <p class="font-nav-clean text-xs font-extrabold uppercase tracking-wider text-forest mb-3">Ou escolha um dos 7 municípios</p>
        <div class="flex flex-wrap justify-center gap-2">${cityLinksHtml}</div>
      </div>
    </section>
  </div>`;
}

/**
 * Monta o documento HTML completo a partir da shell index.html + SEO + main pré-renderizado.
 *
 * @param {object} params
 * @param {string} params.shellHtml
 * @param {string} params.cssHref
 * @param {string} params.title
 * @param {string} params.description
 * @param {string} params.routePath
 * @param {string} [params.canonicalPath]
 * @param {string} [params.robots='index, follow']
 * @param {Record<string, unknown> | null} [params.jsonLd=null]
 * @param {boolean} [params.showHeaderBack=false]
 * @param {string[]} [params.preloadModules]
 * @param {string} params.mainHtml
 * @returns {string}
 */
function renderFullDocument({
  shellHtml,
  cssHref,
  title,
  description,
  routePath,
  canonicalPath = routePath,
  robots = 'index, follow',
  jsonLd = null,
  showHeaderBack = false,
  preloadModules = CORE_PRELOAD_MODULES,
  mainHtml
}) {
  const canonicalUrl = buildCanonicalUrl(SITE_URL, canonicalPath);
  const ogImageUrl = buildCanonicalUrl(SITE_URL, '/og-cover.png');

  const preloadLinks = preloadModules
    .map((href) => `<link rel="modulepreload" href="${esc(href)}" />`)
    .join('\n    ');

  const seoHeadBlock = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<meta name="robots" content="${esc(robots)}" />`,
    `<link rel="canonical" href="${esc(canonicalUrl)}" />`,
    `<meta property="og:site_name" content="${esc(SITE_NAME)}" />`,
    '<meta property="og:locale" content="pt_BR" />',
    '<meta property="og:type" content="website" />',
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(canonicalUrl)}" />`,
    `<meta property="og:image" content="${esc(ogImageUrl)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${esc(ogImageUrl)}" />`,
    jsonLd
      ? `<script type="application/ld+json" data-seo-jsonld="true">${serializeJsonLd(jsonLd)}</script>`
      : ''
  ]
    .filter(Boolean)
    .join('\n    ');

  let html = shellHtml;

  // Substitui <title> + <meta name="description"> iniciais pelo bloco SEO completo da rota
  html = html.replace(
    /<title>[\s\S]*?<\/title>\s*<meta\s+name="description"[\s\S]*?\/>/,
    seoHeadBlock
  );

  // Troca CSS para o arquivo com hash imutável e injeta modulepreload dos módulos críticos da rota
  html = html.replace(
    '<link rel="stylesheet" href="/assets/styles.css" />',
    `<link rel="stylesheet" href="${esc(cssHref)}" />${preloadLinks ? `\n    ${preloadLinks}` : ''}`
  );

  // Ajusta visibilidade inicial do botão "Mapa" no header conforme a rota
  if (showHeaderBack) {
    html = html.replace(
      /(id="btn-header-voltar"[\s\S]*?class=")hidden(\s+items-center)/,
      '$1inline-flex$2'
    );
  }

  // Injeta conteúdo pré-renderizado dentro do único <main id="conteudo-principal">
  html = html.replace(
    /<main id="conteudo-principal"[^>]*>[\s\S]*?<\/main>/,
    `<main id="conteudo-principal" tabindex="-1" class="flex-1 flex flex-col" data-prerendered-route="${esc(routePath)}">${mainHtml}</main>`
  );

  return html;
}

/**
 * Grava um arquivo criando os diretórios intermediários automaticamente.
 *
 * @param {string} targetPath
 * @param {string} content
 */
async function writeRouteFile(targetPath, content) {
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, content, 'utf8');
}

/**
 * Gera dist/sitemap.xml com todas as 43 rotas canônicas.
 *
 * @param {Array<{ path: string, priority: string, changefreq: string }>} entries
 * @returns {string}
 */
function buildSitemapXml(entries) {
  const lastmod = new Date().toISOString().slice(0, 10);
  const urlsXml = entries
    .map(
      (entry) => `  <url>
    <loc>${esc(buildCanonicalUrl(SITE_URL, entry.path))}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>
`;
}

/**
 * Executa o build completo de produção em /dist.
 */
async function runBuild() {
  const startedAt = Date.now();

  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(DIST_DIR, { recursive: true });

  const cssInfo = await buildHashedCss();

  const [, jsInfo] = await Promise.all([
    copyDirectory(SRC_DATA_DIR, DIST_DATA_DIR),
    buildMinifiedJs(SRC_JS_DIR, DIST_JS_DIR),
    copyDirectory(PUBLIC_DIR, DIST_DIR)
  ]);

  const [shellHtml, abas, geometria, municipios] = await Promise.all([
    fs.readFile(SHELL_HTML_PATH, 'utf8'),
    readJson(path.join(SRC_DATA_DIR, 'abas.json')),
    readJson(path.join(SRC_DATA_DIR, 'geometria-mapa.json')),
    readJson(path.join(SRC_DATA_DIR, 'municipios-index.json'))
  ]);

  /** @type {Array<{ path: string, priority: string, changefreq: string }>} */
  const sitemapEntries = [];
  let prerenderedCount = 0;

  // 1. Rota Home (/)
  const homeHtml = renderFullDocument({
    shellHtml,
    cssHref: cssInfo.href,
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    routePath: '/',
    jsonLd: buildHomeJsonLd({ siteUrl: SITE_URL, municipios }),
    showHeaderBack: false,
    preloadModules: HOME_PRELOAD_MODULES,
    mainHtml: renderHomeMainHtml(geometria, municipios)
  });
  await writeRouteFile(path.join(DIST_DIR, 'index.html'), homeHtml);
  sitemapEntries.push({ path: '/', priority: '1.0', changefreq: 'weekly' });
  prerenderedCount += 1;

  // 2. Rotas dos 7 municípios (/:slug) + 35 abas (/:slug/:aba)
  for (const municipioMeta of municipios) {
    const slug = String(municipioMeta.slug);
    const municipioData = await readJson(path.join(SRC_DATA_DIR, 'municipios', `${slug}.json`));
    const defaultAba = abas.find((a) => a.slug === DEFAULT_ABA_SLUG) || abas[0];

    // Rota raiz do município (/:slug -> pré-renderizada com canonical apontando para /:slug/historia)
    const rootCityHtml = renderFullDocument({
      shellHtml,
      cssHref: cssInfo.href,
      title: `${municipioMeta.nome} — ${SITE_NAME}`,
      description: String(municipioMeta.subtitulo || DEFAULT_DESCRIPTION),
      routePath: `/${slug}`,
      canonicalPath: `/${slug}/${defaultAba.slug}`,
      jsonLd: buildMunicipioJsonLd({
        siteUrl: SITE_URL,
        municipio: municipioMeta,
        aba: defaultAba
      }),
      showHeaderBack: true,
      preloadModules: MUNICIPIO_PRELOAD_MODULES,
      mainHtml: renderMunicipioMainHtml({
        geometria,
        municipios,
        abas,
        municipioMeta,
        municipioData,
        abaSlug: defaultAba.slug
      })
    });
    await writeRouteFile(path.join(DIST_DIR, slug, 'index.html'), rootCityHtml);
    prerenderedCount += 1;

    // 5 rotas canônicas de aba para cada município (/:slug/:aba)
    for (const aba of abas) {
      const routePath = `/${slug}/${aba.slug}`;
      const abaHtml = renderFullDocument({
        shellHtml,
        cssHref: cssInfo.href,
        title: `${municipioMeta.nome}: ${aba.tituloSeo || aba.label} — ${SITE_NAME}`,
        description:
          `${aba.descricaoSeo || aba.label} em ${municipioMeta.nome}. ${municipioMeta.subtitulo || ''}`.trim(),
        routePath,
        canonicalPath: routePath,
        jsonLd: buildMunicipioJsonLd({
          siteUrl: SITE_URL,
          municipio: municipioMeta,
          aba
        }),
        showHeaderBack: true,
        mainHtml: renderMunicipioMainHtml({
          geometria,
          municipios,
          abas,
          municipioMeta,
          municipioData,
          abaSlug: aba.slug
        })
      });
      await writeRouteFile(path.join(DIST_DIR, slug, aba.slug, 'index.html'), abaHtml);
      sitemapEntries.push({
        path: routePath,
        priority: aba.slug === DEFAULT_ABA_SLUG ? '0.9' : '0.7',
        changefreq: aba.slug === DEFAULT_ABA_SLUG ? 'weekly' : 'monthly'
      });
      prerenderedCount += 1;
    }
  }

  // 3. Página 404.html (noindex, follow)
  const notFoundHtml = renderFullDocument({
    shellHtml,
    cssHref: cssInfo.href,
    title: `Página não encontrada — ${SITE_NAME}`,
    description:
      'O endereço solicitado não foi encontrado. Volte ao mapa interativo para explorar os 7 municípios do Litoral do Paraná.',
    routePath: '/404',
    robots: 'noindex, follow',
    jsonLd: null,
    showHeaderBack: true,
    preloadModules: NOT_FOUND_PRELOAD_MODULES,
    mainHtml: renderNotFoundMainHtml(municipios)
  });
  await writeRouteFile(path.join(DIST_DIR, '404.html'), notFoundHtml);

  // 4. sitemap.xml e robots.txt
  await fs.writeFile(path.join(DIST_DIR, 'sitemap.xml'), buildSitemapXml(sitemapEntries), 'utf8');
  await fs.writeFile(
    path.join(DIST_DIR, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
    'utf8'
  );

  const elapsedMs = Date.now() - startedAt;
  console.log(`Build concluído em ${elapsedMs}ms`);
  console.log(`  SITE_URL: ${SITE_URL}`);
  console.log(`  CSS: ${cssInfo.href} (${cssInfo.bytes} bytes)`);
  console.log(
    `  JS minificado (esbuild): ${jsInfo.count} módulos (${jsInfo.rawBytes} -> ${jsInfo.minifiedBytes} bytes)`
  );
  console.log(`  Rotas pré-renderizadas: ${prerenderedCount} (+ 404.html)`);
  console.log(`  SEO: dist/sitemap.xml (${sitemapEntries.length} URLs) e dist/robots.txt`);
}

runBuild().catch((error) => {
  console.error('Falha no build de produção:', error);
  process.exitCode = 1;
});
