/* The browser side of "My part": the store above bound to localStorage, plus an event so the bar and the pages can follow changes. */
import { load, patch, clear, emptyPart } from './part-store.js';

const storage = () => { try { return window.localStorage; } catch { return null; } };
const changed = () => { try { window.dispatchEvent(new CustomEvent('pm-part')); } catch { /* ignore */ } };

export const partNow = () => { const s = storage(); return s ? load(s) : emptyPart(); };
export function partPatch(arg) { const s = storage(); if (!s) return emptyPart(); const p = patch(s, arg); changed(); return p; }
export function partClear() { const s = storage(); const p = s ? clear(s) : emptyPart(); changed(); return p; }
export const onPart = (fn) => { window.addEventListener('pm-part', fn); window.addEventListener('storage', fn); };
