/**
 * @file Helpers de acessibilidade (WCAG 2.2): foco, anúncios aria-live,
 * preferência de movimento reduzido, rolagem acessível e atalho Escape.
 */

let announceFrameId = null;

/**
 * Informa se o usuário prefere animações e transições reduzidas.
 *
 * @returns {boolean}
 */
export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Anuncia uma mensagem na região aria-live dedicada a mudanças de rota.
 * Limpa antes de reescrever no próximo frame para garantir leitura mesmo em mensagens repetidas.
 *
 * @param {string} message
 * @param {string} [announcerId='route-announcer']
 */
export function announce(message, announcerId = 'route-announcer') {
  if (typeof document === 'undefined' || !message) return;

  const region = document.getElementById(announcerId);
  if (!region) return;

  if (announceFrameId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(announceFrameId);
    announceFrameId = null;
  }

  region.textContent = '';

  const text = String(message).trim();
  if (!text) return;

  if (typeof requestAnimationFrame === 'function') {
    announceFrameId = requestAnimationFrame(() => {
      announceFrameId = null;
      region.textContent = text;
    });
  } else {
    region.textContent = text;
  }
}

/**
 * Move o foco programaticamente para o elemento alvo (ex.: #cidade-titulo ou #conteudo-principal)
 * sem forçar rolagem.
 *
 * @param {string} [selector='#conteudo-principal']
 * @returns {boolean}
 */
export function moveFocusToElement(selector = '#conteudo-principal') {
  if (typeof document === 'undefined') return false;

  const target = document.querySelector(selector);
  if (!(target instanceof HTMLElement)) return false;

  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1');
  }

  target.focus({ preventScroll: true });
  return true;
}

/**
 * Alias semântico para mover o foco ao container principal da página.
 *
 * @param {string} [selector='#conteudo-principal']
 * @returns {boolean}
 */
export function moveFocusToMain(selector = '#conteudo-principal') {
  return moveFocusToElement(selector);
}

/**
 * Rola suavemente até o topo da página (ou instantaneamente com prefers-reduced-motion).
 */
export function scrollToTop() {
  if (typeof window === 'undefined') return;

  window.scrollTo({
    top: 0,
    left: 0,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth'
  });
}

/**
 * Restaura uma posição vertical de rolagem salva (ex.: histórico Voltar/Avançar).
 *
 * @param {number} [top=0]
 */
export function restoreScroll(top = 0) {
  if (typeof window === 'undefined') return;

  const targetTop = Number.isFinite(top) && top > 0 ? top : 0;
  window.scrollTo({
    top: targetTop,
    left: 0,
    behavior: 'auto'
  });
}

/**
 * Registra um listener para a tecla Escape e retorna a função de remoção.
 *
 * @param {(event: KeyboardEvent) => void} handler
 * @returns {() => void}
 */
export function onEscape(handler) {
  if (typeof document === 'undefined' || typeof handler !== 'function') {
    return () => {};
  }

  /** @param {KeyboardEvent} event */
  const listener = (event) => {
    if (event.key === 'Escape') {
      handler(event);
    }
  };

  document.addEventListener('keydown', listener);
  return () => {
    document.removeEventListener('keydown', listener);
  };
}
