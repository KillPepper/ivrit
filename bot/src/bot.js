// Логика бота: урок в чате. Ответ голосовым или текстом → проверка →
// верно: 👍 и сразу следующая фраза; ошибка: правильный вариант голосом → повтори → дальше.
import { BASE_ITEMS, SETS } from '../../app/content.js';
import { bestMatch, similarity, diffWords, esc, tokens, hasHebrew } from './match.js';
import { grade, buildLesson, shuffle, INTERVALS, MIN, DAY } from './srs.js';

const byId = new Map(BASE_ITEMS.map((i) => [i.id, i]));
const OK = 0.85;      // засчитываем ответ
const MINOR = 0.6;    // «почти»
const REPEAT_OK = 0.8;
const DUNNO = /^(не\s*(знаю|помню)|хз|пас|\?+|я\s*не\s*знаю|לא\s*יודע)$/i;

const defaultState = () => ({
  settings: { perLesson: 4, newPerLesson: 3, activeSet: 'be_past', times: [9, 13, 17, 20], paused: false },
  srs: {},
  stats: { days: {}, tasks: 0, firstTry: 0, lessons: 0 },
  lesson: null,
  lastUpdate: 0,
  lastActive: 0,
});

const kb = (rows) => ({ inline_keyboard: rows });
const btn = (text, data) => ({ text, callback_data: data });

export function createBot({ tg, speech, store, env = {}, now = () => Date.now() }) {
  const TZ = env.TZ_NAME || 'Asia/Jerusalem';
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const local = (ts) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
    return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour };
  };

  async function load() {
    const st = (await store.get('state')) || defaultState();
    const d = defaultState();
    st.settings = { ...d.settings, ...st.settings };
    st.stats = { ...d.stats, ...st.stats };
    st.srs ||= {};
    return st;
  }
  const save = (st) => store.put('state', st);

  // ---------- отправка ----------
  let chat = null; // id чата владельца в рамках одного обновления
  const send = (text, markup, extra = {}) =>
    tg.call('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: markup, ...extra });
  const clearKb = (messageId) => messageId && tg.call('editMessageReplyMarkup', { chat_id: chat, message_id: messageId, reply_markup: kb([]) }).catch(() => {});
  const react = (messageId, emoji = '👍') => messageId && tg.call('setMessageReaction', { chat_id: chat, message_id: messageId, reaction: [{ type: 'emoji', emoji }] }).catch(() => {});

  // Озвучка с кешем: один раз сгенерировали — дальше Telegram отдаёт по file_id бесплатно.
  async function sendVoice(item, slow = false) {
    if (!speech?.canSpeak) return;
    const key = `tts:${slow ? 's' : 'n'}:${item.id}`;
    const markup = slow ? undefined : kb([[btn('🐢 Медленнее', `slow:${item.id}`)]]);
    try {
      const cached = await store.get(key);
      if (cached) {
        await tg.call(cached.kind === 'audio' ? 'sendAudio' : 'sendVoice', { chat_id: chat, [cached.kind === 'audio' ? 'audio' : 'voice']: cached.id, reply_markup: markup });
        return;
      }
      tg.call('sendChatAction', { chat_id: chat, action: 'record_voice' }).catch(() => {});
      const audio = await speech.speak(item.he, slow);
      const res = await tg.upload(audio.kind === 'voice' ? 'sendVoice' : 'sendAudio', { chat_id: chat, reply_markup: markup },
        audio.kind === 'voice' ? 'voice' : 'audio', audio.blob, audio.kind === 'voice' ? 'say.ogg' : 'say.mp3');
      const id = res.voice?.file_id || res.audio?.file_id;
      if (id) await store.put(key, { kind: res.voice ? 'voice' : 'audio', id });
    } catch (e) {
      console.error('tts', e);
    }
  }

  // ---------- статистика ----------
  function bumpDay(st) {
    const d = local(now()).day;
    st.stats.days[d] = (st.stats.days[d] || 0) + 1;
  }
  function streak(st) {
    let s = 0;
    let t = now();
    if (!st.stats.days[local(t).day]) t -= DAY;
    while (st.stats.days[local(t).day]) { s++; t -= DAY; }
    return s;
  }
  function nextReminder(st) {
    const h = local(now()).hour;
    const times = [...st.settings.times].sort((a, b) => a - b);
    if (!times.length || st.settings.paused) return null;
    const n = times.find((x) => x > h);
    return n !== undefined ? `сегодня в ${n}:00` : `завтра в ${times[0]}:00`;
  }

  // ---------- урок ----------
  function questionText(item) {
    if (item.kind === 'situation') return `Ситуация — что скажешь?\n\n<b>${esc(item.ru)}</b>`;
    if (item.kind === 'transform') return `${esc(item.ru)}:\n\n<b>${esc(item.src)}</b>`;
    return `Как сказать на иврите?\n\n<b>${esc(item.ru)}</b>`;
  }
  const answerBlock = (html, item) => `<blockquote>${html}</blockquote>${item.note ? `\n<i>${esc(item.note)}</i>` : ''}`;

  async function startLesson(st, prefix = '') {
    const { fresh, reviews } = buildLesson(st, BASE_ITEMS, SETS, now());
    if (!fresh.length && !reviews.length) {
      st.lesson = null;
      await send(`${prefix}Всё повторено, новых фраз в наборах нет. 🎉`);
      return;
    }
    const queue = [
      ...shuffle(reviews).map((i) => ({ id: i.id, step: 'ask', phase: 'review' })),
      ...fresh.map((i) => ({ id: i.id, step: 'intro', phase: 'new' })),
      ...shuffle(fresh).map((i) => ({ id: i.id, step: 'ask', phase: 'new' })),
    ];
    st.lesson = { queue, pos: 0, total: 0, firstTry: 0, retried: [], skip: [], stage: null, tries: 0, msgId: null, at: now(), firstShown: false };
    const parts = [];
    if (reviews.length) parts.push(`повторить: ${reviews.length}`);
    if (fresh.length) parts.push(`новых: ${fresh.length}`);
    await showTask(st, `${prefix}<i>Урок · ${parts.join(', ')}</i>\n\n`);
  }

  async function showTask(st, prefix = '') {
    const L = st.lesson;
    while (L.pos < L.queue.length) {
      const t = L.queue[L.pos];
      if (!byId.has(t.id) || (t.step === 'ask' && L.skip.includes(t.id))) L.pos++;
      else break;
    }
    if (L.pos >= L.queue.length) return finishLesson(st, prefix);
    const t = L.queue[L.pos];
    const item = byId.get(t.id);
    L.tries = 0;
    L.hinted = false;
    L.undo = null;
    L.at = now();
    const counter = `<i>${L.pos + 1}/${L.queue.length}</i>`;
    if (t.step === 'intro') {
      L.stage = 'intro';
      const m = await send(`${prefix}🆕 <b>Новая фраза</b> ${counter}\n\n${esc(item.kind === 'transform' ? `${item.ru}: ${item.src}` : item.ru)}\n${answerBlock(esc(item.he), item)}\n\nПослушай и повтори вслух 🎤`,
        kb([[btn('Я это уже знаю', `known:${L.pos}`), btn('Дальше ➡️', `next:${L.pos}`)]]));
      L.msgId = m.message_id;
      await sendVoice(item);
      return;
    }
    L.stage = 'ask';
    const tip = L.firstShown ? '' : '\n\n<i>🎤 Ответь голосовым или текстом</i>';
    L.firstShown = true;
    const label = t.phase === 'retry' ? '<i>ещё раз · </i>' : '';
    const m = await send(`${prefix}${label}${counter}  ${questionText(item)}${tip}`,
      kb([[btn('💡 Подсказка', `hint:${L.pos}`), btn('🤷 Не помню', `dunno:${L.pos}`)]]));
    L.msgId = m.message_id;
  }

  async function advance(st, prefix = '') {
    clearKb(st.lesson.msgId);
    st.lesson.pos++;
    await showTask(st, prefix);
  }

  function finishTask(st, t, g) {
    const L = st.lesson;
    const id = t.id;
    L.undo = { srs: st.srs[id] ? { ...st.srs[id] } : null, counted: !t.retry, pushed: false };
    if (!t.retry) {
      L.total++;
      st.stats.tasks++;
      if (g === 'good') { L.firstTry++; st.stats.firstTry++; }
    }
    grade(st, id, g, now());
    bumpDay(st);
    if (g === 'again' && !L.retried.includes(id)) {
      L.retried.push(id);
      L.queue.push({ id, step: 'ask', phase: 'retry', retry: true });
      L.undo.pushed = true;
    }
  }

  // «Я сказал правильно» — распознавание ошиблось, отменяем оценку и ставим «верно».
  function acceptInstead(st, t) {
    const L = st.lesson;
    const u = L.undo;
    if (!u) return;
    if (u.srs) st.srs[t.id] = u.srs; else delete st.srs[t.id];
    if (u.pushed) { L.queue.pop(); L.retried = L.retried.filter((x) => x !== t.id); }
    if (u.counted) { L.total--; st.stats.tasks--; }
    L.undo = null;
    finishTask(st, t, 'good');
  }

  async function finishLesson(st, prefix = '') {
    const L = st.lesson;
    st.lesson = null;
    st.stats.lessons++;
    const nr = nextReminder(st);
    const score = L.total ? `С первого раза: <b>${L.firstTry} из ${L.total}</b>\n` : '';
    await send(`${prefix}🎉 <b>Урок готов!</b>\n${score}Серия: ${streak(st)} дн.${nr ? `\nСледующее напоминание — ${nr}.` : ''}`,
      kb([[btn('Ещё урок ▶️', 'more')]]));
  }

  async function onAnswer(st, text, msgId, heardByVoice) {
    const L = st.lesson;
    const t = L.queue[L.pos];
    const item = byId.get(t.id);
    const heard = heardByVoice ? `🎤 <i>${esc(text)}</i>\n` : '';

    if (L.stage === 'ask' && DUNNO.test(text.trim())) return onDunno(st);
    if (!hasHebrew(text)) {
      await send(L.stage === 'ask' ? 'Ответь на иврите 🙂 Или нажми «🤷 Не помню».' : 'Повтори фразу на иврите 🙂 Или нажми «Дальше».');
      return;
    }

    if (L.stage === 'ask') {
      const best = bestMatch(text, item);
      if (best.score >= OK) {
        finishTask(st, t, L.hinted ? 'hard' : 'good');
        react(msgId, best.score > 0.97 ? '🔥' : '👍');
        return advance(st, `${heard}✅ ${esc(best.target)}\n\n`);
      }
      const minor = best.score >= MINOR;
      finishTask(st, t, minor ? 'hard' : 'again');
      clearKb(L.msgId);
      const d = diffWords(text, best.target);
      L.stage = 'repeat';
      L.target = best.target;
      const m = await send(`${minor ? '🟡 <b>Почти</b>' : '❌ <b>Не так</b>'}\nТы: ${d.answer || '—'}\nНужно:\n${answerBlock(d.target, item)}\n\nПослушай и повтори голосом 🎤`,
        kb([[btn('✅ Я сказал правильно, засчитать', `accept:${L.pos}`)], [btn('Пропустить ➡️', `next:${L.pos}`)]]));
      L.msgId = m.message_id;
      await sendVoice(item);
      return;
    }

    if (L.stage === 'repeat' || L.stage === 'intro') {
      const target = L.stage === 'intro' ? item.he : (L.target || item.he);
      const sc = Math.max(similarity(text, target), bestMatch(text, item).score);
      if (sc >= REPEAT_OK) {
        react(msgId, '👍');
        if (L.stage === 'intro') markIntroduced(st, item);
        return advance(st, `${heard}✓ Отлично!\n\n`);
      }
      L.tries++;
      if (L.tries >= 2) {
        if (L.stage === 'intro') markIntroduced(st, item);
        return advance(st, `${heard}Ничего, эта фраза ещё вернётся.\n\n`);
      }
      const d = diffWords(text, target);
      await send(`${heard}Ещё разок 🙂\nТы: ${d.answer || '—'}\nНужно:\n<blockquote>${d.target}</blockquote>`);
    }
  }

  function markIntroduced(st, item) {
    if (!st.srs[item.id]) st.srs[item.id] = { lvl: 0, due: now(), lapses: 0, seen: 0, introduced: now() };
  }

  async function onDunno(st) {
    const L = st.lesson;
    const t = L.queue[L.pos];
    const item = byId.get(t.id);
    finishTask(st, t, 'again');
    L.undo = null;
    clearKb(L.msgId);
    L.stage = 'repeat';
    L.target = item.he;
    const m = await send(`Правильно так:\n${answerBlock(esc(item.he), item)}\n\nПослушай и повтори голосом 🎤`, kb([[btn('Дальше ➡️', `next:${L.pos}`)]]));
    L.msgId = m.message_id;
    await sendVoice(item);
  }

  // ---------- меню ----------
  async function showStats(st) {
    const learned = Object.values(st.srs).filter((r) => r.lvl >= 2).length;
    const due = Object.values(st.srs).filter((r) => r.due <= now()).length;
    const pct = st.stats.tasks ? Math.round((st.stats.firstTry / st.stats.tasks) * 100) : 0;
    await send(`📊 <b>Статистика</b>\nСерия: ${streak(st)} дн.\nВыучено фраз: ${learned} из ${BASE_ITEMS.length}\nЖдут повторения: ${due}\nОтветов: ${st.stats.tasks}, с первого раза ${pct}%\nУроков: ${st.stats.lessons}`);
  }
  function setsMarkup(st) {
    return kb(SETS.map((s) => {
      const items = BASE_ITEMS.filter((i) => i.set === s.id);
      const seen = items.filter((i) => st.srs[i.id]).length;
      return [btn(`${s.id === st.settings.activeSet ? '▶️ ' : ''}${s.title} · ${seen}/${items.length}`, `set:${s.id}`)];
    }));
  }
  function timesMarkup(st) {
    const hours = Array.from({ length: 17 }, (_, i) => i + 7);
    const rows = [];
    for (let i = 0; i < hours.length; i += 6) rows.push(hours.slice(i, i + 6).map((h) => btn(`${st.settings.times.includes(h) ? '✅' : ''}${h}`, `time:${h}`)));
    rows.push([btn(st.settings.paused ? '▶️ Включить напоминания' : '⏸ Пауза напоминаний', 'pause')]);
    return kb(rows);
  }
  const timesText = (st) => `⏰ <b>Напоминания</b> (время Израиля)\n${st.settings.paused ? 'Сейчас на паузе.' : `Сейчас: ${[...st.settings.times].sort((a, b) => a - b).map((h) => `${h}:00`).join(', ') || 'нет'}`}\nНажми на час, чтобы включить или выключить.`;

  const HELP = `<b>Од паам</b> — иврит каждый день, по чуть-чуть.

Я пишу фразу по-русски, ты отвечаешь на иврите <b>голосовым</b> (или текстом).
✅ Правильно — сразу следующая.
❌ Ошибка — покажу и озвучу правильный вариант, ты повторишь вслух.

Сам напоминаю несколько раз в день — первая фраза приходит прямо в уведомлении.

/lesson — урок сейчас
/sets — что учим
/times — когда напоминать
/stats — статистика`;

  async function onCommand(st, cmd) {
    switch (cmd) {
      case '/start':
        await send(HELP);
        return startLesson(st);
      case '/lesson':
        if (st.lesson) return resume(st, '');
        return startLesson(st);
      case '/stats': return showStats(st);
      case '/sets': return send('📚 <b>Что учим</b>\nНовые фразы берутся из выбранного набора, потом из следующих.', setsMarkup(st));
      case '/times': return send(timesText(st), timesMarkup(st));
      default: return send(HELP);
    }
  }

  // Продолжить незаконченный урок: повторяем текущую фразу заново.
  async function resume(st, prefix) {
    const L = st.lesson;
    if (now() - L.at > 6 * 60 * MIN) return startLesson(st, prefix);
    clearKb(L.msgId);
    if (L.stage === 'repeat') L.pos++;
    return showTask(st, prefix);
  }

  async function onCallback(st, cb) {
    tg.call('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
    const [action, arg] = String(cb.data || '').split(':');
    const L = st.lesson;
    const live = L && String(L.pos) === arg; // кнопка относится к текущей фразе
    switch (action) {
      case 'more':
        clearKb(cb.message?.message_id);
        return st.lesson ? resume(st, '') : startLesson(st);
      case 'slow': {
        const item = byId.get(arg);
        if (item) await sendVoice(item, true);
        return;
      }
      case 'set':
        if (SETS.some((s) => s.id === arg)) st.settings.activeSet = arg;
        return tg.call('editMessageReplyMarkup', { chat_id: chat, message_id: cb.message.message_id, reply_markup: setsMarkup(st) }).catch(() => {});
      case 'time': {
        const h = +arg;
        const set = new Set(st.settings.times);
        set.has(h) ? set.delete(h) : set.add(h);
        st.settings.times = [...set];
        return tg.call('editMessageText', { chat_id: chat, message_id: cb.message.message_id, text: timesText(st), parse_mode: 'HTML', reply_markup: timesMarkup(st) }).catch(() => {});
      }
      case 'pause':
        st.settings.paused = !st.settings.paused;
        return tg.call('editMessageText', { chat_id: chat, message_id: cb.message.message_id, text: timesText(st), parse_mode: 'HTML', reply_markup: timesMarkup(st) }).catch(() => {});
    }
    if (!live) return clearKb(cb.message?.message_id);
    const t = L.queue[L.pos];
    const item = byId.get(t.id);
    switch (action) {
      case 'hint': {
        if (L.stage !== 'ask') return;
        const w = tokens(item.he);
        L.hinted = true;
        return send(`💡 Начало: <b>${esc(w.slice(0, Math.max(1, Math.floor(w.length / 3))).join(' '))} …</b>`);
      }
      case 'dunno':
        if (L.stage === 'ask') return onDunno(st);
        return;
      case 'accept':
        if (L.stage !== 'repeat') return;
        acceptInstead(st, t);
        return advance(st, '✅ Засчитано.\n\n');
      case 'known':
        if (L.stage !== 'intro') return;
        st.srs[item.id] = { lvl: 3, due: now() + INTERVALS[3], lapses: 0, seen: 1, last: now() };
        L.skip.push(item.id);
        return advance(st);
      case 'next':
        if (L.stage === 'intro') markIntroduced(st, item);
        return advance(st);
    }
  }

  // ---------- входящие ----------
  async function handleUpdate(update) {
    const msg = update.message;
    const cb = update.callback_query;
    const from = (msg || cb)?.from;
    const c = msg?.chat || cb?.message?.chat;
    if (!from || !c || c.type !== 'private') return;
    chat = c.id;

    // Бот личный: им пользуется только владелец (первый, кто нажал /start, или OWNER_ID).
    let owner = env.OWNER_ID ? String(env.OWNER_ID) : await store.get('owner');
    if (!owner && msg?.text?.startsWith('/start')) {
      owner = String(from.id);
      await store.put('owner', owner);
    }
    if (String(from.id) !== String(owner)) {
      if (msg) await send('Это личный бот для занятий. 🙂');
      return;
    }

    const st = await load();
    if (update.update_id <= st.lastUpdate) return;
    st.lastUpdate = update.update_id;
    st.lastActive = now();
    try {
      if (cb) await onCallback(st, cb);
      else if (msg.text?.startsWith('/')) await onCommand(st, msg.text.split(/[\s@]/)[0]);
      else if (msg.voice || msg.audio || msg.video_note) {
        if (!st.lesson) await startLesson(st, 'Начнём урок 🙂\n\n');
        else if (!speech?.canHear) await send('Распознавание голоса пока не настроено — ответь текстом.');
        else {
          tg.call('sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {});
          const media = msg.voice || msg.audio || msg.video_note;
          const blob = await tg.download(media.file_id);
          const text = (await speech.transcribe(blob)).trim();
          if (!text) await send('Не расслышал 🙈 Попробуй ещё раз, поближе к микрофону.');
          else await onAnswer(st, text, msg.message_id, true);
        }
      } else if (msg.text) {
        if (!st.lesson) await startLesson(st);
        else await onAnswer(st, msg.text, msg.message_id, false);
      } else if (msg.photo) {
        await send('Фото страниц из ульпана скоро научусь превращать в фразы. Пока — голосом или текстом 🙂');
      }
    } catch (e) {
      console.error(e);
      await send(`⚠️ Что-то пошло не так: ${esc(String(e.message || e).slice(0, 200))}`).catch(() => {});
    } finally {
      await save(st);
    }
  }

  // ---------- напоминания (раз в час) ----------
  async function tick() {
    const owner = env.OWNER_ID || (await store.get('owner'));
    if (!owner) return;
    chat = owner;
    const st = await load();
    const { hour } = local(now());
    if (st.settings.paused || !st.settings.times.includes(hour)) return;
    if (now() - st.lastActive < 90 * MIN) return; // только что занимался — не дёргаем
    try {
      if (st.lesson && now() - st.lesson.at < 6 * 60 * MIN) await resume(st, '⏰ Продолжим? Ты остановился здесь:\n\n');
      else await startLesson(st, '⏰ <b>Время иврита!</b>\n');
    } finally {
      await save(st);
    }
  }

  return { handleUpdate, tick };
}
