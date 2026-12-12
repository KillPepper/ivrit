// Три языка: иврит, английский, русский — учить можно любой с любого.
// learn — что учим (на нём отвечаем), from — на каком языке задание.
import { BASE_ITEMS, SETS } from '../../app/content.js';
import { ITEMS_EN, INSTR_EN, SETS_EN } from './content_en.js';
import { SIT_TRI } from './content_tri.js';

export const LEARN = ['he', 'en', 'ru'];
export const FLAG = { he: '🇮🇱', en: '🇬🇧', ru: '🇷🇺' };

// Названия языков для интерфейса (ru — по падежам).
const NAMES = {
  ru: {
    he: { nom: 'иврит', gen: 'иврита', prep: 'на иврите' },
    en: { nom: 'английский', gen: 'английского', prep: 'по-английски' },
    ru: { nom: 'русский', gen: 'русского', prep: 'по-русски' },
  },
  en: {
    he: { nom: 'Hebrew', gen: 'Hebrew', prep: 'in Hebrew' },
    en: { nom: 'English', gen: 'English', prep: 'in English' },
    ru: { nom: 'Russian', gen: 'Russian', prep: 'in Russian' },
  },
};
export const langName = (code, ui, form = 'nom') => (NAMES[ui] || NAMES.ru)[code]?.[form] || code;
export const LANG_EN = { he: 'Hebrew', en: 'English', ru: 'Russian' };

export const validPair = (learn, from) => LEARN.includes(learn) && LEARN.includes(from) && learn !== from;
export const pairOf = (u) => {
  const ui = u.lang || u.langGuess || 'ru';
  const learn = LEARN.includes(u.learn) ? u.learn : 'he';
  let from = LEARN.includes(u.from) ? u.from : ui;
  if (from === learn) from = learn === 'ru' ? 'en' : 'ru';
  return { learn, from, ui, key: `${learn}-${from}` };
};

// Текст фразы на языке L. Для ситуаций есть описание (q) и образцовый ответ (a).
function sayText(item, L) {
  if (L === 'he') return item.he;
  if (L === 'ru') return item.ru;
  return ITEMS_EN[item.id]?.[0] || '';
}
function sitDesc(item, L) {
  if (L === 'ru') return item.ru;
  if (L === 'en') return ITEMS_EN[item.id]?.[0] || '';
  return SIT_TRI[item.id]?.[0] || '';
}
function sitAnswer(item, L) {
  if (L === 'he') return item.he;
  return SIT_TRI[item.id]?.[L === 'ru' ? 1 : 2] || '';
}

// Правильный ответ на изучаемом языке и допустимые варианты.
export function answerOf(item, learn) {
  if (item.kind === 'situation') return sitAnswer(item, learn);
  if (item.kind === 'transform') return item.he;
  return sayText(item, learn);
}
export const altsOf = (item, learn) => (learn === 'he' ? item.alt || [] : []);

// Задание на языке from. Для трансформаций — инструкция (ru/en) и исходная фраза на иврите.
export function promptOf(item, from) {
  if (item.kind === 'situation') return { q: sitDesc(item, from), src: '' };
  if (item.kind === 'transform') return { q: from === 'en' ? INSTR_EN[item.ru] || item.ru : item.ru, src: item.src };
  return { q: sayText(item, from), src: '' };
}
// Подсказка по грамматике — только для иврита, на языке интерфейса.
export function noteOf(item, learn, ui) {
  if (learn !== 'he') return '';
  if (ui === 'en') return item.kind === 'transform' ? '' : ITEMS_EN[item.id]?.[1] || '';
  return item.note || '';
}

// Какие фразы есть для пары: трансформации — только для иврита; ситуации — если есть все тексты.
const cache = new Map();
export function itemsFor(learn, from) {
  const k = `${learn}-${from}`;
  if (!cache.has(k)) {
    cache.set(k, BASE_ITEMS.filter((i) => {
      if (i.kind === 'transform') return learn === 'he' && from !== 'he';
      return !!answerOf(i, learn) && !!promptOf(i, from).q;
    }));
  }
  return cache.get(k);
}
export function setsFor(learn, from) {
  const items = itemsFor(learn, from);
  return SETS.filter((s) => items.some((i) => i.set === s.id));
}
export function setTitleOf(set, learn, ui) {
  let t = ui === 'en' ? SETS_EN[set.id]?.[0] || set.title : set.title;
  if (learn !== 'he') t = t.replace(/\s*\([^)]*[א-ת][^)]*\)/, ''); // «(היה)» в названии — только для иврита
  return t;
}

// Есть ли в тексте буквы нужного языка.
export function inLang(text, L) {
  if (L === 'he') return /[א-ת]/.test(text);
  if (L === 'ru') return /[а-яё]/i.test(text);
  return /[a-z]/i.test(text);
}
export const isRtl = (L) => L === 'he';

// Переключение пары: прогресс каждой пары хранится отдельно.
export function switchPair(u, learn, from, firstSet) {
  if (!validPair(learn, from)) return false;
  const cur = pairOf(u).key;
  const next = `${learn}-${from}`;
  if (cur === next && u.learn) return true;
  u.pairs ||= {};
  u.pairs[cur] = { srs: u.srs || {}, activeSet: u.settings?.activeSet || null };
  u.learn = learn;
  u.from = from;
  const saved = u.pairs[next] || { srs: {}, activeSet: null };
  delete u.pairs[next];
  u.srs = saved.srs || {};
  u.settings ||= {};
  u.settings.activeSet = saved.activeSet || firstSet || setsFor(learn, from)[0]?.id || null;
  u.lesson = null;
  return true;
}
