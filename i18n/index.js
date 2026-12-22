import pt from './pt.js';
import en from './en.js';
import es from './es.js';
import fr from './fr.js';
import zh from './zh.js';
import ar from './ar.js';
import tup from './tup.js';

export const LOCALES = { pt, en, es, fr, zh, ar, tup };
export const FALLBACK_ORDER = ['pt', 'en'];

export function getLocale(code) {
  return LOCALES[code] || LOCALES.pt;
}
