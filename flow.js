// The steps of a card, cut down to what this slice needs. This file stays as it is.
import { ST_SOURCE, ST_QUEUE, ST_MAKE, ST_MADE, ST_HUB, ST_BILLED, ST_CONTRACT } from './stages.js';
import { stageWhenMade } from './finished.js';

// The units of a line: the changed quantity when there is one, else the quantity; a missing one reads 1.
export const lineQty = (line) => {
    if (line && line.changedQty === 0) return 0;
    const q = line && line.changedQty !== undefined && line.changedQty !== null ? line.changedQty : (line && line.qty);
    return q || 1;
};

const note = (card, words) => { card.trail.push({ words, stage: card.stage }); };
const move = (card, stage, why) => { const old = card.stage; card.stage = stage; note(card, `[AUTO] ${why}: ${old} to ${stage}`); };
const partsOf = (lines) => lines.flatMap(l => l.parts || []);
const arrived = (p) => (p.arrivedQty || 0) >= (p.qty || 0);

// The automatic step, run after every action.
const automaticStep = (card) => {
    if (card.stage === ST_SOURCE) {
        // Build lines decide before trade lines, trade lines before service lines.
        const build = card.lines.filter(l => l.type === 'build'), trade = card.lines.filter(l => l.type === 'trade');
        const deciding = build.length ? build : trade;
        if (deciding.length) {
            const parts = partsOf(deciding);
            const waits = parts.some(p => p.origin === 'P_BUY' && ['P_ASKED', 'P_SENT', 'P_CHOSEN', 'P_ORDERED'].includes(p.phase) && !arrived(p));
            const ready = parts.some(p => ['P_KEPT', 'P_ARRIVED', 'P_SHELVED', 'P_ON_SHELF'].includes(p.phase) || arrived(p));
            if (ready && !waits) move(card, build.length ? ST_QUEUE : ST_HUB, 'Parts complete');
        } else move(card, ST_CONTRACT, 'Contract runs');
    }
    // The step this slice is about: only a card that the rule above left in ST_SOURCE.
    if (card.stage === ST_SOURCE) {
        const next = stageWhenMade(card, lineQty);
        if (next) move(card, next, 'Build lines already made, all parts in');
    }
    // What is bought or taken counts as made from here on. A part for the shelf keeps its phase: its units can still come in.
    if (card.stage === ST_MADE) partsOf(card.lines).forEach(p => {
        if (p.origin === 'P_BUY' && (p.forShelf || ['P_FOR_SHELF', 'P_SHELVED'].includes(p.phase))) return;
        if (['P_NEW', 'P_ASKED', 'P_SENT', 'P_CHOSEN', 'P_DROPPED'].includes(p.phase)) return;
        p.phase = 'P_MADE';
        if (p.origin === 'P_STOCK') p.origin = 'P_USED';
    });
};

const lineOf = (card, id) => { const l = card.lines.find(x => x.id === id); if (!l) throw new Error('Line not found'); return l; };
const only = (card, action, stages) => { if (!stages.includes(card.stage)) throw new Error(`Refused: ${action} is not possible in stage ${card.stage}.`); };

const ACTIONS = {
    // The end of the check: parts not bought yet go to the buyers. It may come late, after the build lines are made.
    a_end_check: (card) => {
        partsOf(card.lines).forEach(p => { if (p.origin === 'P_BUY' && p.phase === 'P_NEW') p.phase = 'P_ASKED'; });
        card.stage = ST_SOURCE; note(card, 'Check ended and sent on');
    },
    a_order: (card) => { partsOf(card.lines).forEach(p => { if (p.phase === 'P_ASKED') p.phase = 'P_ORDERED'; }); note(card, 'Ordered'); },
    // { line, part, qty }: units of an ordered part came in. A trade line needs no making: its units go straight to the hub.
    a_arrive: (card, { line, part, qty }) => {
        const l = lineOf(card, line), p = (l.parts || []).find(x => x.id === part);
        if (!p) throw new Error('Part not found');
        if (!['P_ORDERED', 'P_FOR_SHELF'].includes(p.phase)) throw new Error('Refused: the part is not on order.');
        const shelf = p.forShelf || p.phase === 'P_FOR_SHELF';
        p.arrivedQty = (p.arrivedQty || 0) + qty;
        if (arrived(p)) p.phase = shelf ? 'P_SHELVED' : 'P_KEPT';
        if (l.type === 'trade' && !shelf) l.hubQty = Math.min(lineQty(l), (l.hubQty || 0) + qty);
        note(card, `Came in: ${qty}`);
    },
    a_start: (card) => { only(card, 'a_start', [ST_QUEUE, ST_MAKE]); card.stage = ST_MAKE; note(card, 'Started'); },
    a_make: (card, { line, qty }) => {
        const l = lineOf(card, line); l.madeQty = (l.madeQty || 0) + qty;
        (l.parts || []).forEach(p => { if (p.origin === 'P_STOCK' && l.madeQty >= lineQty(l)) p.origin = 'P_USED'; });
        note(card, `Made: ${qty}`);
    },
    a_finish: (card) => { only(card, 'a_finish', [ST_MAKE, ST_MADE]); card.stage = ST_MADE; note(card, 'Finished'); },
    a_hub_all: (card) => { only(card, 'a_hub_all', [ST_MADE, ST_HUB]); card.stage = ST_HUB; note(card, 'All in the hub'); },
    // { line, qty }: made units of one line are taken into the hub.
    a_hub_line: (card, { line, qty }) => {
        const l = lineOf(card, line);
        if (qty > (l.madeQty || 0) - (l.hubQty || 0)) throw new Error('Refused: not that many are made.');
        l.hubQty = (l.hubQty || 0) + qty; note(card, `To the hub: ${qty}`);
        if (card.lines.every(x => (x.hubQty || 0) >= lineQty(x))) { card.stage = ST_HUB; note(card, 'All in the hub'); }
    },
    a_bill: (card) => { if (card.billNo) throw new Error('Refused: already billed.'); card.billNo = 'B-1'; card.stage = ST_BILLED; note(card, 'Billed'); }
};

// One action on a card. Gives { status: 200, card } with the changed copy, or { status: 400, error, card } with the card as it was.
export const act = (card, action, payload = {}) => {
    const next = structuredClone(card);
    next.trail ||= [];
    try { ACTIONS[action](next, payload); automaticStep(next); } catch (e) { return { status: 400, error: e.message, card }; }
    return { status: 200, card: next };
};
