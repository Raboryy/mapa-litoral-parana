/**
 * @file Componente do Mapa Vetorial Interativo (SVG) dos 7 municípios do Litoral do Paraná
 * e função separada renderMiniMapa() puramente decorativa para páginas internas.
 */

import { el, svgEl } from '../utils/dom.js';
import { onEscape } from '../utils/a11y.js';

const TOOLTIP_ID = 'map-tooltip';

/**
 * Constrói a Rosa dos Ventos decorativa dentro do mapa principal.
 *
 * @param {{ x: number, y: number }} pos
 * @returns {SVGElement}
 */
function createCompassRose(pos) {
  return svgEl(
    'g',
    {
      transform: `translate(${pos.x}, ${pos.y})`,
      opacity: '0.42',
      fill: '#113524',
      'aria-hidden': 'true'
    },
    svgEl('circle', {
      cx: '0',
      cy: '0',
      r: '24',
      fill: 'none',
      stroke: '#113524',
      'stroke-width': '1.5',
      'stroke-dasharray': '3 3'
    }),
    svgEl('polygon', { points: '0,-20 5,-4 0,-8 -5,-4' }),
    svgEl('polygon', { points: '0,20 4,4 0,8 -4,4', opacity: '0.45' }),
    svgEl('polygon', { points: '20,0 4,4 8,0 4,-4', opacity: '0.45' }),
    svgEl('polygon', { points: '-20,0 -4,4 -8,0 -4,-4', opacity: '0.45' }),
    svgEl(
      'text',
      {
        x: '0',
        y: '-27',
        'font-family': "'Syne', sans-serif",
        'font-size': '10',
        'font-weight': '800',
        'text-anchor': 'middle'
      },
      'N'
    )
  );
}

/**
 * Constrói o elemento de tooltip acessível compartilhado pelo mapa (mouse + foco de teclado).
 *
 * @returns {{
 *   element: HTMLElement,
 *   dot: HTMLElement,
 *   text: HTMLElement
 * }}
 */
function ensureTooltip() {
  const existing = document.getElementById(TOOLTIP_ID);
  if (existing instanceof HTMLElement) {
    const dot = existing.querySelector('[data-tooltip-dot]');
    const text = existing.querySelector('[data-tooltip-text]');
    if (dot instanceof HTMLElement && text instanceof HTMLElement) {
      return { element: existing, dot, text };
    }
    existing.remove();
  }

  const dot = el('span', {
    className:
      'municipio-surface w-3.5 h-3.5 rounded-full inline-block border-2 border-ink shrink-0',
    dataset: { tooltipDot: 'true', temaCor: '#1B5E3A' },
    'aria-hidden': 'true'
  });

  const text = el('span', {
    className: 'font-nav-clean font-extrabold',
    dataset: { tooltipText: 'true' }
  });

  const badge = el(
    'span',
    {
      className: 'bg-terracotta text-ink px-2 py-0.5 rounded-lg text-[11px] font-extrabold'
    },
    'Explorar →'
  );

  const element = el(
    'div',
    {
      id: TOOLTIP_ID,
      role: 'tooltip',
      'aria-hidden': 'true',
      className:
        'map-tooltip bg-cream text-ink px-3.5 py-2 rounded-xl border-2 border-ink shadow-gravura-ink flex items-center gap-2.5 text-sm font-bold whitespace-nowrap'
    },
    dot,
    text,
    badge
  );

  document.body.appendChild(element);
  return { element, dot, text };
}

/**
 * Constrói o <svg> interativo completo a partir de geometria-mapa.json + municipios-index.json.
 *
 * @param {object} geometria
 * @param {Array<Record<string, unknown>>} municipios
 * @returns {SVGElement}
 */
export function buildMapaSvgElement(geometria, municipios) {
  const municipiosBySlug = new Map(municipios.map((m) => [m.slug, m]));

  const pattern = svgEl(
    'pattern',
    {
      id: 'ondas-oceano',
      width: '60',
      height: '28',
      patternUnits: 'userSpaceOnUse'
    },
    svgEl('path', {
      d: 'M 0 14 Q 15 8 30 14 T 60 14',
      fill: 'none',
      stroke: '#1D3494',
      'stroke-opacity': '0.08',
      'stroke-width': '1.6'
    })
  );

  const defs = svgEl('defs', {}, pattern);

  const oceanBg = svgEl('rect', {
    x: '0',
    y: '0',
    width: String(geometria.width || 700),
    height: String(geometria.height || 750),
    fill: 'url(#ondas-oceano)',
    rx: '18',
    'aria-hidden': 'true'
  });

  const labels = (geometria.rotulosCartograficos || []).map((rotulo) => {
    /** @type {Record<string, unknown>} */
    const attrs = {
      x: String(rotulo.x),
      y: String(rotulo.y),
      'font-family': "'Plus Jakarta Sans', sans-serif",
      'font-size': String(rotulo.tamanho),
      'font-weight': '800',
      fill: rotulo.cor,
      'fill-opacity': String(rotulo.opacidade),
      'text-anchor': 'middle',
      'letter-spacing': String(rotulo.espacamento),
      'aria-hidden': 'true'
    };

    if (typeof rotulo.rotacao === 'number') {
      attrs.transform = `rotate(${rotulo.rotacao} ${rotulo.x} ${rotulo.y})`;
    }

    return svgEl('text', attrs, rotulo.texto);
  });

  const groups = (geometria.territorios || []).map((territorio) => {
    const municipio = municipiosBySlug.get(territorio.slug);
    const id = String(municipio?.id || territorio.id);
    const nome = String(municipio?.nome || territorio.slug);
    const corMapa = String(municipio?.corMapa || '#1B5E3A');
    const focoEscuro = Boolean(municipio?.focoEscuro);
    const marcador = territorio.marcador || { cx: 0, cy: 0, r: 15 };

    const paths = (territorio.paths || []).map((d) =>
      svgEl('path', {
        className: 'municipio-path',
        fill: corMapa,
        d
      })
    );

    const pulse = svgEl('circle', {
      className: 'marcador-pulso',
      cx: String(marcador.cx),
      cy: String(marcador.cy),
      r: String(marcador.r || 15),
      'aria-hidden': 'true'
    });

    const circle = svgEl('circle', {
      className: 'marcador-circulo',
      cx: String(marcador.cx),
      cy: String(marcador.cy),
      r: String(marcador.r || 15),
      'aria-hidden': 'true'
    });

    const markerText = svgEl(
      'text',
      {
        className: 'marcador-texto',
        x: String(marcador.cx),
        y: String(marcador.cy),
        'aria-hidden': 'true'
      },
      id
    );

    /** @type {Record<string, unknown>} */
    const groupAttrs = {
      className: 'municipio-group',
      tabindex: '0',
      role: 'link',
      'aria-label': `${id} — ${nome}. Explorar município`,
      'data-id': id,
      'data-slug': territorio.slug,
      'data-nome': `${id} — ${nome}`,
      'data-cor': corMapa
    };

    if (focoEscuro) {
      groupAttrs['data-foco-escuro'] = 'true';
    }

    return svgEl('g', groupAttrs, ...paths, pulse, circle, markerText);
  });

  const compass = geometria.rosaDosVentos ? createCompassRose(geometria.rosaDosVentos) : null;

  return svgEl(
    'svg',
    {
      id: 'mapa-litoral-svg',
      viewBox: geometria.viewBox || '0 0 700 750',
      role: 'group',
      'aria-label': 'Mapa interativo dos 7 municípios do Litoral do Paraná',
      className: 'w-full h-auto block overflow-visible'
    },
    defs,
    oceanBg,
    ...labels,
    compass,
    ...groups
  );
}

/**
 * Monta ou hidrata o mapa vetorial interativo com tooltip acessível (mouse + teclado + Escape)
 * e ativação via clique, Enter ou Espaço.
 *
 * @param {object} options
 * @param {object} options.geometria
 * @param {Array<Record<string, unknown>>} options.municipios
 * @param {string} [options.activeId]
 * @param {(municipioId: string) => void} [options.onHighlight]
 * @param {(municipioSlug: string) => void} [options.onSelect]
 * @param {() => void} [options.onPauseCycle]
 * @param {() => void} [options.onResumeCycle]
 * @param {() => void} [options.onStopCycle]
 * @param {SVGElement | null} [options.existingSvg=null]
 * @returns {{
 *   element: SVGElement,
 *   setActive: (municipioId: string) => void,
 *   hideTooltip: () => void,
 *   destroy: () => void
 * }}
 */
export function createMapaSvg({
  geometria,
  municipios,
  activeId = '',
  onHighlight,
  onSelect,
  onPauseCycle,
  onResumeCycle,
  onStopCycle,
  existingSvg = null
}) {
  const svg = existingSvg || buildMapaSvgElement(geometria, municipios);
  const tooltip = ensureTooltip();
  const groups = Array.from(svg.querySelectorAll('.municipio-group'));
  const cleanups = [];

  /** @type {Element | null} */
  let describedGroup = null;
  let currentActiveId = String(activeId || '');
  let lastPointerType = 'mouse';

  function hideTooltip() {
    tooltip.element.classList.remove('is-visible', 'is-keyboard-focus');
    tooltip.element.setAttribute('aria-hidden', 'true');
    if (describedGroup) {
      describedGroup.removeAttribute('aria-describedby');
      describedGroup = null;
    }
  }

  /**
   * Posiciona e exibe o tooltip para um município.
   *
   * @param {Element} group
   * @param {number} x
   * @param {number} y
   * @param {boolean} viaKeyboard
   */
  function showTooltip(group, x, y, viaKeyboard) {
    const nome = group.getAttribute('data-nome') || '';
    const cor = group.getAttribute('data-cor') || '#1B5E3A';

    tooltip.dot.dataset.temaCor = cor;
    tooltip.text.textContent = nome;
    tooltip.element.style.left = `${Math.round(x)}px`;
    tooltip.element.style.top = `${Math.round(y)}px`;
    tooltip.element.setAttribute('aria-hidden', 'false');
    tooltip.element.classList.add('is-visible');
    tooltip.element.classList.toggle('is-keyboard-focus', viaKeyboard);

    if (describedGroup && describedGroup !== group) {
      describedGroup.removeAttribute('aria-describedby');
    }
    group.setAttribute('aria-describedby', TOOLTIP_ID);
    describedGroup = group;
  }

  /**
   * Atualiza o destaque visual do território ativo no mapa.
   *
   * @param {string} municipioId
   */
  function setActive(municipioId) {
    currentActiveId = String(municipioId || '');
    for (const group of groups) {
      const isMatch = group.getAttribute('data-id') === currentActiveId;
      group.classList.toggle('is-active', isMatch);
    }
  }

  for (const group of groups) {
    const id = group.getAttribute('data-id') || '';
    const slug = group.getAttribute('data-slug') || '';

    const handlePointerDown = (event) => {
      if (event.pointerType) {
        lastPointerType = event.pointerType;
      }
    };

    const handleMouseEnter = (event) => {
      if (lastPointerType === 'touch') return;
      svg.classList.add('mapa-em-foco');
      onPauseCycle?.();
      onHighlight?.(id);
      showTooltip(group, event.clientX, event.clientY, false);
    };

    const handleMouseMove = (event) => {
      if (lastPointerType === 'touch') return;
      if (!tooltip.element.classList.contains('is-visible')) return;
      tooltip.element.style.left = `${Math.round(event.clientX)}px`;
      tooltip.element.style.top = `${Math.round(event.clientY)}px`;
    };

    const handleMouseLeave = () => {
      svg.classList.remove('mapa-em-foco');
      hideTooltip();
      onResumeCycle?.();
    };

    const handleFocus = () => {
      if (lastPointerType === 'touch') return;
      svg.classList.add('mapa-em-foco');
      onPauseCycle?.();
      onHighlight?.(id);

      const rect = group.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const centerX = rect.left + rect.width / 2;
        const topY = Math.max(48, rect.top + rect.height * 0.25);
        showTooltip(group, centerX, topY, true);
      }
    };

    const handleBlur = () => {
      svg.classList.remove('mapa-em-foco');
      hideTooltip();
      onResumeCycle?.();
    };

    const handleClick = (event) => {
      const pointerType =
        'pointerType' in event && event.pointerType ? event.pointerType : lastPointerType;

      if (pointerType === 'touch') {
        onStopCycle?.();
        hideTooltip();
        if (currentActiveId !== id) {
          setActive(id);
          onHighlight?.(id);
          return;
        }
        onSelect?.(slug);
        return;
      }

      hideTooltip();
      onSelect?.(slug);
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        lastPointerType = 'mouse';
        hideTooltip();
        onSelect?.(slug);
      }
    };

    group.addEventListener('pointerdown', handlePointerDown);
    group.addEventListener('mouseenter', handleMouseEnter);
    group.addEventListener('mousemove', handleMouseMove);
    group.addEventListener('mouseleave', handleMouseLeave);
    group.addEventListener('focus', handleFocus);
    group.addEventListener('blur', handleBlur);
    group.addEventListener('click', handleClick);
    group.addEventListener('keydown', handleKeyDown);

    cleanups.push(() => {
      group.removeEventListener('pointerdown', handlePointerDown);
      group.removeEventListener('mouseenter', handleMouseEnter);
      group.removeEventListener('mousemove', handleMouseMove);
      group.removeEventListener('mouseleave', handleMouseLeave);
      group.removeEventListener('focus', handleFocus);
      group.removeEventListener('blur', handleBlur);
      group.removeEventListener('click', handleClick);
      group.removeEventListener('keydown', handleKeyDown);
    });
  }

  const handleKeyboardSwitch = (event) => {
    if (event.key === 'Tab') {
      lastPointerType = 'mouse';
    }
  };
  document.addEventListener('keydown', handleKeyboardSwitch);
  cleanups.push(() => {
    document.removeEventListener('keydown', handleKeyboardSwitch);
  });

  const removeEscape = onEscape(() => {
    hideTooltip();
  });
  cleanups.push(removeEscape);

  if (activeId) {
    setActive(activeId);
  }

  return {
    element: svg,
    setActive,
    hideTooltip,
    destroy() {
      hideTooltip();
      svg.classList.remove('mapa-em-foco');
      for (const cleanup of cleanups) {
        cleanup();
      }
    }
  };
}

/**
 * Renderiza um mini-mapa puramente decorativo para indicar a localização do município ativo.
 * Sem tabindex, sem role interativo e oculto de tecnologias assistivas (aria-hidden="true").
 *
 * @param {object} geometria
 * @param {Array<Record<string, unknown>>} municipios
 * @param {string} activeSlug
 * @returns {SVGElement}
 */
export function renderMiniMapa(geometria, municipios, activeSlug) {
  const municipiosBySlug = new Map(municipios.map((m) => [m.slug, m]));

  const shapes = (geometria.territorios || []).map((territorio) => {
    const isActive = territorio.slug === activeSlug;
    const municipio = municipiosBySlug.get(territorio.slug);
    const fill = isActive ? String(municipio?.corMapa || '#1B5E3A') : '#EAE1CE';

    const pathNodes = (territorio.paths || []).map((d) =>
      svgEl('path', {
        d,
        fill,
        stroke: '#11241B',
        'stroke-width': isActive ? '5' : '2.6',
        'stroke-linejoin': 'round',
        opacity: isActive ? '1' : '0.68'
      })
    );

    if (isActive && territorio.marcador) {
      pathNodes.push(
        svgEl('circle', {
          cx: String(territorio.marcador.cx),
          cy: String(territorio.marcador.cy),
          r: '16',
          fill: '#F7F2E7',
          stroke: '#11241B',
          'stroke-width': '5'
        })
      );
    }

    return svgEl('g', {}, ...pathNodes);
  });

  return svgEl(
    'svg',
    {
      viewBox: geometria.viewBox || '0 0 700 750',
      className: 'w-full h-auto block',
      'aria-hidden': 'true',
      focusable: 'false'
    },
    ...shapes
  );
}
