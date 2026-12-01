import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/core/createStore.js';

const reducer = (s, a) => a.type === 'increment' ? { ...s, count: s.count + 1 } : a.type === 'name' ? { ...s, name: a.payload } : s;
test('state is immutable; selector subscriptions ignore unrelated changes and unsubscribe', () => {
  const input = { count: 0, name: 'Local', nested: { enabled: true } };
  const store = createStore(reducer, input);
  input.nested.enabled = false;
  assert.equal(store.getState().nested.enabled, true);
  assert.throws(() => { store.getState().nested.enabled = false; }, TypeError);
  const seen = [];
  const off = store.subscribe(s => s.count, (next, previous) => seen.push([next, previous]), { immediate: true });
  store.dispatch({ type: 'name', payload: 'Nuevo' });
  store.dispatch({ type: 'increment' }); off(); store.dispatch({ type: 'increment' });
  assert.deepEqual(seen, [[0, undefined], [1, 0]]);
});
test('nested dispatch is queued so all subscribers see a consistent sequence', () => {
  const store = createStore(reducer, { count: 0 }); const seen = [];
  store.subscribe(s => s.count, count => { if (count === 1) store.dispatch({ type: 'increment' }); });
  store.subscribe(s => s.count, count => seen.push(count));
  store.dispatch({ type: 'increment' });
  assert.deepEqual(seen, [1, 2]);
});
test('failing subscribers do not stop other subscribers; invalid actions fail', () => {
  const errors = []; const store = createStore(reducer, { count: 0 }, { onError: e => errors.push(e.message) }); let count;
  store.subscribe(s => s.count, () => { throw Error('subscriber failed'); });
  store.subscribe(s => s.count, value => { count = value; });
  store.dispatch({ type: 'increment' }); assert.equal(count, 1); assert.deepEqual(errors, ['subscriber failed']);
  assert.throws(() => store.dispatch({}), TypeError);
});
