import assert from 'node:assert/strict';
import { act } from '../flow.js';
import { part, line, build, trade, start, run } from './helpers.js';
const test = globalThis.test;

const MAKE = [['a_start'], ['a_make', { line: 'b', qty: 2 }], ['a_finish']];
const BUY = [['a_end_check'], ['a_order']];
const arrive = (lineId, partId, qty) => ['a_arrive', { line: lineId, part: partId, qty }];
const IN = arrive('t', 'p2', 2);
const HUB_B = ['a_hub_line', { line: 'b', qty: 2 }];
const partIn = (card, id) => card.lines.flatMap(l => l.parts).find(p => p.id === id);

test('made, then bought and in: made; then into the hub', () => {
    const c = run(start(), ...MAKE, ...BUY, IN);
    assert.equal(c.stage, 'ST_MADE');
    assert.equal(run(c, HUB_B).stage, 'ST_HUB');
});
test('made, then bought and in: all to the hub is accepted', () => {
    const r = act(run(start(), ...MAKE, ...BUY, IN), 'a_hub_all');
    assert.equal(r.status, 200);
    assert.equal(r.card.stage, 'ST_HUB');
});
test('made and in the hub, then bought and in: hub', () => {
    assert.equal(run(start(), ...MAKE, HUB_B, ...BUY, IN).stage, 'ST_HUB');
});
test('made, in the hub and billed, then bought and in: billed', () => {
    const before = run(start(), ...MAKE, HUB_B, ['a_hub_all'], ['a_bill']);
    const c = run(before, ...BUY, IN);
    assert.equal(c.stage, 'ST_BILLED');
    assert.equal(c.billNo, before.billNo);
});
test('finished with nothing counted, then bought and in: made', () => {
    assert.equal(run(start(), ['a_start'], ['a_finish'], ...BUY, IN).stage, 'ST_MADE');
});
test('made and bought, nothing or only part in: stays with the buyers', () => {
    const c = run(start(), ...MAKE, ...BUY);
    assert.equal(c.stage, 'ST_SOURCE');
    assert.equal(run(c, arrive('t', 'p2', 1)).stage, 'ST_SOURCE');
});
test('the rest of a part comes in: made', () => {
    assert.equal(run(start(), ...MAKE, ...BUY, arrive('t', 'p2', 1), arrive('t', 'p2', 1)).stage, 'ST_MADE');
});
test('a second trade line still missing: stays with the buyers', () => {
    const c = start({ lines: [build(), trade(), trade('u', 'p3')] });
    assert.equal(run(c, ...MAKE, ...BUY, IN).stage, 'ST_SOURCE');
});
test('a part for the shelf does not hold the card and can still come in', () => {
    const t = line('t', 'trade', [part('p2'), part('p4', { phase: 'P_FOR_SHELF' })]);
    const c = run(start({ lines: [build(), t] }), ...MAKE, ...BUY, IN);
    assert.equal(c.stage, 'ST_MADE');
    assert.equal(partIn(c, 'p4').phase, 'P_FOR_SHELF');
    const r = act(c, ...arrive('t', 'p4', 2));
    assert.equal(r.status, 200);
    assert.equal(r.card.stage, 'ST_MADE');
    assert.equal(partIn(r.card, 'p4').phase, 'P_SHELVED');
});
test('a trade line with only a shelf part: stays with the buyers', () => {
    const t = line('t', 'trade', [part('p2', { phase: 'P_FOR_SHELF' })]);
    assert.equal(run(start({ lines: [build(), t] }), ...MAKE, ['a_end_check'], IN).stage, 'ST_SOURCE');
});
test('a build line not made yet: bought and in, queued', () => {
    assert.equal(run(start(), ...BUY, IN).stage, 'ST_QUEUE');
});
test('only a trade line: bought and in, hub', () => {
    assert.equal(run(start({ lines: [trade()] }), ...BUY, IN).stage, 'ST_HUB');
});
