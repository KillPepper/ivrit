import { BASE_ITEMS, TOPICS, makeId } from './content.js';

// ---------- состояние ----------
const KEY = 'ivrit.v1';
const DEFAULT_STATE = {
  srs: {},
  custom: [],
  mistakes: [],
  stats: { days: {}, lessons: 0, tasks: 0, firstTry: 0 },
  gen: { last: 0 },
  settings: {
    apiKey: '',
    model: 'claude-opus-5-5',
    perLesson: 4,
    dailyGoal: 5,
    quiet: false,
    gender: 'm',
    doneShortcut: 'Иврит готово',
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

const allItems = () => [...BASE_ITEMS, ...state.custom];

// ---------- утилиты ----------
const $ = (sel) => document.querySelector(sel);
const app = $('#app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s) => String(s || '')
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
const TTS = 'speechSynthesis' in window;
let heVoice = null;
let currentUtter = null; // держим ссылку, иначе Safari может «потерять» фразу
function loadVoices() {
  if (!TTS) return [];
  const vs = speechSynthesis.getVoices();
  heVoice = vs.find((v) => /^he/i.test(v.lang || '')) || vs.find((v) => /carmit/i.test(v.name)) || null;
  return vs;
}
if (TTS) {
  loadVoices();
  speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
  // iOS разрешает озвучку только после касания: «разблокируем» её первым тапом.
  document.addEventListener('pointerdown', () => {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  }, { once: true });
}

const VOICE_HINT = 'Не найден голос для иврита. iPhone: Настройки → Универсальный доступ → Устн. контент → Голоса → Иврит → скачай «Carmit». Mac: Системные настройки → Универсальный доступ → Устный контент → Системный голос → Управлять голосами → Иврит. Потом перезагрузи страницу.';

function toast(msg, ms = 6000) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.onclick = () => el.remove(); document.body.append(el); }
  el.textContent = msg;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.remove(), ms);
}

function speak(text, rate = 0.95, fromTap = false) {
  if (!TTS) { if (fromTap) toast('Этот браузер не умеет озвучивать текст.'); return; }
  loadVoices();
  if (!heVoice && fromTap) toast(VOICE_HINT, 12000);
  const go = () => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'he-IL';
    if (heVoice) u.voice = heVoice;
    u.rate = rate;
    u.onerror = (e) => { if (fromTap && e.error !== 'interrupted' && e.error !== 'canceled') toast(`Озвучка не сработала (${e.error}).`); };
    currentUtter = u;
    speechSynthesis.speak(u);
  };
  // В Safari speak() сразу после cancel() часто молча игнорируется — даём паузу.
  if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); setTimeout(go, 150); }
  else go();
}

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let activeRec = null;
function startListening(onText, onEnd) {
  if (!SR) return null;
  const r = new SR();
  r.lang = 'he-IL';
  r.interimResults = true;
  r.continuous = false;
  r.maxAlternatives = 1;
  let lastErr = null;
  r.onresult = (e) => {
    let t = '';
    for (const res of e.results) t += res[0].transcript;
    onText(t);
  };
  r.onerror = (e) => { lastErr = e.error || 'error'; };
  r.onend = () => onEnd(lastErr);
  r.start();
  activeRec = r;
  return r;
}
function stopListening() {
  if (activeRec) { try { activeRec.stop(); } catch { /* уже остановлено */ } activeRec = null; }
}

// ---------- интервальное повторение ----------
const MIN = 60e3, DAY = 864e5;
const INTERVALS = [0, 10 * MIN, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY, 60 * DAY, 120 * DAY];

function grade(id, g) {
  const r = state.srs[id] || { lvl: 0, due: 0, lapses: 0, seen: 0 };
  const first = r.seen === 0;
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

function pickMode(item) {
  const quiet = state.settings.quiet;
  if (item.kind !== 'say') return 'produce';
  const canBuild = tokens(item.he).length >= 3;
  const r = Math.random();
  if (quiet) {
    if (canBuild && r < 0.5) return 'build';
    return r < 0.8 ? 'listen' : 'produce';
  }
  if (r < 0.6) return 'produce';
  if (r < 0.8 && canBuild) return 'build';
  return 'listen';
}

function buildLesson(n) {
  const now = Date.now();
  const items = allItems();
  const due = items
    .filter((i) => state.srs[i.id] && state.srs[i.id].due <= now)
    .sort((a, b) => (state.srs[b.id].lapses - state.srs[a.id].lapses) || (state.srs[a.id].due - state.srs[b.id].due));
  const fresh = shuffle(items.filter((i) => !state.srs[i.id]));
  const picked = [];
  const minNew = due.length >= n ? 1 : n;
  for (const i of due) { if (picked.length >= n - 1) break; picked.push(i); }
  let newCount = 0;
  for (const i of fresh) {
    if (picked.length >= n || newCount >= minNew) break;
    picked.push(i); newCount++;
  }
  if (picked.length < n) {
    const upcoming = items
      .filter((i) => state.srs[i.id] && !picked.includes(i))
      .sort((a, b) => state.srs[a.id].due - state.srs[b.id].due);
    for (const i of upcoming) { if (picked.length >= n) break; picked.push(i); }
  }
  return shuffle(picked).map((item) => ({ item, mode: pickMode(item), retry: false }));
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
      state.custom.push({ id, kind: it.kind, topic: it.topic, ru: it.ru, src: it.src || '', he: it.he, alt: it.alt || [], note: it.note || '', ai: true });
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
    <button class="primary block" id="start">Начать урок</button>
    <div class="row" style="margin-top:10px">
      <button id="settings">Настройки</button>
    </div>
    <p class="small muted" id="gen-status"></p>
  `;
  $('#start').onclick = startLesson;
  $('#settings').onclick = renderSettings;
  refreshGenStatus();
  maybeGenerate();
}

function startLesson() {
  lesson = { queue: buildLesson(state.settings.perLesson), pos: 0, firstTry: 0, total: 0, retried: new Set() };
  renderTask();
}

function lessonHeader() {
  const n = lesson.queue.length;
  const bars = lesson.queue.map((_, i) => `<span class="${i < lesson.pos ? 'done' : i === lesson.pos ? 'cur' : ''}"></span>`).join('');
  return `
    <div class="topbar">
      <span class="small muted">Задание ${lesson.pos + 1} из ${n}</span>
      <label class="toggle"><input type="checkbox" id="quiet" ${state.settings.quiet ? 'checked' : ''}> Вокруг люди</label>
    </div>
    <div class="progress">${bars}</div>`;
}

function bindQuiet() {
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
  if (lesson.pos >= lesson.queue.length) return renderDone();
  const task = lesson.queue[lesson.pos];
  if (task.mode === 'build') return renderBuild(task);
  if (task.mode === 'listen') return renderListen(task);
  return renderProduce(task);
}

function taskLabel(item) {
  if (item.kind === 'situation') return 'Ситуация: что скажешь?';
  if (item.kind === 'transform') return 'Трансформация';
  return 'Скажи на иврите';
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
    lesson.queue.push({ item: task.item, mode: canBuild && task.mode === 'produce' ? 'build' : 'produce', retry: true });
  }
  save();
}

// --- «скажи» / ситуация / трансформация ---
function renderProduce(task) {
  const { item } = task;
  const quiet = state.settings.quiet;
  app.innerHTML = `
    ${lessonHeader()}
    <div class="card">
      <div class="label">${esc(taskLabel(item))}${task.retry ? ' · ещё раз' : ''}</div>
      <div class="prompt">${esc(item.ru)}</div>
      ${item.kind === 'transform' ? `<div class="he big">${esc(item.src)} <button class="speak" data-say="${esc(item.src)}" aria-label="Озвучить">▶</button></div>` : ''}
      ${item.note ? `<button class="link small" id="hint">Подсказка</button><div id="hint-text" class="small muted" hidden>${esc(item.note)}</div>` : ''}
      <div style="margin-top:12px">
        <textarea id="answer" class="he" dir="rtl" lang="he" placeholder="${SR && !quiet ? 'Скажи или напиши на иврите' : 'Напиши на иврите'}"></textarea>
        <div id="err" class="error" hidden></div>
        <div id="mic-hint" class="small muted" hidden>Проверь, что распозналось: если не то, исправь текст или скажи ещё раз. Потом нажми «Проверить».</div>
      </div>
      <div class="row" style="margin-top:10px">
        ${SR ? `<button id="mic" class="mic ${quiet ? '' : 'primary'}">Говорить</button>` : ''}
        <button id="check" class="${SR && !quiet ? '' : 'primary'}">Проверить</button>
      </div>
      <button class="link small" id="dunno">Не знаю, показать ответ</button>
      <div id="fb"></div>
    </div>
    ${!SR ? '<p class="small muted">Совет: включи ивритскую клавиатуру и нажимай на ней микрофон, чтобы диктовать.</p>' : ''}
  `;
  bindQuiet();
  bindSpeakButtons();
  const ta = $('#answer');
  const err = $('#err');
  ta.oninput = () => { err.hidden = true; };
  if ($('#hint')) $('#hint').onclick = () => { $('#hint-text').hidden = false; $('#hint').hidden = true; };
  if ($('#mic')) {
    const mic = $('#mic');
    let rec = null;
    mic.onclick = () => {
      if (rec) { stopListening(); return; }
      err.hidden = true;
      mic.classList.add('rec');
      mic.textContent = 'Слушаю… (стоп)';
      rec = startListening(
        (t) => { ta.value = t; },
        (e) => {
          rec = null;
          activeRec = null;
          mic.classList.remove('rec');
          mic.textContent = 'Говорить';
          if (e && e !== 'no-speech' && e !== 'aborted') {
            err.textContent = e === 'not-allowed' ? 'Нет доступа к микрофону. Разреши его в настройках Safari или пиши текстом.' : `Распознавание не сработало (${e}). Попробуй ещё раз или напиши.`;
            err.hidden = false;
          } else if (ta.value.trim()) {
            // Не проверяем автоматически: сначала посмотри, что распозналось.
            mic.classList.remove('primary');
            $('#check').classList.add('primary');
            $('#mic-hint').hidden = false;
          }
        },
      );
    };
  }
  $('#check').onclick = check;
  $('#dunno').onclick = () => {
    stopListening();
    showFeedback(task, { verdict: 'dunno', corrected: '', explanation: '', natural: item.he }, '');
  };

  async function check() {
    stopListening();
    const answer = ta.value.trim();
    if (!answer) {
      err.textContent = 'Сначала скажи или напиши ответ.';
      err.hidden = false;
      return;
    }
    const n = norm(answer);
    if ([item.he, ...(item.alt || [])].some((x) => norm(x) === n)) {
      return showFeedback(task, { verdict: 'correct', corrected: answer, explanation: '', natural: item.he }, answer);
    }
    if (state.settings.apiKey) {
      $('#fb').innerHTML = '<div class="fb"><span class="spinner"></span> Проверяю…</div>';
      $('#check').disabled = true;
      try {
        const { evaluate } = await ai();
        const res = await evaluate(state.settings, item, answer);
        return showFeedback(task, res, answer);
      } catch (e) {
        $('#check').disabled = false;
        return showSelfGrade(task, answer, `ИИ недоступен: ${e.message || e}. Сверь сам.`);
      }
    }
    showSelfGrade(task, answer, '');
  }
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

function showSelfGrade(task, answer, note) {
  const { item } = task;
  $('#fb').innerHTML = `
    <div class="fb">
      ${note ? `<p class="small error">${esc(note)}</p>` : ''}
      <div class="label">Твой ответ</div>
      <div class="he">${esc(answer)}</div>
      <div class="label" style="margin-top:10px">Эталон</div>
      <div class="he">${esc(item.he)}</div>
      ${item.alt?.length ? `<div class="small muted he">${item.alt.map(esc).join(' · ')}</div>` : ''}
      <div style="margin-top:6px">${speakBtns(item.he)}</div>
      <p class="small muted">Оцени честно: смысл тот же и грамматика верна?</p>
      <div class="row">
        <button data-g="good">Верно</button>
        <button data-g="hard">Почти</button>
        <button data-g="again">Неверно</button>
      </div>
    </div>`;
  bindSpeakButtons();
  document.querySelectorAll('[data-g]').forEach((b) => {
    b.onclick = () => {
      const g = b.dataset.g;
      document.querySelectorAll('[data-g], #check, #mic, #dunno').forEach((x) => { x.disabled = true; });
      b.classList.add('primary');
      finishTask(task, g, g === 'good' ? null : answer, item.he);
      if (g === 'good') return next();
      showRepeat(item.he);
    };
  });
}

function showFeedback(task, res, answer) {
  const { item } = task;
  const map = {
    correct: ['ok', 'Верно', 'good'],
    minor: ['warn', 'Почти', 'hard'],
    wrong: ['bad', 'Неверно', 'again'],
    dunno: ['bad', 'Ответ', 'again'],
  };
  const [cls, label, g] = map[res.verdict] || map.wrong;
  const target = res.natural || item.he;
  finishTask(task, g, g === 'good' ? null : answer, target);
  const showCorrected = res.verdict === 'minor' || res.verdict === 'wrong';
  $('#fb').innerHTML = `
    <div class="fb">
      <span class="badge ${cls}">${label}</span>
      ${answer && showCorrected && norm(res.corrected) !== norm(answer) ? `<div class="label" style="margin-top:10px">Исправлено</div><div class="he">${esc(res.corrected)}</div>` : ''}
      ${res.explanation ? `<p class="small">${esc(res.explanation)}</p>` : ''}
      <div class="label" style="margin-top:10px">${res.verdict === 'dunno' ? 'Как сказать' : 'Как сказал бы израильтянин'}</div>
      <div class="he">${esc(target)}</div>
      ${norm(item.he) !== norm(target) ? `<div class="small muted he">${esc(item.he)}</div>` : ''}
      <div style="margin-top:6px">${speakBtns(target)}</div>
      <div id="repeat"></div>
    </div>`;
  bindSpeakButtons();
  ['#check', '#mic', '#dunno'].forEach((s) => { const el = $(s); if (el) el.disabled = true; });
  if (g === 'good') {
    $('#repeat').innerHTML = '<button class="primary block" id="next">Дальше</button>';
    $('#next').onclick = next;
    speak(target);
  } else {
    showRepeat(target);
  }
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
    sh.onclick = () => {
      sh.classList.add('rec');
      sh.textContent = 'Слушаю…';
      let heard = '';
      startListening((t) => { heard = t; }, () => {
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

// --- послушай и выбери ---
function renderListen(task) {
  const { item } = task;
  const quiet = state.settings.quiet;
  const others = shuffle(allItems().filter((i) => i.kind === 'say' && i.id !== item.id));
  const sameTopic = others.filter((i) => i.topic === item.topic);
  const distract = [...sameTopic, ...others].filter((v, k, a) => a.indexOf(v) === k).slice(0, 2);
  const options = shuffle([item, ...distract]);
  app.innerHTML = `
    ${lessonHeader()}
    <div class="card">
      <div class="label">${quiet ? 'Прочитай и выбери смысл' : 'Послушай и выбери смысл'}</div>
      <div class="row" style="margin:10px 0">${speakBtns(item.he)}</div>
      <div id="text" class="he big" ${quiet ? '' : 'hidden'}>${esc(item.he)}</div>
      ${quiet ? '' : '<button class="link small" id="show">Показать текст</button>'}
      <div>${options.map((o, k) => `<button class="opt" data-o="${k}">${esc(o.ru)}</button>`).join('')}</div>
      <div id="fb"></div>
    </div>`;
  bindQuiet();
  bindSpeakButtons();
  if (!quiet) setTimeout(() => speak(item.he), 250);
  if ($('#show')) $('#show').onclick = () => { $('#text').hidden = false; $('#show').hidden = true; };
  document.querySelectorAll('[data-o]').forEach((b) => {
    b.onclick = () => {
      const ok = options[+b.dataset.o] === item;
      document.querySelectorAll('[data-o]').forEach((x) => {
        x.disabled = true;
        if (options[+x.dataset.o] === item) x.classList.add('ok');
      });
      if (!ok) b.classList.add('bad');
      $('#text').hidden = false;
      // Узнавание не считается полноценным знанием: при успехе уровень не растёт.
      finishTask(task, ok ? 'hard' : 'again', ok ? null : options[+b.dataset.o].ru, item.he);
      if (ok && !task.retry) { lesson.firstTry++; state.stats.firstTry++; save(); }
      $('#fb').innerHTML = `<div class="fb">${ok ? '<span class="badge ok">Верно</span>' : '<span class="badge bad">Неверно</span>'}
        <p class="small">${quiet ? 'Прочитай фразу про себя.' : 'Повтори фразу вслух.'}</p>
        <button class="primary block" id="next">Дальше</button></div>`;
      $('#next').onclick = next;
    };
  });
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

// ---------- настройки ----------
function renderSettings() {
  stopListening();
  const s = state.settings;
  const base = location.origin + location.pathname;
  const customCount = state.custom.length;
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
    <div class="field"><label for="per">Заданий в одном уроке</label>
      <select id="per">${[3, 4, 5, 7, 10].map((n) => `<option ${s.perLesson === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="field"><label for="goal">Цель: уроков в день</label>
      <select id="goal">${[3, 4, 5, 6, 8, 10].map((n) => `<option ${s.dailyGoal === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="field"><label for="gender">Я говорю о себе в роде</label>
      <select id="gender"><option value="m" ${s.gender === 'm' ? 'selected' : ''}>мужском</option><option value="f" ${s.gender === 'f' ? 'selected' : ''}>женском</option></select></div>

    <h2>Звук и микрофон</h2>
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
  `;
  refreshGenStatus();
  const persist = () => {
    s.apiKey = $('#key').value.trim();
    s.model = $('#model').value;
    s.perLesson = +$('#per').value;
    s.dailyGoal = +$('#goal').value;
    s.gender = $('#gender').value;
    s.doneShortcut = $('#done-name').value.trim() || 'Иврит готово';
    save();
  };
  ['#key', '#model', '#per', '#goal', '#gender', '#done-name'].forEach((sel) => { $(sel).onchange = persist; });
  $('#back').onclick = () => { persist(); renderHome(); };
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
      + (heVoice ? '<br>Сейчас должна прозвучать фраза «שלום, מה שלומך?». Не слышно — проверь громкость и что iPhone не в беззвучном режиме.' : `<br><span class="error">${esc(VOICE_HINT)}</span>`);
    speak('שלום, מה שלומך?', 0.95, true);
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

// ---------- старт ----------
if (params.get('from') || params.get('auto')) startLesson();
else renderHome();

window.__ivrit = { state: () => state, topics: TOPICS };
