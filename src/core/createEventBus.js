/** Transient UI events only. Durable state belongs in the Store. */
export function createEventBus({ onError = console.error } = {}) {
  const events = new Map();
  function on(name, handler) {
    if (!events.has(name)) events.set(name, new Set());
    const listeners = events.get(name);
    listeners.add(handler);
    let active = true;
    return () => { if (!active) return; active = false; listeners.delete(handler); if (!listeners.size && events.get(name) === listeners) events.delete(name); };
  }
  function once(name, handler) {
    const off = on(name, payload => { off(); handler(payload); });
    return off;
  }
  function emit(name, payload) {
    for (const handler of [...(events.get(name) || [])]) {
      try { handler(payload); } catch (error) { onError(error); }
    }
  }
  return Object.freeze({ on, once, emit, clear: () => events.clear() });
}
