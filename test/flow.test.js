import assert from 'node:assert/strict';
import { act } from '../flow.js';
import { start, trade, run } from './helpers.js';
const test = globalThis.test;
const IN = ['a_arrive', { line: 't', part: 'p2', qty: 2 }];

test('the usual order: check ended first, parts in, then made', () => {
    const c = run(start(), ['a_end_check']);
    assert.equal(c.stage, 'ST_QUEUE');
    const d = run(c, ['a_order'], IN, ['a_start'], ['a_make', { line: 'b', qty: 2 }], ['a_finish']);
    assert.equal(d.stage, 'ST_MADE');
    assert.equal(run(d, ['a_hub_line', { line: 'b', qty: 2 }]).stage, 'ST_HUB');
});
test('only a trade line: parts in, card in the hub', () => {
    assert.equal(run(start({ stage: 'ST_SOURCE', lines: [trade()] }), ['a_end_check'], ['a_order'], IN).stage, 'ST_HUB');
});
test('a refused action leaves the card as it was', () => {
    const c = start(), r = act(c, 'a_finish');
    assert.equal(r.status, 400);
    assert.deepEqual(r.card, start());
});
