import { act } from '../flow.js';
export const part = (id, o = {}) => ({ id, origin: 'P_BUY', phase: 'P_NEW', qty: 2, ...o });
export const line = (id, type, parts, o = {}) => ({ id, type, qty: 2, parts, ...o });
export const build = (o = {}) => line('b', 'build', [part('p1', { origin: 'P_STOCK', phase: 'P_KEPT' })], o);
export const trade = (id = 't', p = 'p2') => line(id, 'trade', [part(p)]);
export const start = (o = {}) => ({ id: 'c1', stage: 'ST_QUEUE', lines: [build(), trade()], trail: [], ...o });
// Runs steps [action, payload] one after the other; every step must answer 200. Gives the card.
export const run = (card, ...steps) => steps.reduce((c, [action, payload]) => {
    const r = act(c, action, payload);
    if (r.status !== 200) throw new Error(`${action}: ${r.status} ${r.error}`);
    return r.card;
}, card);
