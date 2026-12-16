// Три языка: иврит, английский, русский — учить можно любой с любого.
// learn — что учим (на нём отвечаем), from — на каком языке задание.
import { BASE_ITEMS, SETS, makeId } from '../../app/content.js';
import { ITEMS_EN, INSTR_EN, SETS_EN } from './content_en.js';
import { SIT_TRI } from './content_tri.js';
import { LEVEL_SETS, BASE_SET_LEVEL } from './content_levels.js';
import { EN_SETS, enForms } from './content_en_levels.js';

// Все фразы и наборы с уровнями: база (app/content.js) — уровень 2, кроме BASE_SET_LEVEL; остальное — content_levels.js.
export const ALL_ITEMS = [
  ...BASE_ITEMS.map((i) => ({ ...i, level: BASE_SET_LEVEL[i.set] || 2 })),
  ...LEVEL_SETS.flatMap((s) => s.items.map(([ru, he, en, alt, note, noteEn]) => ({
    id: makeId('say', he), kind: 'say', topic: s.id, set: s.id, level: s.level, ru, he, en, alt, note, noteEn,
  }))),
  // Только для изучающих английский (only: 'en'); у иврита и русского — общая база выше.
  ...EN_SETS.flatMap((s) => s.items.map(([en, ru, he, altEn, note, noteEn]) => ({
    id: makeId('english', en), kind: 'say', topic: s.id, set: s.id, level: s.level, only: 'en', ru, he, en,
    alt: [], altEn: [...new Set([...altEn, ...[en, ...altEn].flatMap(enForms)])], note, noteEn,
  }))),
];
export const ALL_SETS = [
  ...SETS.map((s) => ({ ...s, level: BASE_SET_LEVEL[s.id] || 2 })),
  ...LEVEL_SETS.map((s) => ({ id: s.id, title: s.ru, titleEn: s.en, note: '', level: s.level })),
  ...EN_SETS.map((s) => ({ id: s.id, title: s.ru, titleEn: s.en, note: '', level: s.level, only: 'en' })),
].sort((a, b) => a.level - b.level);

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
  return item.en || ITEMS_EN[item.id]?.[0] || '';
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
export const altsOf = (item, learn) => (learn === 'he' ? item.alt || [] : learn === 'en' ? item.altEn || [] : []);

// Задание на языке from. Для трансформаций — инструкция (ru/en) и исходная фраза на иврите.
export function promptOf(item, from) {
  if (item.kind === 'situation') return { q: sitDesc(item, from), src: '' };
  if (item.kind === 'transform') return { q: from === 'en' ? INSTR_EN[item.ru] || item.ru : item.ru, src: item.src };
  return { q: sayText(item, from), src: '' };
}
// Подсказка по грамматике — только для иврита, на языке интерфейса.
export function noteOf(item, learn, ui) {
  if (item.only === 'en') return learn === 'en' ? (ui === 'en' ? item.noteEn : item.note) || '' : '';
  if (learn !== 'he') return '';
  if (ui === 'en') return item.kind === 'transform' ? '' : item.noteEn ?? ITEMS_EN[item.id]?.[1] ?? '';
  return item.note || '';
}

// Какие фразы есть для пары: трансформации — только для иврита; ситуации — если есть все тексты.
const cache = new Map();
export function itemsFor(learn, from) {
  const k = `${learn}-${from}`;
  if (!cache.has(k)) {
    cache.set(k, ALL_ITEMS.filter((i) => {
      if (i.kind === 'transform') return learn === 'he' && from !== 'he';
      // Английский учат на своих фразах; общая база — для иврита и русского.
      if ((learn === 'en') !== (i.only === 'en')) return false;
      return !!answerOf(i, learn) && !!promptOf(i, from).q;
    }));
  }
  return cache.get(k);
}
// Наборы пары; с level — только наборы этой ступени.
export function setsFor(learn, from, level) {
  const items = itemsFor(learn, from);
  return ALL_SETS.filter((s) => (!level || s.level === level) && items.some((i) => i.set === s.id));
}
export function setTitleOf(set, learn, ui) {
  let t = ui === 'en' ? set.titleEn || SETS_EN[set.id]?.[0] || set.title : set.title;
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

// ---------- уровни ----------
// Иврит — ступени ульпана, английский и русский — шкала CEFR. Уровень хранится для изучаемого языка.
export const LEVELS = [1, 2, 3, 4];
const CEFR = ['A1', 'A2', 'B1', 'B2'];
const LEVEL_NAMES = {
  he: { ru: ['Алеф', 'Бет', 'Гимель', 'Далет'], en: ['Aleph', 'Bet', 'Gimel', 'Dalet'] },
  other: { ru: ['Начальный', 'Элементарный', 'Средний', 'Выше среднего'], en: ['Beginner', 'Elementary', 'Intermediate', 'Upper-Intermediate'] },
};
const HE_MARK = ['א', 'ב', 'ג', 'ד'];
const LEVEL_DESC = {
  ru: ['С нуля: знакомство, числа, простые просьбы', 'Быт: врач, магазин, школа, звонки; прошедшее время', 'Планы, рассказ о прошлом, жалобы, чувства, мнение', 'Официальный язык, пассив, споры, идиомы, работа'],
  en: ['From scratch: introductions, numbers, simple requests', 'Everyday life: doctor, shop, school, calls; past tense', 'Plans, stories, complaints, feelings, opinions', 'Formal language, passive, debate, idioms, work'],
};
export const cefrOf = (n) => CEFR[n - 1] || 'A2';
export function levelName(learn, n, ui) {
  const names = (learn === 'he' ? LEVEL_NAMES.he : LEVEL_NAMES.other)[ui === 'en' ? 'en' : 'ru'];
  return learn === 'he' ? `${names[n - 1]} ${HE_MARK[n - 1]}` : `${names[n - 1]} · ${cefrOf(n)}`;
}
export const levelDesc = (n, ui) => LEVEL_DESC[ui === 'en' ? 'en' : 'ru'][n - 1] || '';
export function levelOf(u, learn = pairOf(u).learn) {
  const n = u.levels?.[learn];
  if (LEVELS.includes(n)) return n;
  // Кто уже занимался этим языком до появления уровней — на Бет / A2 (там вся старая база).
  const pairs = { ...(u.pairs || {}), [pairOf(u).key]: { srs: u.srs } };
  const old = Object.entries(pairs).some(([k, p]) => k.startsWith(learn + '-') && Object.keys(p?.srs || {}).length);
  u.levels = { ...(u.levels || {}), [learn]: old ? 2 : 1 }; // запоминаем, чтобы ступень не «прыгала»
  return u.levels[learn];
}
// Первый набор ступени, где ещё есть новые фразы (или просто первый).
function firstSetOf(u, learn, from, level) {
  const sets = setsFor(learn, from, level);
  const items = itemsFor(learn, from);
  return (sets.find((s) => items.some((i) => i.set === s.id && !u.srs?.[i.id])) || sets[0])?.id || null;
}
export function setLevel(u, n) {
  if (!LEVELS.includes(n)) return false;
  const P = pairOf(u);
  u.levels = { ...(u.levels || {}), [P.learn]: n };
  u.settings ||= {};
  u.settings.activeSet = firstSetOf(u, P.learn, P.from, n);
  u.lesson = null;
  return true;
}
// Сводка по ступеням для выбора: сколько фраз и сколько выучено.
export function levelsInfo(u, P = pairOf(u)) {
  const items = itemsFor(P.learn, P.from);
  return LEVELS.map((n) => {
    const list = items.filter((i) => i.level === n);
    return { n, name: levelName(P.learn, n, P.ui), desc: levelDesc(n, P.ui), total: list.length, learned: list.filter((i) => (u.srs?.[i.id]?.lvl || 0) >= 2).length };
  }).filter((x) => x.total);
}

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
  const lvl = levelOf(u, learn);
  const keep = saved.activeSet && setsFor(learn, from, lvl).some((x) => x.id === saved.activeSet);
  u.settings.activeSet = keep ? saved.activeSet : firstSet || firstSetOf(u, learn, from, lvl);
  u.lesson = null;
  return true;
}
