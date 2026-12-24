// Where a card goes from ST_SOURCE when its build lines are already made. flow.js calls stageWhenMade; TASK.md states the rule.
// Pure function: no store, no clock; the card is not changed.
import { ST_MADE, ST_HUB, ST_BILLED, canonStage } from './stages.js';

const HERE = ['P_KEPT', 'P_ARRIVED', 'P_SHELVED', 'P_ON_SHELF', 'P_MADE', 'P_FOR_SHELF'];
const NOT_YET = ['P_NEW', 'P_ASKED', 'P_SENT', 'P_CHOSEN', 'P_ORDERED', 'P_WAIT_START'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const objects = (list) => Array.isArray(list) ? list.filter(isObject) : [];

// A quantity as a number; text like '2' is read, a missing or unreadable one counts as 0.
const num = (v) => {
    const n = typeof v === 'number' || typeof v === 'string' ? Number(v) : 0;
    return Number.isFinite(n) ? n : 0;
};

const fromStock = (part) => part.origin === 'P_STOCK' || part.origin === 'P_USED';

// Bought for the shelf: its units never belong to the line.
const isForShelf = (part) => !fromStock(part) &&
    (part.forShelf === true || ['P_FOR_SHELF', 'P_SHELVED'].includes(canonStage(part.phase)));

const isHere = (part) => fromStock(part) || part.forShelf === true || HERE.includes(canonStage(part.phase)) ||
    (num(part.qty) > 0 && num(part.arrivedQty) >= num(part.qty));

const isDropped = (part) => canonStage(part.phase) === 'P_DROPPED';
const hereOrDropped = (part) => isHere(part) || isDropped(part);

// Enough units are counted, or a_finish closed the line without counting them.
const buildFinished = (line, lineQty) => {
    const parts = objects(line.parts);
    if (!parts.every(hereOrDropped)) return false;
    if (num(line.madeQty) >= num(lineQty(line))) return true;
    return parts.some(part => canonStage(part.phase) === 'P_MADE') &&
        parts.every(part => canonStage(part.phase) === 'P_MADE' || isDropped(part) || isForShelf(part));
};

// A trade line has come in when it got units of its own and waits for nothing more.
const tradeCameIn = (line) => {
    const parts = objects(line.parts);
    return parts.every(hereOrDropped) && parts.some(part => isHere(part) && !isForShelf(part));
};

const serviceWaits = (line) => objects(line.parts).some(part => !isHere(part) && NOT_YET.includes(canonStage(part.phase)));

// card = the card in ST_SOURCE; lineQty(line) = the units of a line.
// The next stage (ST_MADE, ST_HUB or ST_BILLED), or null: the card stays.
export const stageWhenMade = (card, lineQty) => {
    if (!isObject(card)) return null;
    const lines = objects(card.lines);
    const build = lines.filter(line => line.type === 'build');
    const service = lines.filter(line => line.type === 'service');
    const trade = lines.filter(line => line.type !== 'build' && line.type !== 'service');

    if (!build.length || !build.every(line => buildFinished(line, lineQty))) return null;
    if (!trade.every(tradeCameIn) || service.some(serviceWaits)) return null;

    if ([...build, ...service].some(line => num(line.hubQty) < num(lineQty(line)))) return ST_MADE;
    const billed = card.billNo !== undefined && card.billNo !== null && card.billNo !== '';
    return billed ? ST_BILLED : ST_HUB;
};
