// i18n: English (source language) / Thai. Node-safe (nothing touches storage / location at import time).
//   getLang() 'en'|'th' (lazy: ?lang= URL param, else save.settings.lang, else 'th'), setLang(l, settings?),
//   initLang(game) (game.params.lang > game.settings.lang), onLang(fn), isThai().
//   tr(text): Thai for an English UI/dialogue string when lang is 'th' (exact match in the merged dictionary
//   src/i18n/index.js, then a case-insensitive match, then the pattern rules); returns the input otherwise.
//   Strings without Latin letters (numbers, timers, Thai) are returned unchanged; Thai+Latin strings only go through
//   the rules (an English template holding a Thai player name).
//   trv('{n} joined!', {n}) translates a template then fills {placeholders}; L(en, th) picks inline text.
// V4.1 language scope: the UI is ALWAYS English. render.js draws strings as given; only character speech (say()):
//   fx.bubble, hub_ui.speechBubble, run_ui.speech, story.js dialogue) and blessing/curse card text are translated.
//   Speech paths call say(str) (= tr() + a debug hook globalThis.__SPEECH_LOG__(en, out) used by tools/speechcheck).
import { storage, urlParams } from './env.js';
import { TH, RULES } from '../i18n/index.js';

export const LANGS = [{ id: 'en', name: 'English' }, { id: 'th', name: 'ไทย' }];
const THAI = /[฀-๿]/;
const LATIN = /[A-Za-z]/;
let lang = null;
const listeners = [];
const cache = new Map();
let lower = null;

// THAI BY DEFAULT (user 2026-11-01: "ให้ตั้งค่าเริ่มต้นสำหรับผู้เล่นใหม่ ไอดีใหม่ ให้เป็นภาษาไทยก่อน"): no saved / unknown language = Thai;
// a player who picked English keeps it (settings.lang 'en').
function norm(l) { return l === 'en' ? 'en' : 'th'; }
function detect() {
  try {
    const p = urlParams();
    if (p.lang === 'th' || p.lang === 'en') return p.lang;
    const s = storage.get('glowup_save_v1', null);
    if (s && s.settings && s.settings.lang) return norm(s.settings.lang);
  } catch (e) { /* */ }
  return 'th';
}

export function getLang() { if (lang === null) lang = detect(); return lang; }
export function isThai() { return (lang === null ? getLang() : lang) === 'th'; }
/** Switch language now (also stores it in `settings.lang` when given; caller persists). */
export function setLang(l, settings = null) {
  l = norm(l);
  if (settings) settings.lang = l;
  const prev = lang;
  lang = l;
  // game name in the browser tab: Samkok Monster = สามก๊กล่าอสูร in Thai (user 2026-11-01); only the game page, not the tool pages
  if (typeof document !== 'undefined' && /^(Samkok Monster|สามก๊กล่าอสูร)$/.test(document.title)) document.title = l === 'th' ? 'สามก๊กล่าอสูร' : 'Samkok Monster';
  if (prev === l) return;
  cache.clear();
  for (const fn of listeners) { try { fn(l, prev); } catch (e) { console.warn('[i18n] listener', e); } }
}
/** Apply the language of a Game: ?lang= param (game.params) first, else the saved setting. */
export function initLang(game) {
  const p = game && game.params && game.params.lang;
  if (p === 'th' || p === 'en') setLang(p);
  else setLang(game && game.settings && game.settings.lang);
}
/** fn(lang, prevLang) on every language change. */
export function onLang(fn) { listeners.push(fn); }

function lookup(s) {
  let v = TH[s];
  if (v != null) return v;
  // keep surrounding whitespace / trailing punctuation the dictionary does not have
  const m = /^(\s*)(.*?)(\s*)$/s.exec(s);
  if (m && (m[1] || m[3])) { const x = lookup(m[2]); return x === m[2] ? s : m[1] + x + m[3]; }
  if (!lower) { lower = new Map(); for (const k in TH) { const lk = k.toLowerCase(); if (!lower.has(lk)) lower.set(lk, TH[k]); } }
  v = lower.get(s.toLowerCase());
  if (v != null) return v;
  return applyRules(s);
}
function applyRules(s) {
  for (let i = 0; i < RULES.length; i++) {
    const r = RULES[i], mm = r[0].exec(s);
    if (mm) {
      try { const out = typeof r[1] === 'function' ? r[1](mm, tr) : s.replace(r[0], r[1]); if (out != null) return out; } catch (e) { /* bad rule */ }
    }
  }
  return s;
}

/** Translate one string for the current language (identity in English). */
export function tr(s) {
  if (typeof s !== 'string' || s === '') return s;
  if ((lang === null ? getLang() : lang) !== 'th') return s;
  if (!LATIN.test(s)) return s;
  let v = cache.get(s);
  if (v !== undefined) return v;
  // already Thai with Latin bits (Thai player name inside an English template, Thai dialogue naming Bram): rules only
  const mixed = THAI.test(s);
  v = mixed ? applyRules(s) : lookup(s);
  if (v === s && !mixed && globalThis.__I18N_MISSING__) globalThis.__I18N_MISSING__.add(s); // coverage tool (scratch scripts)
  if (cache.size > 30000) cache.clear();   // (was 6000: live timers + counters filled it within minutes and every label went through the rules again)
  cache.set(s, v);
  return v;
}
/** Translate a line a character SPEAKS (bubbles, dialogue). Same as tr() plus the speech-coverage hook. */
export function say(s) {
  const v = tr(s);
  const log = globalThis.__SPEECH_LOG__;
  if (log && typeof s === 'string') { try { log(s, v); } catch (e) { /* tool hook */ } }
  return v;
}
/** tr() for a template with {name} slots: trv('{n} joined!', {n: 'Bram'}). */
export function trv(template, vars = {}) {
  return tr(template).replace(/\{(\w+)\}/g, (all, k) => (vars[k] != null ? tr(String(vars[k])) : all));
}
/** Inline bilingual text: L('Heroes', 'ฮีโร่'). */
export function L(en, th) { return isThai() && th != null ? th : en; }
/** Always Thai, whatever the language setting (screens the user wants in Thai, e.g. the battle results 2026-10-24). */
export function thai(s) { const was = lang; lang = 'th'; try { return tr(s); } finally { lang = was; } }
/** True when tr(s) has a Thai translation (tools / coverage checks). */
export function hasThai(s) { const was = lang; lang = 'th'; const out = tr(s); lang = was; return out !== s; }
