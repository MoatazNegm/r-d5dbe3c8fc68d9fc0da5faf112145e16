// The fixed words of the cards. Nothing here changes.
export const ST_SOURCE = 'ST_SOURCE';     // parts are being bought
export const ST_QUEUE = 'ST_QUEUE';       // ready to be made
export const ST_MAKE = 'ST_MAKE';         // being made
export const ST_MADE = 'ST_MADE';         // made, not yet all in the hub
export const ST_HUB = 'ST_HUB';           // all in the hub
export const ST_BILLED = 'ST_BILLED';     // all in the hub and the bill is written
export const ST_CONTRACT = 'ST_CONTRACT'; // only services, running

// A word trimmed and in upper case, spaces and hyphens read as '_'. null for a value that is not text or is blank.
export const canonStage = (v) => (typeof v === 'string' && v.trim()) ? v.trim().toUpperCase().replace(/[\s-]+/g, '_') : null;
