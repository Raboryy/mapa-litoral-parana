/**
 * @file Barra de abas temáticas do município seguindo o padrão WAI-ARIA Tabs:
 * role="tablist", role="tab", aria-selected, aria-controls, role="tabpanel",
 * roving tabindex e navegação por teclado (ArrowLeft, ArrowRight, Home, End).
 */

import { el, svgEl } from '../utils/dom.js';

const ACTIVE_TAB_CLASSES = 'bg-forest text-cream border-2 border-ink shadow-gravura-ink';
const INACTIVE_TAB_CLASSES = 'bg-cream text-ink border-2 border-ink hover:bg-ochre hover:text-ink';
const BASE_TAB_CLASSES =
  'inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl font-nav-clean font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors';

/**
 * Gera os IDs pareados de aba e painel conforme WAI-ARIA.
 *
 * @param {string} abaSlug
 * @returns {{ tabId: string, panelId: string }}
 */
export function getTabIds(abaSlug) {
  return {
    tabId: `tab-${abaSlug}`,
    panelId: `panel-${abaSlug}`
  };
}

/**
 * Retorna os atributos ARIA obrigatórios para o container role="tabpanel" da aba ativa.
 *
 * @param {string} abaSlug
 * @returns {Record<string, string>}
 */
export function getTabPanelAttributes(abaSlug) {
  const { tabId, panelId } = getTabIds(abaSlug);
  return {
    id: panelId,
    role: 'tabpanel',
    'aria-labelledby': tabId,
    tabindex: '0'
  };
}

/**
 * Constrói o ícone SVG decorativo da aba.
 *
 * @param {string} pathD
 * @returns {SVGElement}
 */
function createTabIcon(pathD) {
  return svgEl(
    'svg',
    {
      className: 'w-4 h-4 shrink-0',
      fill: 'none',
      stroke: 'currentColor',
      viewBox: '0 0 24 24',
      'aria-hidden': 'true',
      focusable: 'false'
    },
    svgEl('path', {
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-width': '2.2',
      d: pathD
    })
  );
}

/**
 * Constrói a barra de abas <div role="tablist"> sem innerHTML.
 *
 * @param {object} options
 * @param {Array<{ slug: string, label: string, icone?: string }>} options.abas
 * @param {string} options.municipioSlug
 * @param {string} options.municipioNome
 * @param {string} options.activeSlug
 * @returns {HTMLElement}
 */
export function buildTabsElement({ abas, municipioSlug, municipioNome, activeSlug }) {
  const tabNodes = abas.map((aba) => {
    const isActive = aba.slug === activeSlug;
    const { tabId, panelId } = getTabIds(aba.slug);

    return el(
      'a',
      {
        id: tabId,
        href: `/${municipioSlug}/${aba.slug}`,
        role: 'tab',
        'aria-selected': isActive ? 'true' : 'false',
        'aria-controls': panelId,
        tabindex: isActive ? '0' : '-1',
        dataset: {
          abaSlug: aba.slug,
          routerIgnore: 'true'
        },
        className: `${BASE_TAB_CLASSES} ${isActive ? ACTIVE_TAB_CLASSES : INACTIVE_TAB_CLASSES}`
      },
      aba.icone ? createTabIcon(aba.icone) : null,
      el('span', {}, aba.label)
    );
  });

  return el(
    'div',
    {
      id: 'tabs-navigation',
      role: 'tablist',
      'aria-label': `Seções de ${municipioNome}`,
      className: 'flex items-center gap-2 overflow-x-auto no-scrollbar py-3 surface-light'
    },
    ...tabNodes
  );
}

/**
 * Monta ou hidrata o componente WAI-ARIA Tabs do município.
 * Mantém o foco na aba selecionada ao trocar de aba via teclado ou clique.
 *
 * @param {object} options
 * @param {Array<{ slug: string, label: string, icone?: string }>} options.abas
 * @param {string} options.municipioSlug
 * @param {string} options.municipioNome
 * @param {string} options.activeSlug
 * @param {(abaSlug: string, meta: { viaKeyboard: boolean }) => void} options.onSelectTab
 * @param {HTMLElement | null} [options.existingElement=null]
 * @returns {{
 *   element: HTMLElement,
 *   setActiveTab: (abaSlug: string, opts?: { focus?: boolean }) => void,
 *   destroy: () => void
 * }}
 */
export function createTabsMunicipio({
  abas,
  municipioSlug,
  municipioNome,
  activeSlug,
  onSelectTab,
  existingElement = null
}) {
  const tablist =
    existingElement ||
    buildTabsElement({
      abas,
      municipioSlug,
      municipioNome,
      activeSlug
    });

  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  let currentSlug = activeSlug;

  /**
   * Atualiza aria-selected, roving tabindex e estilos de todas as abas.
   *
   * @param {string} targetSlug
   * @param {{ focus?: boolean }} [opts={}]
   */
  function setActiveTab(targetSlug, { focus = false } = {}) {
    currentSlug = targetSlug;

    for (const tab of tabs) {
      if (!(tab instanceof HTMLElement)) continue;
      const slug = tab.dataset.abaSlug || '';
      const isSelected = slug === targetSlug;

      tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      tab.setAttribute('tabindex', isSelected ? '0' : '-1');
      tab.className = `${BASE_TAB_CLASSES} ${
        isSelected ? ACTIVE_TAB_CLASSES : INACTIVE_TAB_CLASSES
      }`;

      if (isSelected && focus) {
        tab.focus();
        tab.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      }
    }
  }

  /**
   * Seleciona uma aba e dispara o callback para atualizar rota (pushState) e painel.
   *
   * @param {string} targetSlug
   * @param {{ viaKeyboard: boolean }} meta
   */
  function selectTab(targetSlug, { viaKeyboard }) {
    if (!targetSlug || targetSlug === currentSlug) {
      if (viaKeyboard) {
        setActiveTab(targetSlug, { focus: true });
      }
      return;
    }

    setActiveTab(targetSlug, { focus: viaKeyboard });
    onSelectTab?.(targetSlug, { viaKeyboard });
  }

  /**
   * @param {MouseEvent} event
   */
  function handleClick(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    if (!(event.target instanceof Element)) return;
    const tab = event.target.closest('[role="tab"]');
    if (!(tab instanceof HTMLElement) || !tablist.contains(tab)) return;

    event.preventDefault();
    const slug = tab.dataset.abaSlug || '';
    selectTab(slug, { viaKeyboard: false });
    tab.focus();
  }

  /**
   * Navegação completa WAI-ARIA Tabs: ArrowLeft, ArrowRight, Home, End, Enter e Space.
   *
   * @param {KeyboardEvent} event
   */
  function handleKeyDown(event) {
    if (!(event.target instanceof Element)) return;
    const currentTab = event.target.closest('[role="tab"]');
    if (!(currentTab instanceof HTMLElement)) return;

    const currentIndex = tabs.indexOf(currentTab);
    if (currentIndex === -1 || tabs.length === 0) return;

    let nextIndex = -1;

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % tabs.length;
        break;
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = tabs.length - 1;
        break;
      case ' ':
      case 'Enter': {
        event.preventDefault();
        const slug = currentTab.dataset.abaSlug || '';
        selectTab(slug, { viaKeyboard: true });
        return;
      }
      default:
        return;
    }

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    if (nextTab instanceof HTMLElement) {
      const nextSlug = nextTab.dataset.abaSlug || '';
      selectTab(nextSlug, { viaKeyboard: true });
    }
  }

  tablist.addEventListener('click', handleClick);
  tablist.addEventListener('keydown', handleKeyDown);

  setActiveTab(activeSlug, { focus: false });

  return {
    element: tablist,
    setActiveTab,
    destroy() {
      tablist.removeEventListener('click', handleClick);
      tablist.removeEventListener('keydown', handleKeyDown);
    }
  };
}
