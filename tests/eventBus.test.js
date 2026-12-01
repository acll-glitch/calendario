import test from 'node:test';
import assert from 'node:assert/strict';
import { createEventBus } from '../src/core/createEventBus.js';
test('delivers payloads, supports once, unsubscribe and clear', () => {
  const bus = createEventBus(); const seen = [];
  const off = bus.on('day', payload => seen.push(payload));
  bus.once('day', payload => seen.push('once:' + payload));
  bus.emit('day', '23'); bus.emit('day', '24'); off(); off(); bus.emit('day', '25');
  assert.deepEqual(seen, ['23', 'once:23', '24']);
  bus.on('day', value => seen.push(value)); bus.clear(); bus.emit('day', '26'); assert.equal(seen.length, 3);
});
test('old disposers cannot remove new listeners; failures are isolated', () => {
  const errors = [], bus = createEventBus({ onError: e => errors.push(e.message) });
  const off = bus.on('x', () => {}); off();
  let calls = 0; bus.on('x', () => calls++); off(); bus.emit('x'); assert.equal(calls, 1);
  bus.on('x', () => { throw Error('failure'); }); bus.emit('x'); assert.equal(calls, 2); assert.deepEqual(errors, ['failure']);
});
