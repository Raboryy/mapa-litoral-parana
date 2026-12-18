/**
 * @file Store reativo leve da SPA.
 * Notifica assinantes somente quando o valor realmente muda (Object.is)
 * e retorna sempre a função de cancelamento (unsubscribe).
 */

/**
 * Cria uma instância isolada de store reativo.
 *
 * @template {Record<string, unknown>} T
 * @param {T} initialState
 */
export function createStore(initialState) {
  /** @type {T} */
  const state = { ...initialState };

  /** @type {Map<string, Set<(next: unknown, prev: unknown, snapshot: T) => void>>} */
  const keyListeners = new Map();

  /** @type {Set<(snapshot: T, changedKeys: string[]) => void>} */
  const anyListeners = new Set();

  /**
   * Lê uma propriedade específica ou um snapshot raso do estado completo.
   *
   * @param {keyof T} [key]
   * @returns {unknown}
   */
  function getState(key) {
    if (key !== undefined) {
      return state[key];
    }
    return { ...state };
  }

  /**
   * Atualiza uma chave ou um objeto parcial de estado.
   * Só notifica se pelo menos um valor mudar segundo Object.is.
   *
   * @param {keyof T | Partial<T>} keyOrPartial
   * @param {unknown} [value]
   * @returns {boolean} True se houve alteração efetiva.
   */
  function setState(keyOrPartial, value) {
    /** @type {Array<[string, unknown, unknown]>} */
    const changes = [];

    if (typeof keyOrPartial === 'string') {
      const prev = state[keyOrPartial];
      if (!Object.is(prev, value)) {
        state[/** @type {keyof T} */ (keyOrPartial)] = /** @type {T[keyof T]} */ (value);
        changes.push([keyOrPartial, value, prev]);
      }
    } else if (keyOrPartial && typeof keyOrPartial === 'object') {
      for (const [key, nextVal] of Object.entries(keyOrPartial)) {
        const prev = state[key];
        if (!Object.is(prev, nextVal)) {
          state[/** @type {keyof T} */ (key)] = /** @type {T[keyof T]} */ (nextVal);
          changes.push([key, nextVal, prev]);
        }
      }
    }

    if (changes.length === 0) {
      return false;
    }

    const snapshot = { ...state };
    const changedKeys = changes.map(([key]) => key);

    for (const [key, nextVal, prevVal] of changes) {
      const listeners = keyListeners.get(key);
      if (!listeners || listeners.size === 0) continue;

      for (const listener of [...listeners]) {
        listener(nextVal, prevVal, snapshot);
      }
    }

    if (anyListeners.size > 0) {
      for (const listener of [...anyListeners]) {
        listener(snapshot, changedKeys);
      }
    }

    return true;
  }

  /**
   * Assina mudanças de uma chave específica ou de qualquer chave do estado.
   *
   * @param {keyof T | ((snapshot: T, changedKeys: string[]) => void)} keyOrListener
   * @param {(next: unknown, prev: unknown, snapshot: T) => void} [maybeListener]
   * @returns {() => void} Função unsubscribe idempotente.
   */
  function subscribe(keyOrListener, maybeListener) {
    if (typeof keyOrListener === 'function') {
      anyListeners.add(keyOrListener);
      return () => {
        anyListeners.delete(keyOrListener);
      };
    }

    if (typeof keyOrListener === 'string' && typeof maybeListener === 'function') {
      let listeners = keyListeners.get(keyOrListener);
      if (!listeners) {
        listeners = new Set();
        keyListeners.set(keyOrListener, listeners);
      }
      listeners.add(maybeListener);

      return () => {
        const current = keyListeners.get(keyOrListener);
        if (!current) return;
        current.delete(maybeListener);
        if (current.size === 0) {
          keyListeners.delete(keyOrListener);
        }
      };
    }

    return () => {};
  }

  return {
    getState,
    setState,
    subscribe
  };
}

/**
 * Constantes de comportamento inicial do mapa e do ciclo automático do Spotlight.
 * Centralizadas aqui para ajuste rápido após conferência no site legado.
 */
export const INITIAL_MAP_HIGHLIGHT_ID = '4';
export const SPOTLIGHT_CYCLE_INTERVAL_MS = 4500;

/** Estado inicial global da SPA do Litoral do Paraná */
export const initialAppState = {
  route: {
    name: 'home',
    path: '/',
    municipioSlug: null,
    abaSlug: null,
    isDefaultAba: false
  },
  municipios: [],
  abas: [],
  destaqueMapaId: INITIAL_MAP_HIGHLIGHT_ID,
  municipioHoverId: null,
  videoAbertoSlug: null,
  carregando: false,
  erro: null
};

export const store = createStore(initialAppState);
export const { getState, setState, subscribe } = store;
