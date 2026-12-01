function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

/** Redux-style store with selector subscriptions. No framework dependencies. */
export function createStore(reducer, initialState, { onError = console.error } = {}) {
  let state = freeze(structuredClone(initialState));
  const subscriptions = new Set();
  const pending = [];
  let processing = false;

  function dispatch(action) {
    if (!action || typeof action.type !== 'string') throw new TypeError('La acción debe tener un tipo.');
    pending.push(action);
    if (processing) return;
    processing = true;
    try {
      while (pending.length) {
        const next = reducer(state, pending.shift());
        if (next === undefined) throw new TypeError('El reducer debe devolver un estado.');
        if (next === state) continue;
        state = freeze(next);
        for (const sub of [...subscriptions]) {
          if (!subscriptions.has(sub)) continue;
          try {
            const selected = sub.selector(state);
            if (!sub.equals(selected, sub.value)) {
              const previous = sub.value;
              sub.value = selected;
              sub.listener(selected, previous);
            }
          } catch (error) { onError(error); }
        }
      }
    } finally { processing = false; }
  }

  function subscribe(selector, listener, { equals = Object.is, immediate = false } = {}) {
    const sub = { selector, listener, equals, value: selector(state) };
    subscriptions.add(sub);
    if (immediate) listener(sub.value, undefined);
    return () => subscriptions.delete(sub);
  }

  return Object.freeze({ getState: () => state, dispatch, subscribe });
}
