/**
 * @file Helpers puros e seguros para construção de DOM HTML/SVG sem innerHTML.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Anexa filhos (nós, strings, números ou arrays) a um elemento pai de forma segura.
 *
 * @param {Element | DocumentFragment} parent
 * @param {unknown} child
 */
function appendChildSafe(parent, child) {
  if (child === null || child === undefined || child === false) return;

  if (Array.isArray(child)) {
    for (const item of child) {
      appendChildSafe(parent, item);
    }
    return;
  }

  if (child instanceof Node) {
    parent.appendChild(child);
    return;
  }

  parent.appendChild(document.createTextNode(String(child)));
}

/**
 * Aplica atributos e propriedades em um elemento HTML ou SVG.
 *
 * @param {Element} element
 * @param {Record<string, unknown>} attrs
 * @param {boolean} isSvg
 */
function applyAttributes(element, attrs, isSvg) {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;

    if (key === 'className' || key === 'class') {
      if (isSvg) {
        element.setAttribute('class', String(value));
      } else {
        element.className = String(value);
      }
    } else if (key === 'style' && typeof value === 'object') {
      for (const [prop, val] of Object.entries(value)) {
        if (val !== null && val !== undefined) {
          element.style[prop] = String(val);
        }
      }
    } else if (key === 'dataset' && typeof value === 'object') {
      for (const [dataKey, dataVal] of Object.entries(value)) {
        if (dataVal !== null && dataVal !== undefined) {
          element.dataset[dataKey] = String(dataVal);
        }
      }
    } else if (key.startsWith('on') && typeof value === 'function') {
      const eventName = key.slice(2).toLowerCase();
      element.addEventListener(eventName, value);
    } else if (value === true) {
      element.setAttribute(key, '');
    } else {
      element.setAttribute(key, String(value));
    }
  }
}

/**
 * Cria um elemento HTML de forma segura (sem innerHTML).
 *
 * @param {string} tag
 * @param {Record<string, unknown>} [attrs={}]
 * @param {...unknown} children
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, ...children) {
  const element = document.createElement(tag);
  if (attrs && typeof attrs === 'object') {
    applyAttributes(element, attrs, false);
  }
  appendChildSafe(element, children);
  return element;
}

/**
 * Cria um elemento SVG no namespace correto (sem innerHTML).
 *
 * @param {string} tag
 * @param {Record<string, unknown>} [attrs={}]
 * @param {...unknown} children
 * @returns {SVGElement}
 */
export function svgEl(tag, attrs = {}, ...children) {
  const element = document.createElementNS(SVG_NS, tag);
  if (attrs && typeof attrs === 'object') {
    applyAttributes(element, attrs, true);
  }
  appendChildSafe(element, children);
  return element;
}

/**
 * Remove todos os nós filhos de um container de maneira limpa.
 *
 * @param {Element} container
 */
export function clearNode(container) {
  container.replaceChildren();
}

/**
 * Converte um telefone brasileiro em link tel:+55... seguro.
 *
 * @param {string} telefone
 * @returns {string | null}
 */
export function formatTelHref(telefone) {
  if (!telefone) return null;
  const primeiro = String(telefone).split('/')[0];
  const digitos = primeiro.replace(/\D/g, '');
  return digitos ? `tel:+55${digitos}` : null;
}

/**
 * Renderiza um cartão de erro amigável com ação "Tentar de novo" na identidade do projeto.
 *
 * @param {object} options
 * @param {string} [options.titulo]
 * @param {string} [options.mensagem]
 * @param {() => void} [options.onRetry]
 * @returns {HTMLElement}
 */
export function createErrorState({
  titulo = 'Não foi possível carregar os dados',
  mensagem = 'Verifique sua conexão e tente novamente em instantes.',
  onRetry
} = {}) {
  const children = [
    el('span', { className: 'tag-gravura tag-coral-ui mb-3' }, 'Aviso de carregamento'),
    el('h2', { className: 'font-editorial text-2xl font-extrabold text-ink mb-2' }, titulo),
    el('p', { className: 'text-sm sm:text-base text-ink/85 leading-relaxed mb-5' }, mensagem)
  ];

  if (typeof onRetry === 'function') {
    children.push(
      el(
        'button',
        {
          type: 'button',
          className: 'btn-gravura btn-gravura-primary text-sm',
          onClick: onRetry
        },
        'Tentar de novo'
      )
    );
  }

  return el(
    'section',
    {
      role: 'alert',
      className: 'max-w-xl mx-auto my-8 card-gravura-cream p-6 sm:p-8 text-center surface-light'
    },
    ...children
  );
}
