import { BASE_ITEMS, SETS, TOPICS, makeId } from './content.js';

// ---------- состояние ----------
const KEY = 'ivrit.v1';
const DEFAULT_STATE = {
  srs: {},
  custom: [],
  customSets: [],
  mistakes: [],
  stats: { days: {}, lessons: 0, tasks: 0, firstTry: 0 },
  gen: { last: 0 },
  settings: {
    apiKey: '',
    model: 'claude-opus-5-5',
    perLesson: 3,
    newPerLesson: 5,
    activeSet: 'be_past',
    dailyGoal: 5,
    quiet: false,
    gender: 'm',
    doneShortcut: 'Иврит готово',
    autoStart: true, // при открытии сразу урок
    previewFirst: false, // перед ответами показать список фраз
    autoListen: true, // микрофон включается сам
  },
};

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (!raw) return structuredClone(DEFAULT_STATE);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...raw,
      stats: { ...DEFAULT_STATE.stats, ...raw.stats },
      settings: { ...DEFAULT_STATE.settings, ...raw.settings },
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}
let state = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* приватный режим */ }
}

const allItems = () => [...BASE_ITEMS, ...state.custom.map((i) => (i.set ? i : { ...i, set: 'ai' }))];
function allSets() {
  const sets = [...state.customSets, ...SETS];
  if (state.custom.some((i) => !i.set || i.set === 'ai')) sets.push({ id: 'ai', title: 'Подобрано ИИ под твои ошибки', note: '' });
  return sets;
}
function setProgress(id) {
  const items = allItems().filter((i) => i.set === id);
  return { total: items.length, seen: items.filter((i) => state.srs[i.id]).length, learned: items.filter((i) => (state.srs[i.id]?.lvl || 0) >= 3).length };
}

// ---------- утилиты ----------
const $ = (sel) => document.querySelector(sel);
const app = $('#app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Изолируем ивритские куски внутри русского текста, чтобы не путался порядок слов.
const bidi = (s) => esc(s).replace(/[\u0590-\u05FF](?:[\u0590-\u05FF\s,'"״׳/-]*[\u0590-\u05FF.])?/g, (m) => `<bdi dir="rtl">${m}</bdi>`);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s) => String(s || '')
  .normalize('NFC')
  .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '') // невидимые метки направления от диктовки
  .replace(/[֑-ׇ]/g, '')
  .replace(/[׳״'"`.,!?;:()\-–—־?]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const tokens = (s) => String(s).replace(/[.,!?;:]/g, '').split(/\s+/).filter(Boolean);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const params = new URLSearchParams(location.search);

const SCHEMES = {
  instagram: ['Instagram', 'instagram://'],
  youtube: ['YouTube', 'youtube://'],
  tiktok: ['TikTok', 'tiktok://'],
  telegram: ['Telegram', 'tg://'],
  facebook: ['Facebook', 'fb://'],
  whatsapp: ['WhatsApp', 'whatsapp://'],
  x: ['X', 'twitter://'],
  reddit: ['Reddit', 'reddit://'],
};

// ---------- голос ----------
const VERSION = '2026-12-09.8';
const TTS = 'speechSynthesis' in window;
let heVoice = null;
let currentUtter = null; // держим ссылку, иначе Safari может «потерять» фразу
function loadVoices() {
  if (!TTS) return [];
  const vs = speechSynthesis.getVoices();
  const he = vs.filter((v) => /^(he|iw)/i.test(v.lang || '') || /carmit/i.test(v.name));
  const want = typeof state !== 'undefined' && state.settings?.voice;
  heVoice = he.find((v) => v.voiceURI === want) || he[0] || null;
  return vs;
}
if (TTS) {
  loadVoices();
  speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

const VOICE_HINT = 'Не найден голос для иврита. iPhone: Настройки → Универсальный доступ → Чтение вслух (в старых iOS — «Устный контент») → Голоса → Иврит → скачай «Carmit». Mac: Системные настройки → Универсальный доступ → Устный контент → Системный голос → Управлять голосами → Иврит. Потом перезагрузи страницу.';

function toast(msg, ms = 6000) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.onclick = () => el.remove(); document.body.append(el); }
  el.textContent = msg;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.remove(), ms);
}

const SILENT_HINT = 'Озвучка не запустилась. Проверь: 1) звонок не в беззвучном режиме (переключатель или кнопка действия сбоку iPhone) — в беззвучном режиме Safari молчит; 2) громкость; 3) голос «Carmit» скачан (Настройки → Универсальный доступ → Чтение вслух → Голоса → Иврит).';

// onState(тип) — для «Проверить звук»: start / end / error:… / silent / retry
function speak(text, rate = 0.95, fromTap = false, onState) {
  if (!TTS) { if (fromTap) toast('Этот браузер не умеет озвучивать текст.'); onState?.('error:нет поддержки'); return; }
  const synth = speechSynthesis;
  loadVoices();
  if (!heVoice && fromTap) toast(VOICE_HINT, 12000);
  let started = false;
  const go = (useVoice) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = heVoice?.lang || 'he-IL';
    if (useVoice && heVoice) u.voice = heVoice;
    u.rate = rate;
    u.onstart = () => { started = true; onState?.('start'); };
    u.onend = () => onState?.('end');
    u.onerror = (e) => {
      onState?.(`error:${e.error}`);
      if (fromTap && e.error !== 'interrupted' && e.error !== 'canceled') toast(`Озвучка не сработала (${e.error}).`);
    };
    currentUtter = u;
    synth.speak(u);
  };
  // Всё синхронно, внутри нажатия: иначе iOS не даёт говорить.
  const wasBusy = synth.speaking || synth.pending;
  if (wasBusy) synth.cancel();
  synth.resume();
  go(true);
  // Safari иногда молча «проглатывает» фразу (после cancel или с выбранным голосом) — пробуем ещё раз.
  setTimeout(() => {
    if (started || synth.speaking) return;
    onState?.('retry');
    synth.cancel();
    synth.resume();
    go(false);
    setTimeout(() => {
      if (started || synth.speaking) return;
      onState?.('silent');
      if (fromTap) toast(SILENT_HINT, 12000);
    }, 2500);
  }, wasBusy ? 700 : 1500);
}

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let activeRec = null;
// Safari на iPhone иногда не присылает onend после stop() — тогда кнопка «зависала».
// Поэтому: завершаем ровно один раз, с таймерами-страховками и принудительным abort().
function startListening(onText, onEnd, onStatus) {
  if (!SR) return null;
  stopListening();
  if (TTS) speechSynthesis.cancel(); // озвучка и микрофон одновременно на iOS конфликтуют
  const r = new SR();
  r.lang = 'he-IL';
  r.interimResults = true;
  r.continuous = false;
  r.maxAlternatives = 1;
  let lastErr = null;
  let done = false;
  let quietTimer = null;
  const timers = [];
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(quietTimer);
    timers.forEach(clearTimeout);
    if (activeRec === ctl) activeRec = null;
    try { r.abort(); } catch { /* уже остановлено */ }
    onEnd(lastErr);
  };
  const ctl = {
    stop() {
      if (done) return;
      try { r.stop(); } catch { /* ignore */ }
      timers.push(setTimeout(finish, 1200)); // не дождались onend — закрываем сами
    },
  };
  let heard = false;
  r.onresult = (e) => {
    heard = true;
    onStatus?.('speech');
    let t = '';
    for (const res of e.results) t += res[0].transcript;
    onText(t);
    // 2 секунды тишины после последних слов — заканчиваем.
    clearTimeout(quietTimer);
    quietTimer = setTimeout(() => ctl.stop(), 2000);
  };
  r.onaudiostart = () => onStatus?.('audio');
  r.onspeechstart = () => onStatus?.('speech');
  r.onspeechend = () => onStatus?.('quiet');
  r.onerror = (e) => { lastErr = e.error || 'error'; if (lastErr !== 'no-speech') finish(); };
  r.onend = finish;
  timers.push(setTimeout(() => { if (!done && !heard) onStatus?.('nothing'); }, 4000));
  timers.push(setTimeout(() => { if (!done && !heard) { lastErr = lastErr || 'no-speech'; ctl.stop(); } }, 10000)); // молчание
  timers.push(setTimeout(() => ctl.stop(), 20000)); // не дольше 20 секунд
  try {
    r.start();
  } catch (e) {
    lastErr = e.name === 'NotAllowedError' ? 'not-allowed' : 'start-failed';
    setTimeout(finish, 0);
  }
  activeRec = ctl;
  return ctl;
}
function stopListening() {
  if (activeRec) activeRec.stop();
}

// ---------- интервальное повторение ----------
const MIN = 60e3, DAY = 864e5;
const INTERVALS = [0, 10 * MIN, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY, 60 * DAY, 120 * DAY];

function grade(id, g) {
  const r = state.srs[id] || { lvl: 0, due: 0, lapses: 0, seen: 0 };
  const first = r.seen === 0 && !r.introduced; // фразу, которую только что показали, рано ставить на день
  r.seen++;
  r.last = Date.now();
  if (g === 'again') { r.lvl = 1; r.lapses++; }
  else if (g === 'hard') { r.lvl = Math.max(1, r.lvl); }
  else { r.lvl = Math.min(INTERVALS.length - 1, first ? 2 : r.lvl + 1); }
  let iv = INTERVALS[r.lvl];
  if (g === 'hard') iv = Math.max(10 * MIN, iv * 0.5);
  r.due = Date.now() + iv;
  state.srs[id] = r;
}

// Основное задание — вспомнить фразу на иврите по русскому. Когда вокруг люди — собрать из слов.
function pickMode(item) {
  if (state.settings.quiet && item.kind === 'say' && tokens(item.he).length >= 3) return 'build';
  return 'produce';
}

function setOrder() {
  const sets = allSets();
  const idx = Math.max(0, sets.findIndex((x) => x.id === state.settings.activeSet));
  return [...sets.slice(idx), ...sets.slice(0, idx)];
}

// Урок: сначала повторение (сразу отвечаешь), потом новые фразы: лист → вспомнить вразброс.
function buildLesson() {
  const st = state.settings;
  const now = Date.now();
  const items = allItems();
  const due = items
    .filter((i) => state.srs[i.id] && state.srs[i.id].due <= now)
    .sort((a, b) => (state.srs[b.id].lapses - state.srs[a.id].lapses) || (state.srs[a.id].due - state.srs[b.id].due));
  let fresh = [];
  for (const set of setOrder()) {
    for (const i of items) {
      if (fresh.length >= st.newPerLesson) break;
      if (i.set === set.id && !state.srs[i.id]) fresh.push(i);
    }
    if (fresh.length >= st.newPerLesson) break;
  }
  // Если накопилось много повторений — новых меньше, чтобы не захлебнуться.
  if (due.length >= st.perLesson * 3) fresh = fresh.slice(0, 2);
  const reviewN = st.perLesson + (fresh.length ? 0 : st.newPerLesson);
  const reviews = due.slice(0, reviewN);
  if (!fresh.length && reviews.length < reviewN) {
    const upcoming = items
      .filter((i) => state.srs[i.id] && !reviews.includes(i))
      .sort((a, b) => state.srs[a.id].due - state.srs[b.id].due);
    for (const i of upcoming) { if (reviews.length >= reviewN) break; reviews.push(i); }
  }
  if (fresh.length) st.activeSet = fresh[0].set;
  return { intro: fresh, reviews };
}

// ---------- статистика ----------
function streak() {
  const d = new Date();
  let s = 0;
  if (!state.stats.days[dayKey(d)]) d.setDate(d.getDate() - 1);
  while (state.stats.days[dayKey(d)]) { s++; d.setDate(d.getDate() - 1); }
  return s;
}
function logMistake(item, answer, corrected) {
  state.mistakes.push({ task: item.kind === 'transform' ? `${item.ru}: ${item.src}` : item.ru, answer, corrected, ts: Date.now() });
  state.mistakes = state.mistakes.slice(-30);
}

// ---------- ИИ (подгружается лениво, чтобы приложение работало и без сети) ----------
let aiModule = null;
async function ai() {
  if (!aiModule) aiModule = await import('./ai.js');
  return aiModule;
}
let genStatus = '';
let generating = false;
async function maybeGenerate(force = false) {
  const s = state.settings;
  if (!s.apiKey || generating) return;
  const unseen = allItems().filter((i) => !state.srs[i.id]).length;
  if (!force && (unseen >= 15 || Date.now() - state.gen.last < 60 * MIN)) return;
  generating = true;
  genStatus = 'Генерирую новые фразы под твои ошибки…';
  refreshGenStatus();
  try {
    const { generate } = await ai();
    const known = allItems().map((i) => i.he);
    const items = await generate(s, { count: 12, mistakes: state.mistakes.slice(-10), known });
    const ids = new Set(allItems().map((i) => i.id));
    let added = 0;
    for (const it of items) {
      if (!it.he || !it.ru) continue;
      const id = makeId(it.kind, it.kind === 'transform' ? it.src + it.he : it.he);
      if (ids.has(id)) continue;
      ids.add(id);
      state.custom.push({ id, kind: it.kind, topic: it.topic, ru: it.ru, src: it.src || '', he: it.he, alt: it.alt || [], note: it.note || '', set: 'ai', ai: true });
      added++;
    }
    state.gen.last = Date.now();
    save();
    genStatus = `Добавлено новых карточек: ${added}.`;
  } catch (e) {
    genStatus = `Не удалось сгенерировать: ${e.message || e}`;
  } finally {
    generating = false;
    refreshGenStatus();
  }
}
function refreshGenStatus() {
  const el = $('#gen-status');
  if (el) el.innerHTML = generating ? `<span class="spinner"></span> ${esc(genStatus)}` : esc(genStatus);
}

// ---------- экраны ----------
let lesson = null;

function renderHome() {
  stopListening();
  const items = allItems();
  const now = Date.now();
  const dueCount = items.filter((i) => state.srs[i.id] && state.srs[i.id].due <= now).length;
  const learned = items.filter((i) => (state.srs[i.id]?.lvl || 0) >= 3).length;
  const today = state.stats.days[dayKey()] || 0;
  const pct = state.stats.tasks ? Math.round((state.stats.firstTry / state.stats.tasks) * 100) : 0;
  const curSet = setOrder().find((x) => { const p = setProgress(x.id); return p.seen < p.total; });
  const cp = curSet ? setProgress(curSet.id) : null;
  app.innerHTML = `
    <h1>Иврит каждый день</h1>
    <p class="muted">Говори вслух. Коротко, но каждый день.</p>
    ${!state.settings.apiKey ? `<div class="banner">Добавь ключ Claude API в настройках: ИИ будет проверять ответы своими словами и подбирать новые фразы под твои ошибки. Без ключа работает самопроверка.</div>` : ''}
    <div class="stats">
      <div class="stat"><b>${streak()}</b><span>дней подряд</span></div>
      <div class="stat"><b>${today} / ${state.settings.dailyGoal}</b><span>уроков сегодня</span></div>
      <div class="stat"><b>${dueCount}</b><span>ждут повторения</span></div>
      <div class="stat"><b>${learned} / ${items.length}</b><span>фраз выучено</span></div>
    </div>
    <p class="small muted">С первого раза: ${pct}% из ${state.stats.tasks} заданий</p>
    ${curSet ? `<div class="card" style="padding:14px 16px"><div class="label">Текущий набор</div><div>${bidi(curSet.title)}</div><div class="small muted">Пройдено ${cp.seen} из ${cp.total}</div></div>` : ''}
    <button class="primary block" id="start">Начать урок</button>
    <div class="row" style="margin-top:10px">
      <button id="sets">Наборы фраз</button>
      <button id="settings">Настройки</button>
    </div>
    <button class="block" id="reload" style="margin-top:10px">↻ Обновить приложение</button>
    <p class="small muted" style="text-align:center">Версия ${VERSION}</p>
    <p class="small muted" id="gen-status"></p>
  `;
  $('#reload').onclick = hardReload;
  $('#start').onclick = startLesson;
  $('#settings').onclick = renderSettings;
  $('#sets').onclick = renderSets;
  refreshGenStatus();
  maybeGenerate();
}

const makeTask = (phase) => (item) => ({ item, mode: pickMode(item), retry: false, phase });

function startLesson() {
  const { intro, reviews } = buildLesson();
  save();
  lesson = {
    intro, introDone: !intro.length,
    queue: shuffle(reviews).map(makeTask('review')),
    pos: 0, firstTry: 0, total: 0, retried: new Set(),
  };
  if (!lesson.queue.length && !intro.length) {
    app.innerHTML = `<div class="card center"><p>Все фразы пройдены и повторения пока не нужны.</p><p class="small muted">Добавь новый набор или сгенерируй фразы ИИ.</p></div><button class="primary block" id="sets">Наборы фраз</button><button class="block" id="home">На главную</button>`;
    $('#sets').onclick = renderSets;
    $('#home').onclick = renderHome;
    return;
  }
  if (lesson.queue.length && state.settings.previewFirst) renderPreview();
  else renderTask();
}

// Общий лист «русский — иврит» с закрытием колонок.
function renderSheet({ top, title, sub, note, items, allowKnow, hint, button, onGo }) {
  stopListening();
  const known = new Set();
  app.innerHTML = `
    <div class="topbar">
      <span class="small muted">${top}</span>
      <button class="link small" id="exit">Выйти</button>
    </div>
    <h1>${title}</h1>
    ${sub ? `<p class="small muted" style="margin-top:0">${sub}</p>` : ''}
    ${note ? `<div class="banner">${bidi(note)}</div>` : ''}
    <div class="row" style="margin:6px 0 4px">
      <button class="speak" id="hide-ru">Закрыть русский</button>
      <button class="speak" id="hide-he">Закрыть иврит</button>
    </div>
    <p class="small muted" id="peek-hint" hidden>Нажми на строку, чтобы подсмотреть.</p>
    <div class="sheet" id="sheet">
      ${items.map((it, k) => `
        <div class="sheet-row" data-k="${k}">
          <div class="sheet-ru">${esc(it.kind === 'situation' ? `Ситуация: ${it.ru}` : it.ru)}</div>
          ${it.kind === 'transform' ? `<div class="he small-he">${esc(it.src)}</div>` : ''}
          <div class="sheet-he he">${esc(it.he)}</div>
          ${it.note ? `<div class="small muted">${bidi(it.note)}</div>` : ''}
          <div class="sheet-actions">
            <button class="speak" data-say="${esc(it.he)}">▶ Послушать</button>
            <button class="speak" data-say="${esc(it.he)}" data-slow="1">Медленно</button>
            ${allowKnow ? `<button class="speak" data-know="${k}">Уже знаю</button>` : ''}
          </div>
        </div>`).join('')}
    </div>
    <p class="small muted">${hint}</p>
    <button class="primary block" id="go">${button}</button>`;
  bindSpeakButtons();
  $('#exit').onclick = renderHome;
  const sheet = $('#sheet');
  const toggleCol = (cls, btn, label) => {
    const on = sheet.classList.toggle(cls);
    btn.textContent = on ? `Открыть ${label}` : `Закрыть ${label}`;
    $('#peek-hint').hidden = !sheet.classList.contains('hide-ru') && !sheet.classList.contains('hide-he');
  };
  $('#hide-ru').onclick = (e) => toggleCol('hide-ru', e.target, 'русский');
  $('#hide-he').onclick = (e) => toggleCol('hide-he', e.target, 'иврит');
  sheet.querySelectorAll('.sheet-row').forEach((row) => {
    row.onclick = (e) => { if (!e.target.closest('button')) row.classList.toggle('peek'); };
  });
  sheet.querySelectorAll('[data-know]').forEach((b) => {
    b.onclick = () => {
      const k = +b.dataset.know;
      if (known.has(k)) { known.delete(k); b.textContent = 'Уже знаю'; b.closest('.sheet-row').classList.remove('known'); }
      else { known.add(k); b.textContent = 'Отмечено ✓'; b.closest('.sheet-row').classList.add('known'); }
    };
  });
  $('#go').onclick = () => onGo(known);
}

// «Сначала повторить»: список фраз, которые сейчас спросят, — прочитать вслух перед ответами.
function renderPreview() {
  const seen = new Set();
  const items = lesson.queue.slice(lesson.pos).map((t) => t.item).filter((i) => !seen.has(i.id) && seen.add(i.id));
  renderSheet({
    top: 'Повторение · сначала посмотреть',
    title: 'Повтори перед ответом',
    sub: 'Прочитай вслух. Потом спрошу эти фразы по-русски вразброс.',
    items,
    allowKnow: false,
    hint: 'Переключатель «Сначала повторить» на экране задания включает и выключает этот шаг.',
    button: 'Готов, отвечать',
    onGo: () => renderTask(),
  });
}

// Новые фразы: лист «иврит — русский», как на бумаге, потом вспомнить вразброс.
function renderIntro() {
  const items = lesson.intro;
  const set = allSets().find((x) => x.id === items[0].set);
  renderSheet({
    top: lesson.queue.length ? 'Повторение пройдено · теперь новые фразы' : 'Новые фразы',
    title: 'Прочитай и запомни',
    sub: set ? bidi(set.title) : '',
    note: set?.note || '',
    items,
    allowKnow: true,
    hint: 'Дальше покажу русские фразы вразброс, а ты вспомнишь их на иврите.',
    button: 'Запомнил, проверь меня',
    onGo: (known) => {
      const now = Date.now();
      const rest = [];
      items.forEach((it, k) => {
        if (known.has(k)) state.srs[it.id] = { lvl: 3, due: now + INTERVALS[3], lapses: 0, seen: 1, last: now };
        else { state.srs[it.id] = { lvl: 0, due: now, lapses: 0, seen: 0, introduced: now }; rest.push(it); }
      });
      lesson.introDone = true;
      lesson.queue.push(...shuffle(rest).map(makeTask('new')));
      save();
      renderTask();
    },
  });
}

function lessonHeader() {
  const n = lesson.queue.length;
  const t = lesson.queue[lesson.pos];
  const phase = t.retry ? 'ещё раз' : t.phase === 'new' ? 'новые фразы' : 'повторение';
  const bars = lesson.queue.map((_, i) => `<span class="${i < lesson.pos ? 'done' : i === lesson.pos ? 'cur' : ''}"></span>`).join('');
  return `
    <div class="topbar">
      <span class="small muted">${phase} · ${lesson.pos + 1} из ${n}${lesson.introDone ? '' : ' · потом новые'}</span>
      <button class="link small" id="exit">Выйти</button>
    </div>
    <div class="toggles">
      <label class="toggle"><input type="checkbox" id="preview" ${state.settings.previewFirst ? 'checked' : ''}> Сначала повторить</label>
      <label class="toggle"><input type="checkbox" id="quiet" ${state.settings.quiet ? 'checked' : ''}> Вокруг люди</label>
    </div>
    <div class="progress">${bars}</div>`;
}

function bindQuiet() {
  $('#exit').onclick = renderHome;
  $('#preview').onchange = (e) => {
    state.settings.previewFirst = e.target.checked;
    save();
    if (e.target.checked) renderPreview();
  };
  $('#quiet').onchange = (e) => {
    state.settings.quiet = e.target.checked;
    save();
    for (let i = lesson.pos; i < lesson.queue.length; i++) {
      const t = lesson.queue[i];
      if (!t.retry) t.mode = pickMode(t.item);
    }
    renderTask();
  };
}

function renderTask() {
  stopListening();
  if (lesson.pos >= lesson.queue.length) return lesson.introDone ? renderDone() : renderIntro();
  const task = lesson.queue[lesson.pos];
  if (task.mode === 'build') return renderBuild(task);
  return renderProduce(task);
}

function taskLabel(item) {
  if (item.kind === 'situation') return 'Ситуация: что скажешь?';
  if (item.kind === 'transform') return 'Трансформация';
  return 'Как это на иврите?';
}

function next() {
  lesson.pos++;
  renderTask();
}

function finishTask(task, g, answer, corrected) {
  if (!task.retry) {
    lesson.total++;
    state.stats.tasks++;
    if (g === 'good') { lesson.firstTry++; state.stats.firstTry++; }
  }
  grade(task.item.id, g);
  if (g !== 'good' && answer !== null) logMistake(task.item, answer || '(не знаю)', corrected || task.item.he);
  if (g === 'again' && !lesson.retried.has(task.item.id)) {
    lesson.retried.add(task.item.id);
    const canBuild = task.item.kind === 'say' && tokens(task.item.he).length >= 3;
    lesson.queue.push({ item: task.item, mode: canBuild && task.mode === 'produce' ? 'build' : 'produce', retry: true, phase: task.phase });
  }
  save();
}

// ---------- сравнение ответа с эталоном ----------
// Распознавание речи пишет иврит неидеально (буквы ו/י, пунктуация, мелкие искажения),
// поэтому сравниваем не «один в один», а по похожести.
function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const simStr = (a, b) => (!a && !b ? 1 : 1 - lev(a, b) / Math.max(a.length, b.length));
const squash = (s) => norm(s).replace(/\s+/g, '');
const loose = (s) => squash(s).replace(/[וי]/g, '');
function similarity(answer, target) {
  return Math.max(simStr(squash(answer), squash(target)), simStr(loose(answer), loose(target)) - 0.03);
}
function bestMatch(answer, item) {
  let best = { score: 0, target: item.he };
  for (const t of [item.he, ...(item.alt || [])]) {
    const sc = similarity(answer, t);
    if (sc > best.score) best = { score: sc, target: t };
  }
  return best;
}
// Подсветка по словам: в эталоне — пропущенные/искажённые слова, в ответе — лишние/неверные.
function diffWords(answer, target) {
  const a = norm(answer).split(' ').filter(Boolean);
  const tRaw = tokens(target);
  const t = tRaw.map(norm);
  const eq = (x, y) => !y || simStr(x, y) >= 0.7 || simStr(x.replace(/[וי]/g, ''), y.replace(/[וי]/g, '')) >= 0.8;
  const m = a.length, n = t.length;
  const L = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = eq(a[i], t[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const hitA = new Set(), hitT = new Set();
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (eq(a[i], t[j])) { hitA.add(i); hitT.add(j); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  return {
    target: tRaw.map((w, k) => (hitT.has(k) || !t[k] ? esc(w) : `<mark class="miss">${esc(w)}</mark>`)).join(' '),
    answer: a.map((w, k) => (hitA.has(k) ? esc(w) : `<mark class="extra">${esc(w)}</mark>`)).join(' '),
  };
}

// iPhone иногда включает микрофон «вхолостую», если запись запущена не нажатием
// (или сразу после озвучки). Если автозапуск дважды подряд ничего не услышал —
// до конца сессии включаем микрофон только по кнопке.
let autoMicFails = 0;
const autoMicOn = () => state.settings.autoListen && autoMicFails < 2;

const REC_STATUS = {
  audio: 'Микрофон включён — говори',
  speech: 'Слышу тебя…',
  quiet: 'Пауза… сейчас закончу',
  nothing: 'Не слышу. Если ты говоришь — нажми «Стоп» и потом 🎤 ещё раз',
};
const recUiHtml = (id) => `<div id="${id}" class="rec-ui" hidden>
  <div class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
  <span class="rec-status">Включаю микрофон…</span></div>`;
function recIndicator(ui) {
  const status = ui.querySelector('.rec-status');
  return {
    show() { ui.hidden = false; ui.className = 'rec-ui'; status.textContent = 'Включаю микрофон…'; },
    hide() { ui.hidden = true; },
    on(st) {
      status.textContent = REC_STATUS[st] || status.textContent;
      ui.className = `rec-ui ${st === 'speech' ? 'speaking' : ''} ${st === 'nothing' ? 'warn' : ''}`;
    },
  };
}
const MIC_ERR = (e) => (e === 'not-allowed' || e === 'service-not-allowed'
  ? 'Нет доступа к микрофону или распознаванию речи. iPhone: Настройки → Приложения → Safari → Микрофон → «Разрешить»; и Настройки → Siri → включи Siri или диктовку. Или пиши текстом.'
  : `Распознавание не сработало (${e}). Попробуй ещё раз или напиши.`);

// --- «скажи» / ситуация / трансформация ---
// Ответил верно — карточка сама уходит дальше. Ошибся — видишь разницу, слушаешь
// правильный вариант, повторяешь вслух; совпало — дальше.
function renderProduce(task) {
  const { item } = task;
  const voice = SR && !state.settings.quiet;
  app.innerHTML = `
    ${lessonHeader()}
    <div class="card" id="task-card">
      <div class="label">${esc(taskLabel(item))}${task.retry ? ' · ещё раз' : ''}</div>
      <div class="prompt">${esc(item.ru)}</div>
      ${item.kind === 'transform' ? `<div class="he big">${esc(item.src)} <button class="speak" data-say="${esc(item.src)}" aria-label="Озвучить">▶</button></div>` : ''}
      ${item.note ? `<button class="link small" id="hint">Подсказка</button><div id="hint-text" class="small muted" hidden>${bidi(item.note)}</div>` : ''}
      <textarea id="answer" class="he answer-box" dir="rtl" lang="he" placeholder="${voice ? 'Скажи на иврите или напиши' : 'Напиши на иврите'}"></textarea>
      ${recUiHtml('rec-ui')}
      <div id="err" class="error" hidden></div>
      <div id="controls">
        ${voice ? '<button class="primary block mic big-mic" id="mic">🎤 Ответить голосом</button>' : ''}
        <div class="row" style="margin-top:10px">
          <button id="dunno">Не помню</button>
          <button id="check" class="${voice ? '' : 'primary'}">Проверить</button>
        </div>
      </div>
      <div id="fb"></div>
    </div>
    ${!SR ? '<p class="small muted">Совет: включи ивритскую клавиатуру и нажимай на ней микрофон, чтобы диктовать.</p>' : ''}`;
  bindQuiet();
  bindSpeakButtons();
  const card = $('#task-card');
  const alive = () => card.isConnected;
  const ta = $('#answer');
  const err = $('#err');
  const mic = $('#mic');
  let rec = null;
  let locked = false;
  let userStopped = false;
  ta.oninput = () => { err.hidden = true; };
  if ($('#hint')) $('#hint').onclick = () => { $('#hint-text').hidden = false; $('#hint').hidden = true; };

  const listen = (auto) => {
    if (locked) return;
    if (rec) { userStopped = true; mic.textContent = 'Останавливаю…'; stopListening(); return; }
    userStopped = false;
    err.hidden = true;
    mic.classList.remove('nudge');
    const ind = recIndicator($('#rec-ui'));
    ind.show();
    mic.classList.add('rec');
    mic.textContent = '■ Стоп';
    rec = startListening(
      (t) => { ta.value = t; },
      (e) => {
        rec = null;
        ind.hide();
        mic.classList.remove('rec');
        mic.textContent = '🎤 Ответить голосом';
        const text = ta.value.trim();
        if (auto && !userStopped) {
          if (text) autoMicFails = 0;
          else if (!e || e === 'no-speech') {
            autoMicFails++;
            if (autoMicFails === 2) toast('Похоже, на этом телефоне микрофон надёжно включается только по нажатию. Дальше нажимай 🎤.', 7000);
          }
        }
        if (!alive() || locked) return;
        if (e && e !== 'no-speech' && e !== 'aborted') { err.textContent = MIC_ERR(e); err.hidden = false; }
        if (text) return evaluateAnswer(text);
        if (!auto) { err.textContent = 'Ничего не распознал. Нажми «🎤 Ответить голосом» и скажи ещё раз.'; err.hidden = false; }
        else mic.classList.add('nudge');
      },
      (st) => ind.on(st),
    );
  };
  if (mic) mic.onclick = () => listen(false);
  $('#check').onclick = () => {
    if (rec) { $('#check').textContent = 'Дослушиваю…'; stopListening(); return; } // проверка пойдёт по окончании записи
    const text = ta.value.trim();
    if (!text) { err.textContent = 'Скажи или напиши ответ. Не помнишь — нажми «Не помню».'; err.hidden = false; return; }
    evaluateAnswer(text);
  };
  $('#dunno').onclick = () => {
    stopListening();
    lock();
    showResult({ verdict: 'dunno', target: item.he, answer: '' });
  };
  if (voice && autoMicOn()) setTimeout(() => { if (alive() && !locked && !rec) listen(true); }, 350);

  function lock() {
    locked = true;
    ta.readOnly = true;
    $('#controls').hidden = true;
    err.hidden = true;
  }

  async function evaluateAnswer(answer) {
    if (locked) return;
    lock();
    const m = bestMatch(answer, item);
    if (m.score >= 0.85) return showResult({ verdict: 'correct', target: m.target, answer, exact: m.score >= 0.999 });
    if (state.settings.apiKey) {
      $('#fb').innerHTML = '<div class="fb"><span class="spinner"></span> Проверяю…</div>';
      try {
        const { evaluate } = await ai();
        const res = await evaluate(state.settings, item, answer);
        if (!alive()) return;
        return showResult({ verdict: res.verdict, target: res.natural || item.he, answer, explanation: res.explanation });
      } catch (e) {
        if (!alive()) return;
        return showResult({ verdict: m.score >= 0.6 ? 'minor' : 'wrong', target: m.target, answer, explanation: `ИИ недоступен (${e.message || e}), сравнил сам.` });
      }
    }
    showResult({ verdict: m.score >= 0.6 ? 'minor' : 'wrong', target: m.target, answer });
  }

  function showResult(r) {
    const fb = $('#fb');
    let finished = false;
    const leave = (g) => {
      if (finished || !alive()) return;
      finished = true;
      stopListening();
      finishTask(task, g, g === 'good' ? null : (r.answer || '(не помню)'), r.target);
      next();
    };
    if (r.verdict === 'correct') {
      card.classList.add('flash-ok');
      fb.innerHTML = `<div class="fb">
        <span class="badge ok">✓ Верно</span>
        ${r.exact ? '' : `<div class="small muted" style="margin-top:8px">Эталон</div><div class="he">${esc(r.target)}</div>`}
        ${r.explanation ? `<p class="small">${esc(r.explanation)}</p>` : ''}
        <button class="block" id="next" style="margin-top:10px">Дальше</button></div>`;
      $('#next').onclick = () => leave('good');
      setTimeout(() => leave('good'), r.exact && !r.explanation ? 900 : 2000);
      return;
    }
    const d = r.answer ? diffWords(r.answer, r.target) : null;
    const [cls, label, g] = { minor: ['warn', 'Почти', 'hard'], wrong: ['bad', 'Неверно', 'again'], dunno: ['bad', 'Правильный ответ', 'again'] }[r.verdict] || ['bad', 'Неверно', 'again'];
    card.classList.add(g === 'hard' ? 'flash-warn' : 'flash-bad');
    fb.innerHTML = `<div class="fb">
      <span class="badge ${cls}">${label}</span>
      ${d ? `<div class="label" style="margin-top:10px">Ты сказал</div><div class="he">${d.answer}</div>` : ''}
      ${r.explanation ? `<p class="small">${esc(r.explanation)}</p>` : ''}
      ${d ? '<div class="label" style="margin-top:10px">Правильно</div>' : ''}
      <div class="he">${d ? d.target : esc(r.target)}</div>
      <div style="margin-top:6px">${speakBtns(r.target)}</div>
      <div id="rep"></div>
      ${r.answer ? '<button class="link small" id="accept">Я сказал правильно, засчитать</button>' : ''}
    </div>`;
    bindSpeakButtons();
    if ($('#accept')) $('#accept').onclick = () => leave('good');
    repeatStep($('#rep'), r.target, () => leave(g), alive);
  }
}

// Повтор вслух после ошибки: сначала озвучка правильного варианта, потом микрофон включается сам.
function repeatStep(box, target, onDone, alive) {
  const voice = SR && !state.settings.quiet;
  box.innerHTML = `
    <p class="small" style="margin:12px 0 6px"><b>${voice ? 'Послушай и нажми 🎤 — повтори вслух' : 'Прочитай правильный вариант про себя'}</b></p>
    ${voice ? `<button class="primary block mic big-mic" id="rep-mic">🎤 Повторить</button>${recUiHtml('rep-ui')}<div id="rep-res" class="small" style="margin-top:6px"></div>` : ''}
    <button class="block" id="rep-next" style="margin-top:8px">${voice ? 'Пропустить, дальше' : 'Дальше'}</button>`;
  $('#rep-next').onclick = onDone;
  if (!voice) return;
  const mic = $('#rep-mic');
  const res = $('#rep-res');
  let rec = null;
  let tries = 0;
  let passed = false;
  const listen = () => {
    if (passed) return;
    if (rec) { stopListening(); return; }
    mic.classList.remove('nudge');
    const ind = recIndicator($('#rep-ui'));
    ind.show();
    mic.classList.add('rec');
    mic.textContent = '■ Стоп';
    let heard = '';
    rec = startListening(
      (t) => { heard = t; res.innerHTML = `<span class="he" style="font-size:18px">${esc(t)}</span>`; },
      (e) => {
        rec = null;
        ind.hide();
        mic.classList.remove('rec');
        mic.textContent = '🎤 Ещё раз';
        if (!alive()) return;
        if (!heard) { res.textContent = e && e !== 'no-speech' && e !== 'aborted' ? MIC_ERR(e) : 'Ничего не распознал. Нажми «🎤 Ещё раз» и повтори.'; mic.classList.add('nudge'); return; }
        if (similarity(heard, target) >= 0.8) {
          passed = true;
          mic.disabled = true;
          res.innerHTML = '<span class="badge ok">✓ Отлично</span>';
          setTimeout(onDone, 800);
          return;
        }
        tries++;
        res.innerHTML = `Услышал: <span class="he" style="font-size:18px">${diffWords(heard, target).answer}</span><br>Скажи ещё раз${tries >= 2 ? ' или иди дальше' : ''}.`;
        if (tries >= 2) $('#rep-next').textContent = 'Дальше';
      },
      (st) => ind.on(st),
    );
  };
  mic.onclick = listen;
  // Микрофон сразу после озвучки на iPhone часто «глохнет», поэтому повтор — по нажатию.
  speak(target, 0.9, false, (st) => {
    if ((st === 'end' || st === 'silent' || st.startsWith('error')) && alive() && !rec && !passed) mic.classList.add('nudge');
  });
}

function bindSpeakButtons() {
  document.querySelectorAll('[data-say]').forEach((b) => {
    b.onclick = () => speak(b.dataset.say, b.dataset.slow ? 0.6 : 0.95, true);
  });
}

function speakBtns(text) {
  return `<span class="row" style="flex:0 0 auto;gap:6px;display:inline-flex">
    <button class="speak" data-say="${esc(text)}">▶ Послушать</button>
    <button class="speak" data-say="${esc(text)}" data-slow="1">Медленно</button></span>`;
}

// После ошибки фразу нужно повторить вслух (shadowing).
function showRepeat(target) {
  const box = $('#repeat') || $('#fb');
  const quiet = state.settings.quiet;
  box.insertAdjacentHTML('beforeend', `
    <p class="small"><b>Повтори вслух правильный вариант</b>, чтобы он отложился.</p>
    ${SR && !quiet ? '<button id="shadow" class="block">Повторить в микрофон</button><div id="shadow-res" class="small muted"></div>' : ''}
    <button class="primary block" id="next">${quiet ? 'Прочитал про себя, дальше' : 'Повторил, дальше'}</button>`);
  if (!quiet) speak(target);
  $('#next').onclick = next;
  const sh = $('#shadow');
  if (sh) {
    let listening = false;
    sh.onclick = () => {
      if (listening) { stopListening(); return; }
      listening = true;
      sh.classList.add('rec');
      sh.textContent = 'Слушаю… (стоп)';
      let heard = '';
      startListening((t) => { heard = t; }, () => {
        listening = false;
        sh.classList.remove('rec');
        sh.textContent = 'Повторить в микрофон';
        const ok = norm(heard) === norm(target);
        $('#shadow-res').innerHTML = heard
          ? `${ok ? '<span class="badge ok">Отлично</span>' : 'Услышал:'} <span class="he" style="font-size:18px">${esc(heard)}</span>`
          : 'Ничего не услышал, попробуй ещё.';
      });
    };
  }
}

// --- собери фразу ---
function renderBuild(task) {
  const { item } = task;
  const words = tokens(item.he);
  const pool = shuffle(words.map((w, i) => ({ w, i })));
  const chosen = [];
  app.innerHTML = `
    ${lessonHeader()}
    <div class="card">
      <div class="label">Собери фразу${task.retry ? ' · ещё раз' : ''}</div>
      <div class="prompt">${esc(item.ru)}</div>
      <div class="answer-line"><div class="tiles" id="chosen"></div></div>
      <div class="tiles" id="pool"></div>
      <div id="fb"></div>
    </div>`;
  bindQuiet();
  const draw = () => {
    $('#chosen').innerHTML = chosen.map((t, k) => `<button class="tile" data-c="${k}">${esc(t.w)}</button>`).join('');
    $('#pool').innerHTML = pool.map((t, k) => `<button class="tile" data-p="${k}">${esc(t.w)}</button>`).join('');
    document.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { chosen.push(...pool.splice(+b.dataset.p, 1)); draw(); if (!pool.length) done(); }; });
    document.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { pool.push(...chosen.splice(+b.dataset.c, 1)); draw(); }; });
  };
  const done = () => {
    const ans = chosen.map((t) => t.w).join(' ');
    const ok = [item.he, ...(item.alt || [])].some((x) => norm(x) === norm(ans));
    document.querySelectorAll('.tile').forEach((b) => { b.disabled = true; });
    if (ok) {
      finishTask(task, 'good', null);
      $('#fb').innerHTML = `<div class="fb"><span class="badge ok">Верно</span><div style="margin-top:6px">${speakBtns(item.he)}</div>
        <p class="small">${state.settings.quiet ? 'Прочитай фразу про себя.' : 'Скажи фразу вслух целиком.'}</p>
        <button class="primary block" id="next">Дальше</button></div>`;
      if (!state.settings.quiet) speak(item.he);
      bindSpeakButtons();
      $('#next').onclick = next;
    } else {
      $('#fb').innerHTML = `<div class="fb"><span class="badge bad">Не так</span>
        <div class="label" style="margin-top:10px">Правильно</div><div class="he">${esc(item.he)}</div>
        <div style="margin-top:6px">${speakBtns(item.he)}</div>
        <button class="link small" id="accept">Мой порядок тоже верный, засчитать</button>
        <div id="repeat"></div></div>`;
      bindSpeakButtons();
      finishTask(task, 'again', ans, item.he);
      $('#accept').onclick = () => {
        state.srs[item.id].lvl = 2;
        state.srs[item.id].due = Date.now() + DAY;
        state.srs[item.id].lapses = Math.max(0, state.srs[item.id].lapses - 1);
        lesson.queue = lesson.queue.filter((t, k) => k <= lesson.pos || t.item.id !== item.id);
        save();
        next();
      };
      showRepeat(item.he);
    }
  };
  draw();
}

// --- финиш ---
function renderDone() {
  stopListening();
  const k = dayKey();
  state.stats.days[k] = (state.stats.days[k] || 0) + 1;
  state.stats.lessons++;
  save();
  const from = params.get('from');
  const target = from && SCHEMES[from];
  const doneUrl = target
    ? `shortcuts://run-shortcut?name=${encodeURIComponent(state.settings.doneShortcut)}&input=text&text=${encodeURIComponent(target[1])}`
    : null;
  const today = state.stats.days[k];
  app.innerHTML = `
    <div class="card center">
      <div class="label">Урок пройден</div>
      <div class="huge">${lesson.firstTry} / ${lesson.total}</div>
      <p class="muted">с первого раза</p>
      <p>Серия: <b>${streak()}</b> дн. · Сегодня: <b>${today} / ${state.settings.dailyGoal}</b></p>
    </div>
    ${doneUrl ? `<a class="btn primary block" href="${esc(doneUrl)}" id="back">Готово, вернуться в ${esc(target[0])}</a>` : ''}
    <button class="block ${doneUrl ? '' : 'primary'}" id="more">Ещё урок</button>
    <button class="block" id="home">На главную</button>
  `;
  $('#more').onclick = startLesson;
  $('#home').onclick = () => { history.replaceState(null, '', location.pathname); params.delete('from'); renderHome(); };
  maybeGenerate();
}

// ---------- наборы ----------
function renderSets() {
  stopListening();
  const active = state.settings.activeSet;
  app.innerHTML = `
    <div class="topbar"><h1>Наборы фраз</h1><button id="back">Назад</button></div>
    <p class="small muted">Новые фразы берутся из выбранного набора, потом из следующих.</p>
    <div id="set-list">
      ${allSets().map((x) => {
        const p = setProgress(x.id);
        return `<button class="opt set-opt ${x.id === active ? 'ok' : ''}" data-set="${esc(x.id)}">
          <span><b>${bidi(x.title)}</b><br><span class="small muted">пройдено ${p.seen} из ${p.total} · выучено ${p.learned}</span></span></button>`;
      }).join('')}
    </div>

    <h2>Свой набор</h2>
    <p class="small">Сфотографируй лист с фразами или вставь фразы по одной в строке:</p>
    <ul class="small muted" style="padding-left:18px;margin:4px 0">
      <li>«иврит — русский»: добавлю как есть, ключ не нужен;</li>
      <li>только по-русски (или по-английски): ИИ переведёт на разговорный иврит.</li>
    </ul>
    <div class="field"><input id="set-name" placeholder="Название, например «Прошедшее время»"></div>
    <label class="btn block" style="margin-top:0">Сфотографировать или выбрать фото
      <input id="set-photo" type="file" accept="image/*" hidden></label>
    <textarea id="set-text" style="margin-top:10px;min-height:120px" placeholder="Вчера я был дома.&#10;Где ты был в пятницу?&#10;הם היו פה — Они были здесь"></textarea>
    <button class="primary block" id="set-add">Добавить набор</button>
    <div id="set-msg" class="small" style="margin-top:8px"></div>`;
  $('#back').onclick = renderHome;
  document.querySelectorAll('[data-set]').forEach((b) => {
    b.onclick = () => { state.settings.activeSet = b.dataset.set; save(); renderHome(); };
  });
  const msg = (t, err) => { $('#set-msg').innerHTML = t; $('#set-msg').className = `small${err ? ' error' : ''}`; };
  $('#set-add').onclick = async () => {
    const lines = $('#set-text').value.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return msg('Вставь хотя бы одну фразу или выбери фото.', true);
    const HE = /[\u0590-\u05FF]/;
    const pairs = [];
    const toTranslate = [];
    for (const l of lines) {
      if (HE.test(l)) {
        const parts = l.split(/\s+[—–-]\s+|\t|\s+\|\s+/).map((x) => x.trim()).filter(Boolean);
        const he = parts.filter((x) => HE.test(x)).join(' — ');
        const ru = parts.filter((x) => !HE.test(x)).join(' — ');
        if (he && ru) pairs.push({ he, ru, alt: [], note: '' });
        else toTranslate.push(l);
      } else toTranslate.push(l);
    }
    let skipped = 0;
    if (toTranslate.length && !state.settings.apiKey) {
      if (!pairs.length) return msg('Чтобы перевести фразы без иврита, нужен ключ Claude API в настройках. Или пиши строки в формате «иврит — русский».', true);
      skipped = toTranslate.length;
      toTranslate.length = 0;
    }
    $('#set-add').disabled = true;
    try {
      if (toTranslate.length) {
        msg('<span class="spinner"></span> Перевожу на иврит…');
        const { translateLines } = await ai();
        pairs.push(...await translateLines(state.settings, toTranslate));
      }
      addCustomSet($('#set-name').value.trim(), pairs, skipped);
    } catch (e) {
      msg(`Не получилось: ${esc(e.message || e)}`, true);
    } finally {
      $('#set-add').disabled = false;
    }
  };
  $('#set-photo').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!state.settings.apiKey) return msg('Чтобы прочитать фото, нужен ключ Claude API в настройках.', true);
    msg('<span class="spinner"></span> Читаю лист и перевожу на иврит… (до минуты)');
    try {
      const data = await imageToJpegBase64(file, 1600);
      const { extractFromImage } = await ai();
      const pairs = await extractFromImage(state.settings, data);
      if (!pairs.length) return msg('На фото не нашлось фраз.', true);
      addCustomSet($('#set-name').value.trim(), pairs);
    } catch (err) {
      msg(`Не получилось: ${esc(err.message || err)}`, true);
    }
  };

  function addCustomSet(name, pairs, skipped = 0) {
    const id = `u${Date.now()}`;
    const ids = new Set(allItems().map((i) => i.id));
    let added = 0;
    for (const p of pairs) {
      if (!p.he || !p.ru) continue;
      const iid = makeId('say', p.he);
      if (ids.has(iid)) continue;
      ids.add(iid);
      state.custom.push({ id: iid, kind: 'say', topic: 'talk', set: id, ru: p.ru, he: p.he, alt: p.alt || [], note: p.note || '' });
      added++;
    }
    if (!added) return msg(`Эти фразы уже есть в базе.${skipped ? ` Строк без иврита пропущено: ${skipped} (для перевода нужен ключ API).` : ''}`, true);
    state.customSets.unshift({ id, title: name || `Мой набор ${state.customSets.length + 1}`, note: '' });
    state.settings.activeSet = id;
    save();
    renderSets();
    msg(`Набор добавлен, фраз в нём: ${added}. Он стал текущим, начни урок.${skipped ? ` Строк без иврита пропущено: ${skipped} (для перевода нужен ключ API).` : ''}`);
  }
}

// Уменьшаем фото перед отправкой: дешевле и быстрее.
function imageToJpegBase64(file, maxSide) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
    };
    img.onerror = () => reject(new Error('не удалось открыть изображение'));
    img.src = URL.createObjectURL(file);
  });
}

// ---------- настройки ----------
function renderSettings() {
  stopListening();
  const s = state.settings;
  const base = location.origin + location.pathname;
  const customCount = state.custom.filter((c) => !c.set || c.set === "ai").length;
  app.innerHTML = `
    <div class="topbar"><h1>Настройки</h1><button id="back">Назад</button></div>

    <h2>Claude API</h2>
    <div class="field">
      <label for="key">API-ключ (хранится только на этом телефоне)</label>
      <input id="key" type="password" autocomplete="off" placeholder="sk-ant-..." value="${esc(s.apiKey)}">
    </div>
    <div class="field">
      <label for="model">Модель</label>
      <select id="model">${Object.entries({
        'claude-opus-5-5': 'Claude Opus 5.5 — лучшее качество',
        'claude-sonnet-5-5': 'Claude Sonnet 5.5 — дешевле',
        'claude-haiku-5-5': 'Claude Haiku 5.5 — самый дешёвый',
      }).map(([v, l]) => `<option value="${v}" ${s.model === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    </div>
    <button id="gen" class="block">Сгенерировать 12 новых фраз сейчас</button>
    <p class="small muted" id="gen-status"></p>
    <p class="small muted">Сгенерировано ИИ: ${customCount} карточек.</p>

    <h2>Уроки</h2>
    <div class="field"><label for="newper">Новых фраз за урок</label>
      <select id="newper">${[3, 4, 5, 6, 8, 10].map((n) => `<option ${s.newPerLesson === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="field"><label for="per">Старых фраз на повторение за урок</label>
      <select id="per">${[2, 3, 4, 5, 7].map((n) => `<option ${s.perLesson === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="field"><label for="goal">Цель: уроков в день</label>
      <select id="goal">${[3, 4, 5, 6, 8, 10].map((n) => `<option ${s.dailyGoal === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <label class="toggle field"><input type="checkbox" id="autostart" ${s.autoStart ? 'checked' : ''}> При открытии сразу начинать урок</label>
    <label class="toggle field"><input type="checkbox" id="autolisten" ${s.autoListen ? 'checked' : ''}> Микрофон включается сам (ответил — следующая фраза)</label>
    <label class="toggle field"><input type="checkbox" id="previewfirst" ${s.previewFirst ? 'checked' : ''}> Перед ответами показывать список фраз («Сначала повторить»)</label>
    <div class="field"><label for="gender">Я говорю о себе в роде</label>
      <select id="gender"><option value="m" ${s.gender === 'm' ? 'selected' : ''}>мужском</option><option value="f" ${s.gender === 'f' ? 'selected' : ''}>женском</option></select></div>

    <h2>Звук и микрофон</h2>
    <div class="field"><label for="voice">Голос для иврита</label>
      <select id="voice"></select>
      <div class="small muted" id="voice-note"></div></div>
    <button id="sound-test" class="block">Проверить звук</button>
    <div id="sound-res" class="small" style="margin-top:8px"></div>

    <h2>Связка с iPhone</h2>
    <p class="small">Ссылки для автоматизаций в приложении «Команды» (инструкция в README). Название команды, которая отмечает урок и возвращает в приложение:</p>
    <div class="field"><input id="done-name" value="${esc(s.doneShortcut)}"></div>
    <p class="small muted">Открыть урок по расписанию:</p>
    <div class="copy"><code>${esc(base)}?auto=1</code><button data-copy="${esc(base)}?auto=1">Копировать</button></div>
    <p class="small muted">Открыть урок перед приложением:</p>
    ${Object.entries(SCHEMES).map(([k, [name]]) => `<div class="copy"><code>${esc(base)}?from=${k}</code><button data-copy="${esc(base)}?from=${k}">${esc(name)}</button></div>`).join('')}

    <h2>Данные</h2>
    <p class="small muted">Прогресс хранится в Safari на этом телефоне. Время от времени делай резервную копию.</p>
    <div class="row">
      <button id="export">Скопировать бэкап</button>
      <button id="import">Восстановить</button>
    </div>
    <textarea id="backup" class="mono" style="margin-top:10px;min-height:80px" placeholder="Сюда вставь бэкап для восстановления" hidden></textarea>
    <div id="data-msg" class="small muted"></div>
    <button id="reset" class="block" style="color:var(--bad)">Сбросить весь прогресс</button>
    <button class="block" id="reload" style="margin-top:16px">↻ Обновить приложение</button>
    <p class="small muted" style="text-align:center">Версия ${VERSION}</p>
  `;
  refreshGenStatus();
  const persist = () => {
    s.apiKey = $('#key').value.trim();
    s.model = $('#model').value;
    s.perLesson = +$('#per').value;
    s.newPerLesson = +$('#newper').value;
    s.dailyGoal = +$('#goal').value;
    s.gender = $('#gender').value;
    s.autoStart = $('#autostart').checked;
    s.previewFirst = $('#previewfirst').checked;
    s.autoListen = $('#autolisten').checked;
    s.voice = $('#voice').value;
    loadVoices();
    s.doneShortcut = $('#done-name').value.trim() || 'Иврит готово';
    save();
  };
  ['#key', '#model', '#per', '#newper', '#goal', '#gender', '#voice', '#autostart', '#previewfirst', '#autolisten', '#done-name'].forEach((sel) => { $(sel).onchange = persist; });
  const fillVoices = () => {
    const sel = $('#voice');
    if (!sel) return;
    const vs = loadVoices().filter((v) => /^(he|iw)/i.test(v.lang || '') || /carmit/i.test(v.name));
    sel.innerHTML = vs.length
      ? vs.map((v) => `<option value="${esc(v.voiceURI)}" ${heVoice && v.voiceURI === heVoice.voiceURI ? 'selected' : ''}>${esc(v.name)}</option>`).join('')
      : '<option value="">не найден</option>';
    $('#voice-note').textContent = vs.length < 2
      ? 'Другие голоса появятся здесь, если скачать их в настройках iPhone: Универсальный доступ → Чтение вслух → Голоса → Иврит.'
      : '';
  };
  fillVoices();
  if (TTS) speechSynthesis.addEventListener?.('voiceschanged', fillVoices);
  $('#voice').addEventListener('change', () => speak('שלום, מה שלומך?', 0.95, true));
  $('#back').onclick = () => { persist(); renderHome(); };
  $('#reload').onclick = () => { persist(); hardReload(); };
  $('#gen').onclick = () => {
    persist();
    if (!s.apiKey) { genStatus = 'Сначала введи API-ключ.'; refreshGenStatus(); return; }
    maybeGenerate(true);
  };
  $('#sound-test').onclick = () => {
    const vs = loadVoices();
    const lines = [
      `Озвучка: ${TTS ? 'поддерживается' : 'не поддерживается этим браузером'}`,
      `Голосов в системе: ${vs.length}`,
      `Голос для иврита: ${heVoice ? `${heVoice.name} (${heVoice.lang})` : 'не найден'}`,
      `Распознавание речи: ${SR ? 'поддерживается' : 'не поддерживается'}`,
    ];
    $('#sound-res').innerHTML = lines.map(esc).join('<br>')
      + (heVoice ? '<br>Сейчас должна прозвучать фраза «שלום, מה שלומך?».' : `<br><span class="error">${esc(VOICE_HINT)}</span>`)
      + '<br><b>Ход озвучки:</b> <span id="sound-log">отправлено…</span>';
    const names = { start: 'началась', end: 'закончилась', retry: 'не началась, пробую ещё раз', silent: 'так и не началась' };
    speak('שלום, מה שלומך?', 0.95, true, (st) => {
      const el = $('#sound-log');
      if (el) el.textContent += ` → ${names[st] || st.replace('error:', 'ошибка ')}`;
    });
  };
  document.querySelectorAll('[data-copy]').forEach((b) => {
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Скопировано'; } catch { b.textContent = 'Не вышло'; }
    };
  });
  $('#export').onclick = async () => {
    const data = JSON.stringify({ ...state, settings: { ...state.settings, apiKey: '' } });
    try { await navigator.clipboard.writeText(data); $('#data-msg').textContent = 'Бэкап скопирован. Сохрани его в Заметки (ключ API в него не входит).'; }
    catch { $('#backup').hidden = false; $('#backup').value = data; $('#data-msg').textContent = 'Скопируй текст из поля вручную.'; }
  };
  $('#import').onclick = () => {
    const ta = $('#backup');
    if (ta.hidden || !ta.value.trim()) { ta.hidden = false; ta.value = ''; $('#data-msg').textContent = 'Вставь бэкап в поле и нажми «Восстановить» ещё раз.'; return; }
    try {
      const data = JSON.parse(ta.value);
      if (!data.srs || !data.stats) throw new Error('не похоже на бэкап');
      const key = state.settings.apiKey;
      state = { ...structuredClone(DEFAULT_STATE), ...data, settings: { ...DEFAULT_STATE.settings, ...data.settings, apiKey: key } };
      save();
      $('#data-msg').textContent = 'Восстановлено.';
    } catch (e) { $('#data-msg').textContent = `Ошибка: ${e.message}`; }
  };
  $('#reset').onclick = () => {
    if (!confirm('Удалить весь прогресс и сгенерированные фразы? Это нельзя отменить.')) return;
    const keep = state.settings;
    state = { ...structuredClone(DEFAULT_STATE), settings: keep };
    save();
    renderHome();
  };
}

// ---------- обновление ----------
// Safari держит старые файлы в кэше до 10 минут. Сверяемся с version.json и, если вышла
// новая версия, перекачиваем файлы мимо кэша и перезагружаемся (один раз за сессию).
async function checkUpdate() {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    const { version } = await r.json();
    if (!version || version === VERSION || sessionStorage.getItem('ivrit.upd') === version) return;
    sessionStorage.setItem('ivrit.upd', version);
    await hardReload();
  } catch { /* нет сети — работаем на том, что есть */ }
}
// Перекачать все файлы мимо кэша и открыть приложение заново.
async function hardReload() {
  stopListening();
  app.innerHTML = '<div class="card center"><span class="spinner"></span> Загружаю новую версию…</div>';
  await Promise.all(['./', 'index.html', 'app.js', 'style.css', 'content.js', 'ai.js', 'manifest.webmanifest']
    .map((f) => fetch(f, { cache: 'reload' }).catch(() => null)));
  try { if ('caches' in window) for (const k of await caches.keys()) await caches.delete(k); } catch { /* ignore */ }
  location.replace(`${location.pathname}?r=${Date.now()}`);
}
if (params.has('r')) history.replaceState(null, '', location.pathname);
checkUpdate();

// ---------- старт ----------
if (params.get('from') || params.get('auto') || state.settings.autoStart) startLesson();
else renderHome();

window.__ivrit = { state: () => state, topics: TOPICS };
