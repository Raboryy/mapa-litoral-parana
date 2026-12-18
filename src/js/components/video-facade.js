/**
 * @file Componente Video Facade (YouTube sob demanda) para páginas de municípios.
 * - Miniatura WebP (https://i.ytimg.com/vi_webp/${id}/mqdefault.webp) com 320x180 e loading="lazy"
 * - Fallback SVG local embutido em data URI (sem placehold.co e sem onerror inline)
 * - Injeta iframe youtube-nocookie.com apenas ao clicar, mantendo aria-expanded atualizado
 * - Suporta estados expandido e minimizado (padrão minimizado em telas < 640px)
 */

import { clearNode, el, svgEl } from '../utils/dom.js';
import { onEscape } from '../utils/a11y.js';

const MOBILE_BREAKPOINT_PX = 640;

/**
 * Gera um SVG local (data URI) como fallback offline caso a miniatura do YouTube falhe.
 *
 * @param {string} titulo
 * @returns {string}
 */
export function buildLocalPosterFallback(titulo = 'Litoral do Paraná') {
  const safeLabel = String(titulo)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">',
    '<rect width="320" height="180" fill="#113524"/>',
    '<circle cx="272" cy="34" r="52" fill="#194832"/>',
    '<circle cx="48" cy="156" r="64" fill="#0B2217"/>',
    '<path d="M0 140 Q80 112 160 138 T320 132 L320 180 L0 180 Z" fill="#1B5E3A"/>',
    `<text x="160" y="96" text-anchor="middle" fill="#F7F2E7" font-family="sans-serif" font-size="14" font-weight="700">${safeLabel}</text>`,
    '</svg>'
  ].join('');

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * Retorna a URL oficial da miniatura WebP do YouTube para um ID de vídeo.
 *
 * @param {string} videoId
 * @returns {string}
 */
export function getYoutubeThumbUrl(videoId) {
  return `https://i.ytimg.com/vi_webp/${encodeURIComponent(videoId)}/mqdefault.webp`;
}

/**
 * Retorna a URL do embed privacy-enhanced (youtube-nocookie.com).
 *
 * @param {string} videoId
 * @returns {string}
 */
export function getYoutubeEmbedUrl(videoId) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;
}

/**
 * Cria um ícone SVG decorativo de play ou controle.
 *
 * @param {string} pathD
 * @param {{ filled?: boolean, className?: string }} [opts={}]
 * @returns {SVGElement}
 */
function createIcon(pathD, { filled = false, className = 'w-4 h-4' } = {}) {
  return svgEl(
    'svg',
    {
      className,
      fill: filled ? 'currentColor' : 'none',
      stroke: filled ? 'none' : 'currentColor',
      viewBox: '0 0 24 24',
      'aria-hidden': 'true',
      focusable: 'false'
    },
    svgEl('path', {
      ...(filled
        ? {}
        : {
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            'stroke-width': '2.5'
          }),
      d: pathD
    })
  );
}

/**
 * Cria o widget flutuante de vídeo facade (YouTube sob demanda) para um município.
 *
 * @param {object} options
 * @param {{ id: string, titulo: string, labelMinimizado?: string, descricao?: string }} options.video
 * @param {string} [options.municipioNome='Litoral do Paraná']
 * @param {boolean} [options.startMinimized]
 * @returns {{
 *   element: HTMLElement,
 *   expand: () => void,
 *   minimize: (stopVideo?: boolean) => void,
 *   play: () => void,
 *   destroy: () => void
 * }}
 */
export function createVideoFacade({ video, municipioNome = 'Litoral do Paraná', startMinimized }) {
  const videoId = String(video.id || '').trim();
  const titulo = String(video.titulo || `Conheça ${municipioNome}`);
  const labelMinimizado = String(video.labelMinimizado || `Ver vídeo de ${municipioNome}`);
  const initialMinimized =
    typeof startMinimized === 'boolean'
      ? startMinimized
      : typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT_PX;

  let isMinimized = initialMinimized;
  let isPlaying = false;

  const mediaSlot = el('div', {
    className: 'relative w-full aspect-video bg-forest-dark overflow-hidden'
  });

  /** @type {HTMLButtonElement | null} */
  let posterButton = null;

  /**
   * Renderiza o botão-fachada com thumbnail WebP e fallback SVG local.
   */
  function renderPoster() {
    clearNode(mediaSlot);
    isPlaying = false;

    const img = el('img', {
      src: getYoutubeThumbUrl(videoId),
      alt: `Miniatura do vídeo: ${titulo}`,
      width: '320',
      height: '180',
      loading: 'lazy',
      decoding: 'async',
      className:
        'absolute inset-0 w-full h-full object-cover opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300'
    });

    img.addEventListener(
      'error',
      () => {
        img.src = buildLocalPosterFallback(titulo);
      },
      { once: true }
    );

    const overlay = el('div', {
      className:
        'absolute inset-0 bg-gradient-to-t from-forest-dark/85 via-forest-dark/25 to-transparent',
      'aria-hidden': 'true'
    });

    const playCircle = el(
      'span',
      {
        className:
          'relative z-10 w-14 h-14 rounded-full bg-coral-ui group-hover:bg-ochre text-cream group-hover:text-ink border-2 border-cream shadow-lg flex items-center justify-center transition-transform group-hover:scale-110',
        'aria-hidden': 'true'
      },
      createIcon('M8 5v14l11-7z', { filled: true, className: 'w-6 h-6 ml-0.5' })
    );

    const caption = el(
      'span',
      {
        className:
          'relative z-10 mt-2 px-2.5 py-0.5 rounded-full bg-ink/90 text-cream font-nav-clean text-[11px] font-bold'
      },
      'Clique para reproduzir'
    );

    posterButton = /** @type {HTMLButtonElement} */ (
      el(
        'button',
        {
          type: 'button',
          'aria-label': `Reproduzir vídeo: ${titulo}`,
          'aria-expanded': 'false',
          className:
            'group absolute inset-0 w-full h-full flex flex-col items-center justify-center',
          onClick: play
        },
        img,
        overlay,
        playCircle,
        caption
      )
    );

    mediaSlot.appendChild(posterButton);
  }

  /**
   * Injeta o iframe youtube-nocookie.com sob demanda quando o usuário solicita reprodução.
   */
  function play() {
    if (isPlaying || !videoId) return;
    isPlaying = true;

    if (posterButton) {
      posterButton.setAttribute('aria-expanded', 'true');
    }

    const iframe = el('iframe', {
      src: getYoutubeEmbedUrl(videoId),
      title: titulo,
      className: 'absolute inset-0 w-full h-full border-0',
      referrerpolicy: 'strict-origin-when-cross-origin',
      allow:
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
      allowfullscreen: true
    });

    clearNode(mediaSlot);
    mediaSlot.appendChild(iframe);
  }

  const minimizeBtn = el(
    'button',
    {
      type: 'button',
      title: 'Minimizar vídeo',
      'aria-label': 'Minimizar vídeo',
      className:
        'w-7 h-7 rounded-lg bg-cream/15 hover:bg-ochre hover:text-ink flex items-center justify-center transition-colors',
      onClick: () => minimize(false)
    },
    createIcon('M20 12H4', { className: 'w-3.5 h-3.5' })
  );

  const closeBtn = el(
    'button',
    {
      type: 'button',
      title: 'Fechar e pausar vídeo',
      'aria-label': 'Fechar e pausar vídeo',
      className:
        'w-7 h-7 rounded-lg bg-cream/15 hover:bg-coral-ui hover:text-cream flex items-center justify-center transition-colors',
      onClick: () => minimize(true)
    },
    createIcon('M6 18L18 6M6 6l12 12', { className: 'w-3.5 h-3.5' })
  );

  const headerBar = el(
    'div',
    {
      className:
        'flex items-center justify-between gap-2 px-3 py-2 bg-forest text-cream border-b-2 border-ink'
    },
    el(
      'div',
      { className: 'flex items-center gap-2 min-w-0' },
      el('span', {
        className: 'w-2.5 h-2.5 rounded-full bg-coral-ui border border-cream shrink-0',
        'aria-hidden': 'true'
      }),
      el('span', { className: 'font-nav-clean text-xs font-extrabold truncate' }, titulo)
    ),
    el('div', { className: 'flex items-center gap-1 shrink-0' }, minimizeBtn, closeBtn)
  );

  const footerBar = el(
    'div',
    {
      className:
        'px-3 py-2 bg-cream-dark border-t-2 border-ink flex items-center justify-between gap-2 text-[11px] font-nav-clean font-bold surface-light'
    },
    el('span', { className: 'text-forest truncate' }, 'Vídeo ilustrativo'),
    el(
      'a',
      {
        href: `https://youtu.be/${encodeURIComponent(videoId)}`,
        target: '_blank',
        rel: 'noopener noreferrer external',
        className: 'link-territorio shrink-0'
      },
      'Abrir no YouTube ↗'
    )
  );

  const expandedCard = el(
    'div',
    {
      id: 'youtube-card-expanded',
      className:
        'w-[290px] sm:w-[340px] bg-cream text-ink border-2 border-ink rounded-2xl shadow-gravura-ink overflow-hidden animate-view'
    },
    headerBar,
    mediaSlot,
    footerBar
  );

  const minimizedPill = el(
    'button',
    {
      id: 'youtube-card-minimized',
      type: 'button',
      'aria-expanded': isMinimized ? 'false' : 'true',
      'aria-controls': 'youtube-card-expanded',
      className:
        'inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-forest hover:bg-ochre text-cream hover:text-ink border-2 border-cream shadow-gravura font-nav-clean text-xs font-extrabold transition-colors',
      onClick: expand
    },
    el(
      'span',
      {
        className:
          'w-6 h-6 rounded-full bg-coral-ui text-cream border border-cream flex items-center justify-center shrink-0',
        'aria-hidden': 'true'
      },
      createIcon('M8 5v14l11-7z', { filled: true, className: 'w-3 h-3 ml-0.5' })
    ),
    el('span', {}, labelMinimizado)
  );

  function syncVisibility() {
    expandedCard.hidden = isMinimized;
    expandedCard.classList.toggle('hidden', isMinimized);

    minimizedPill.hidden = !isMinimized;
    minimizedPill.classList.toggle('hidden', !isMinimized);
    minimizedPill.classList.toggle('inline-flex', isMinimized);
    minimizedPill.setAttribute('aria-expanded', isMinimized ? 'false' : 'true');
  }

  function expand() {
    isMinimized = false;
    syncVisibility();
    if (!isPlaying) {
      posterButton?.focus();
    } else {
      closeBtn.focus();
    }
  }

  /**
   * Recolhe o card para a pílula minimizada (opcionalmente removendo o iframe para pausar).
   *
   * @param {boolean} [stopVideo=false]
   */
  function minimize(stopVideo = false) {
    if (stopVideo && isPlaying) {
      renderPoster();
    }
    isMinimized = true;
    syncVisibility();
    minimizedPill.focus();
  }

  const aside = el(
    'aside',
    {
      id: 'youtube-floating-widget',
      'aria-label': `Vídeo ilustrativo de ${municipioNome}`,
      className: 'fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 max-w-[calc(100vw-2rem)]'
    },
    expandedCard,
    minimizedPill
  );

  renderPoster();
  syncVisibility();

  const removeEscape = onEscape(() => {
    if (!isMinimized && aside.contains(document.activeElement)) {
      minimize(false);
    }
  });

  return {
    element: aside,
    expand,
    minimize,
    play,
    destroy() {
      removeEscape();
      clearNode(mediaSlot);
      aside.remove();
    }
  };
}
