// Логика бота: урок в чате. Ответ голосовым или текстом → проверка →
// верно: 👍 и сразу следующая фраза; ошибка: какие слова не те + правильный вариант голосом → повтори → дальше.
// Много пользователей: у каждого свой язык (ru/en), прогресс, тариф, лимиты и приглашения.
import { similarity, diffWords, esc, tokens } from './match.js';
import { grade, buildLesson, lessonOrder, INTERVALS, MIN, DAY } from './srs.js';
import { T, LANGS } from './i18n.js';
import { LEARN, ALL_ITEMS, pairOf, itemsFor, setsFor, setTitleOf, answerOf, promptOf, noteOf, inLang, switchPair, validPair, levelOf, setLevel, levelsInfo, levelName } from './langs.js';
import { checkAnswer, REPEAT_OK } from './check.js';
import { createAccess, createBudget } from './access.js';

const byId = new Map(ALL_ITEMS.map((i) => [i.id, i]));
const DUNNO = /^(не\s*(знаю|помню)|я\s*не\s*знаю|хз|пас|\?+|don'?t\s*know|i\s*don'?t\s*know|no\s*idea|pass|idk|לא\s*יודע(ת)?)$/i;
const TRIAL_DAYS = 14;
const REF_DAYS = 7;

const defaultSettings = () => ({ perLesson: 4, newPerLesson: 3, activeSet: 'be_past', times: [9, 13, 17, 20], paused: false });
const newUser = (from, nowTs) => ({
  id: String(from.id),
  name: [from.first_name, from.last_name].filter(Boolean).join(' ').slice(0, 60),
  lang: null,
  langGuess: /^(ru|uk|be|kk)/.test(from.language_code || '') ? 'ru' : 'en',
  settings: defaultSettings(),
  srs: {},
  stats: { days: {}, tasks: 0, firstTry: 0, lessons: 0 },
  lesson: null,
  plan: 'free',
  trialUntil: nowTs + TRIAL_DAYS * DAY,
  refBy: null,
  refs: 0,
  usage: { day: '', voice: 0 },
  createdAt: nowTs,
  lastUpdate: 0,
  lastActive: 0,
});

const kb = (rows) => ({ inline_keyboard: rows });
const btn = (text, data) => ({ text, callback_data: data });
const langKb = kb([[btn('🇷🇺 Русский', 'lang:ru'), btn('🇬🇧 English', 'lang:en')]]);
const appBtn = (text, url) => ({ text, web_app: { url } });

export function createBot({ tg, speech, ai = null, store, env = {}, now = () => Date.now() }) {
  const TZ = env.TZ_NAME || 'Asia/Jerusalem';
  const access = createAccess(env, store);
  const OPEN = access.open;
  const APP_URL = env.APP_URL || '';
  // Кнопки «▶️ Заниматься» (мини-апп) и «в чате».
  const practiceKb = (extra = []) => kb([...(APP_URL ? [[appBtn(tx.openApp, APP_URL)]] : []), [btn(tx.chatHere, 'chat')], ...extra]);
  const FREE_VOICE = +env.FREE_VOICE_PER_DAY || 20;
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const local = (ts) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
    return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour };
  };
  const budget = createBudget(env, () => local(now()).day);

  // ---------- хранилище ----------
  const getUser = (id) => store.get(`u:${id}`);
  const saveUser = (u) => store.put(`u:${u.id}`, u);
  const ownerId = () => access.ownerId();
  async function addToList(key, value) {
    const list = (await store.get(key)) || [];
    if (!list.includes(value)) { list.push(value); await store.put(key, list); }
  }
  function normalize(u) {
    u.settings = { ...defaultSettings(), ...u.settings };
    u.stats ||= { days: {}, tasks: 0, firstTry: 0, lessons: 0 };
    u.srs ||= {};
    u.usage ||= { day: '', voice: 0 };
    return u;
  }

  // ---------- контекст текущего пользователя ----------
  let chat = null;
  let tx = T('ru');
  let lang = 'ru';
  let isOwner = false;
  let cur = null; // текущий пользователь — с него списывается дневной лимит ИИ
  let P = { learn: 'he', from: 'ru', ui: 'ru', key: 'he-ru' }; // пара языков: что учим и на каком задания
  const use = (u) => { cur = u; chat = u.id; lang = u.lang || u.langGuess || 'ru'; tx = T(lang); P = { ...pairOf(u), level: levelOf(u) }; };
  const answer = (item) => answerOf(item, P.learn);
  const learnKb = () => kb([LEARN.map((c) => btn(tx.langBtn(c), `learn:${c}`))]);
  const fromKb = (L) => kb([LEARN.filter((c) => c !== L).map((c) => btn(tx.langBtn(c), `from:${L}${c}`))]);
  const levelKb = (u) => kb(levelsInfo(u).map((x) => [btn(`${x.n === P.level ? '✅ ' : ''}${x.name} · ${x.learned}/${x.total}`, `lvl:${x.n}`)]));
  const askLevel = (u) => send(tx.levelAsk(P.learn, levelsInfo(u)), levelKb(u));

  const send = (text, markup, extra = {}) =>
    tg.call('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: markup, ...extra });
  const clearKb = (messageId) => messageId && tg.call('editMessageReplyMarkup', { chat_id: chat, message_id: messageId, reply_markup: kb([]) }).catch(() => {});
  const react = (messageId, emoji = '👍') => messageId && tg.call('setMessageReaction', { chat_id: chat, message_id: messageId, reaction: [{ type: 'emoji', emoji }] }).catch(() => {});

  // Озвучка с общим кешем на всех: один раз сгенерировали — дальше Telegram отдаёт по file_id бесплатно.
  async function sendVoice(item, slow = false) {
    if (!speech?.canSpeak) return;
    // Ключи для иврита — прежние (кеш уже накоплен), для других языков — с языком.
    const key = P.learn === 'he' ? `tts:${slow ? 's' : 'n'}:${item.id}` : `tts:${slow ? 's' : 'n'}:${P.learn}:${item.id}`;
    const markup = slow ? undefined : kb([[btn(tx.slow, `slow:${item.id}`)]]);
    try {
      const cached = await store.get(key);
      if (cached) {
        const audio = cached.kind === 'audio';
        await tg.call(audio ? 'sendAudio' : 'sendVoice', { chat_id: chat, [audio ? 'audio' : 'voice']: cached.id, reply_markup: markup });
        return;
      }
      if (cur && !budget.take(cur)) return;
      tg.call('sendChatAction', { chat_id: chat, action: 'record_voice' }).catch(() => {});
      const a = await speech.speak(answer(item), slow, P.learn);
      const isVoice = a.kind === 'voice';
      const res = await tg.upload(isVoice ? 'sendVoice' : 'sendAudio', { chat_id: chat, reply_markup: markup }, isVoice ? 'voice' : 'audio', a.blob, isVoice ? 'say.ogg' : 'say.mp3');
      const id = res.voice?.file_id || res.audio?.file_id;
      if (id) await store.put(key, { kind: res.voice ? 'voice' : 'audio', id });
    } catch (e) {
      console.error('tts', e);
    }
  }

  // Озвучка произвольной фразы (исправление от ИИ) — без кеша.
  async function sendSpeech(text) {
    if (!speech?.canSpeak || (cur && !budget.take(cur))) return;
    try {
      const a = await speech.speak(text, false, P.learn);
      const isVoice = a.kind === 'voice';
      await tg.upload(isVoice ? 'sendVoice' : 'sendAudio', { chat_id: chat }, isVoice ? 'voice' : 'audio', a.blob, isVoice ? 'say.ogg' : 'say.mp3');
    } catch (e) {
      console.error('tts', e);
    }
  }

  // ---------- тариф ----------
  const isPro = (u) => isOwner || u.plan === 'pro' || (u.trialUntil || 0) > now();
  const dateStr = (ts) => new Date(ts).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ru-RU', { timeZone: TZ, day: 'numeric', month: 'long' });
  function voiceAllowed(u) {
    const d = local(now()).day;
    if (u.usage.day !== d) u.usage = { day: d, voice: 0 };
    return isPro(u) || u.usage.voice < FREE_VOICE;
  }

  // ---------- статистика ----------
  function bumpDay(u) {
    const d = local(now()).day;
    u.stats.days[d] = (u.stats.days[d] || 0) + 1;
  }
  function streak(u) {
    let s = 0;
    let t = now();
    if (!u.stats.days[local(t).day]) t -= DAY;
    while (u.stats.days[local(t).day]) { s++; t -= DAY; }
    return s;
  }
  function nextReminder(u) {
    const h = local(now()).hour;
    const times = [...u.settings.times].sort((a, b) => a - b);
    if (!times.length || u.settings.paused) return null;
    const n = times.find((x) => x > h);
    return n !== undefined ? tx.todayAt(n) : tx.tomorrowAt(times[0]);
  }

  // ---------- урок ----------
  function questionText(item) {
    const { q, src } = promptOf(item, P.from);
    if (item.kind === 'situation') return `${tx.qSit}\n\n<b>${esc(q)}</b>`;
    if (item.kind === 'transform') return `${esc(q)}:\n\n<b>${esc(src)}</b>`;
    return `${tx.qSay(P.learn)}\n\n<b>${esc(q)}</b>`;
  }
  const answerBlock = (html, item, why = '') => {
    const note = why || noteOf(item, P.learn, lang);
    return `<blockquote>${html}</blockquote>${note ? `\n<i>${esc(note)}</i>` : ''}`;
  };
  const items = () => itemsFor(P.learn, P.from);
  const sets = () => setsFor(P.learn, P.from, P.level);

  async function startLesson(u, prefix = '') {
    if (!sets().some((s) => s.id === u.settings.activeSet)) u.settings.activeSet = sets()[0]?.id;
    const { fresh, reviews } = buildLesson(u, items(), sets(), now(), P.level);
    if (!fresh.length && !reviews.length) {
      u.lesson = null;
      await send(`${prefix}${tx.allDone}`);
      return;
    }
    const avoid = new Set([...(u.lastStart || []), ...Object.entries(u.srs).filter(([, r]) => now() - (r.last || r.introduced || 0) < 20 * MIN).map(([id]) => id)]);
    const order = lessonOrder(fresh, reviews, { srs: u.srs, avoid });
    u.lastStart = order.slice(0, 2).map((x) => x.item.id);
    const queue = order.map((x) => ({ id: x.item.id, step: x.step, phase: x.phase }));
    u.lesson = { queue, pos: 0, total: 0, firstTry: 0, retried: [], skip: [], stage: null, tries: 0, msgId: null, at: now(), firstShown: false };
    await showTask(u, `${prefix}<i>${tx.lessonHead(reviews.length, fresh.length)}</i>\n\n`);
  }

  async function showTask(u, prefix = '') {
    const L = u.lesson;
    while (L.pos < L.queue.length) {
      const t = L.queue[L.pos];
      if (!byId.has(t.id) || (t.step === 'ask' && L.skip.includes(t.id))) L.pos++;
      else break;
    }
    if (L.pos >= L.queue.length) return finishLesson(u, prefix);
    const t = L.queue[L.pos];
    const item = byId.get(t.id);
    L.tries = 0;
    L.hinted = false;
    L.undo = null;
    L.at = now();
    const counter = `<i>${L.pos + 1}/${L.queue.length}</i>`;
    if (t.step === 'intro') {
      L.stage = 'intro';
      const { q, src } = promptOf(item, P.from);
      const m = await send(`${prefix}🆕 <b>${tx.newPhrase}</b> ${counter}\n\n${esc(src ? `${q}: ${src}` : q)}\n${answerBlock(esc(answer(item)), item)}\n\n${tx.listenRepeat}`,
        kb([[btn(tx.known, `known:${L.pos}`), btn(tx.next, `next:${L.pos}`)]]));
      L.msgId = m.message_id;
      await sendVoice(item);
      return;
    }
    L.stage = 'ask';
    const tip = L.firstShown ? '' : `\n\n<i>${tx.tip}</i>`;
    L.firstShown = true;
    const label = t.phase === 'retry' ? `<i>${tx.again}</i>` : '';
    const m = await send(`${prefix}${label}${counter}  ${questionText(item)}${tip}`,
      kb([[btn(tx.hint, `hint:${L.pos}`), btn(tx.dunno, `dunno:${L.pos}`)]]));
    L.msgId = m.message_id;
  }

  async function advance(u, prefix = '') {
    clearKb(u.lesson.msgId);
    u.lesson.pos++;
    await showTask(u, prefix);
  }

  function finishTask(u, t, g) {
    const L = u.lesson;
    const id = t.id;
    L.undo = { srs: u.srs[id] ? { ...u.srs[id] } : null, counted: !t.retry, pushed: false };
    if (!t.retry) {
      L.total++;
      u.stats.tasks++;
      if (g === 'good') { L.firstTry++; u.stats.firstTry++; }
    }
    grade(u, id, g, now());
    bumpDay(u);
    if (g === 'again' && !L.retried.includes(id)) {
      L.retried.push(id);
      L.queue.push({ id, step: 'ask', phase: 'retry', retry: true });
      L.undo.pushed = true;
    }
  }

  // «Я сказал правильно» — распознавание ошиблось: отменяем оценку и ставим «верно».
  function acceptInstead(u, t) {
    const L = u.lesson;
    const un = L.undo;
    if (!un) return;
    if (un.srs) u.srs[t.id] = un.srs; else delete u.srs[t.id];
    if (un.pushed) { L.queue.pop(); L.retried = L.retried.filter((x) => x !== t.id); }
    if (un.counted) { L.total--; u.stats.tasks--; }
    L.undo = null;
    finishTask(u, t, 'good');
  }

  async function finishLesson(u, prefix = '') {
    const L = u.lesson;
    u.lesson = null;
    u.stats.lessons++;
    await send(`${prefix}${tx.done(L.firstTry, L.total, streak(u), nextReminder(u))}`,
      kb([[btn(tx.more, 'more')], ...(APP_URL ? [[appBtn(tx.openApp, APP_URL)]] : [])]));
  }

  function markIntroduced(u, item) {
    if (!u.srs[item.id]) u.srs[item.id] = { lvl: 0, due: now(), lapses: 0, seen: 0, introduced: now() };
  }

  async function onAnswer(u, text, msgId, heardByVoice) {
    const L = u.lesson;
    const t = L.queue[L.pos];
    const item = byId.get(t.id);
    const heard = heardByVoice ? `🎤 <i>${esc(text)}</i>\n` : '';

    if (L.stage === 'ask' && DUNNO.test(text.trim())) return onDunno(u);
    if (!inLang(text, P.learn)) {
      await send(L.stage === 'ask' ? tx.answerIn(P.learn) : tx.repeatIn(P.learn));
      return;
    }

    if (L.stage === 'ask') {
      if (ai) tg.call('sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {});
      const r = await checkAnswer({ item, heard: text, pair: P, ai: budget.meter(ai, u) });
      if (r.verdict === 'correct') {
        finishTask(u, t, L.hinted ? 'hard' : 'good');
        react(msgId, r.score > 0.97 ? '🔥' : '👍');
        const shown = r.alt ? `✅ ${esc(text)}\n${tx.altOk} <b>${esc(r.target)}</b>` : `✅ ${esc(r.target)}`;
        return advance(u, `${heard}${shown}\n\n`);
      }
      const minor = r.verdict === 'minor';
      finishTask(u, t, minor ? 'hard' : 'again');
      clearKb(L.msgId);
      L.stage = 'repeat';
      L.target = r.target;
      const m = await send(`${minor ? tx.almost : tx.wrong}\n${tx.you}: ${r.diff.answer || '—'}\n${tx.need}:\n${answerBlock(r.diff.target, item, r.why)}\n\n${tx.repeatVoice}`,
        kb([[btn(tx.accept, `accept:${L.pos}`)], [btn(tx.skip, `next:${L.pos}`)]]));
      L.msgId = m.message_id;
      // Озвучиваем эталон; если ИИ поправил по-своему — озвучиваем исправленный вариант.
      if (r.isRef) await sendVoice(item);
      else await sendSpeech(r.target);
      return;
    }

    if (L.stage === 'repeat' || L.stage === 'intro') {
      const target = L.stage === 'intro' ? answer(item) : (L.target || answer(item));
      const sc = Math.max(similarity(text, target), similarity(text, answer(item)));
      if (sc >= REPEAT_OK) {
        react(msgId, '👍');
        if (L.stage === 'intro') markIntroduced(u, item);
        return advance(u, `${heard}${tx.great}\n\n`);
      }
      L.tries++;
      if (L.tries >= 2) {
        if (L.stage === 'intro') markIntroduced(u, item);
        return advance(u, `${heard}${tx.willReturn}\n\n`);
      }
      const d = diffWords(text, target);
      await send(`${heard}${tx.oneMore}\n${tx.you}: ${d.answer || '—'}\n${tx.need}:\n<blockquote>${d.target}</blockquote>`);
    }
  }

  async function onDunno(u) {
    const L = u.lesson;
    const t = L.queue[L.pos];
    const item = byId.get(t.id);
    finishTask(u, t, 'again');
    L.undo = null;
    clearKb(L.msgId);
    L.stage = 'repeat';
    L.target = answer(item);
    const m = await send(`${tx.correctIs}\n${answerBlock(esc(answer(item)), item)}\n\n${tx.repeatVoice}`, kb([[btn(tx.next, `next:${L.pos}`)]]));
    L.msgId = m.message_id;
    await sendVoice(item);
  }

  // Продолжить незаконченный урок: повторяем текущую фразу заново.
  async function resume(u, prefix) {
    const L = u.lesson;
    if (now() - L.at > 6 * 60 * MIN) return startLesson(u, prefix);
    clearKb(L.msgId);
    if (L.stage === 'repeat') L.pos++;
    return showTask(u, prefix);
  }

  // ---------- меню ----------
  function statsText(u) {
    const r = Object.values(u.srs);
    return tx.stats({
      streak: streak(u),
      learned: r.filter((x) => x.lvl >= 2).length,
      all: items().length,
      due: r.filter((x) => x.due <= now()).length,
      tasks: u.stats.tasks,
      pct: u.stats.tasks ? Math.round((u.stats.firstTry / u.stats.tasks) * 100) : 0,
      lessons: u.stats.lessons,
    });
  }
  function setsMarkup(u) {
    return kb(sets().map((s) => {
      const list = items().filter((i) => i.set === s.id);
      const seen = list.filter((i) => u.srs[i.id]).length;
      return [btn(`${s.id === u.settings.activeSet ? '▶️ ' : ''}${setTitleOf(s, P.learn, lang)} · ${seen}/${list.length}`, `set:${s.id}`)];
    }));
  }
  function timesMarkup(u) {
    const hours = Array.from({ length: 17 }, (_, i) => i + 7);
    const rows = [];
    for (let i = 0; i < hours.length; i += 6) rows.push(hours.slice(i, i + 6).map((h) => btn(`${u.settings.times.includes(h) ? '✅' : ''}${h}`, `time:${h}`)));
    rows.push([btn(u.settings.paused ? tx.unpause : tx.pause, 'pause')]);
    return kb(rows);
  }
  const timesText = (u) => tx.times(u.settings.paused, [...u.settings.times].sort((a, b) => a - b).map((h) => `${h}:00`).join(', '));
  const planText = (u) => tx.plan({ pro: isPro(u), paid: isOwner || u.plan === 'pro', until: dateStr(u.trialUntil || now()), limit: FREE_VOICE });
  async function inviteText(u) {
    const me = (await store.get('botname')) || env.BOT_USERNAME || 'TagidLiBot';
    return tx.invite(`https://t.me/${me}?start=ref_${u.id}`, u.refs || 0);
  }

  async function adminText() {
    const ids = (await store.get('users')) || [];
    const denied = (await store.get('denied')) || [];
    const today = local(now()).day;
    const week = new Set(Array.from({ length: 7 }, (_, k) => local(now() - k * DAY).day));
    let active1 = 0, active7 = 0, pro = 0, ru = 0, en = 0;
    for (const id of ids) {
      const x = await getUser(id);
      if (!x) continue;
      const days = Object.keys(x.stats?.days || {});
      if (days.includes(today)) active1++;
      if (days.some((d) => week.has(d))) active7++;
      if (x.plan === 'pro') pro++;
      if (x.lang === 'en') en++; else ru++;
    }
    const tried = denied.slice(0, 10).map((d) => `• <code>${esc(d.id)}</code> ${esc(d.name || '')} — ${new Date(d.at).toLocaleString('ru-RU', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`).join('\n');
    return `🛠 <b>Админ</b>\nПользователей: ${ids.length} (ru ${ru}, en ${en})\nЗанимались сегодня: ${active1}\nЗа 7 дней: ${active7}\nPro: ${pro}\n`
      + `Доступ: ${OPEN ? 'открыт всем' : `только белый список (${access.size} ID + владелец)`}\nЛимит ИИ: ${budget.LIMIT} в день на человека, у тебя сегодня осталось ${budget.left(cur)}`
      + (tried ? `\n\n🚫 <b>Пытались зайти</b> (бот им не ответил):\n${tried}\n\nЧтобы пустить — добавь ID в ALLOWED_USERS.` : '');
  }

  async function onCommand(u, cmd, arg) {
    switch (cmd) {
      case '/start':
      case '/lesson':
        return send(tx.practice, practiceKb());
      case '/stats': return send(statsText(u));
      case '/sets': return send(tx.setsTitle, setsMarkup(u));
      case '/times': return send(timesText(u), timesMarkup(u));
      case '/invite': return send(OPEN ? await inviteText(u) : tx.inviteClosed);
      case '/plan': return send(planText(u));
      case '/lang': return send(tx.chooseLang, langKb);
      case '/learn': return send(`${tx.pairSet(P.learn, P.from)}\n\n${tx.learnAsk}`, learnKb());
      case '/level': return askLevel(u);
      case '/admin': if (isOwner) return send(await adminText()); break;
      case '/grant': {
        // /grant <id> [дней] — выдать Pro (без дней) или продлить пробный период.
        if (!isOwner) break;
        const [id, days] = (arg || '').split(/\s+/);
        const x = id && (await getUser(id));
        if (!x) return send('Нет такого пользователя.');
        if (days) x.trialUntil = Math.max(now(), x.trialUntil || 0) + +days * DAY;
        else x.plan = x.plan === 'pro' ? 'free' : 'pro';
        await saveUser(x);
        return send(`Готово: ${esc(x.name || x.id)} — ${x.plan}, пробный до ${dateStr(x.trialUntil)}`);
      }
    }
    return send(tx.help());
  }

  async function onCallback(u, cb) {
    tg.call('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
    const [action, arg] = String(cb.data || '').split(':');
    const mid = cb.message?.message_id;
    const L = u.lesson;
    const live = L && String(L.pos) === arg; // кнопка относится к текущей фразе
    switch (action) {
      case 'lang': {
        if (!LANGS.includes(arg)) return;
        const first = !u.lang;
        u.lang = arg;
        use(u);
        tg.call('editMessageText', { chat_id: chat, message_id: mid, text: tx.langSet }).catch(() => {});
        if (APP_URL) tg.call('setChatMenuButton', { chat_id: chat, menu_button: { type: 'web_app', text: tx.openApp, web_app: { url: APP_URL } } }).catch(() => {});
        if (first) {
          await send(`${tx.help()}\n\n${isPro(u) ? tx.welcomeTrial(Math.ceil(((u.trialUntil || now()) - now()) / DAY)) : ''}`);
          return send(tx.learnAsk, learnKb());
        }
        return;
      }
      case 'learn':
        if (!LEARN.includes(arg)) return;
        return tg.call('editMessageText', { chat_id: chat, message_id: mid, text: tx.fromAsk(arg), parse_mode: 'HTML', reply_markup: fromKb(arg) }).catch(() => {});
      case 'from': {
        const L2 = arg.slice(0, 2), F2 = arg.slice(2, 4);
        if (!validPair(L2, F2)) return;
        switchPair(u, L2, F2);
        use(u);
        tg.call('editMessageText', { chat_id: chat, message_id: mid, text: tx.pairSet(P.learn, P.from), parse_mode: 'HTML' }).catch(() => {});
        return askLevel(u);
      }
      case 'lvl': {
        if (!setLevel(u, +arg)) return;
        use(u);
        tg.call('editMessageText', { chat_id: chat, message_id: mid, text: tx.levelSet(levelName(P.learn, P.level, lang)), parse_mode: 'HTML' }).catch(() => {});
        return send(tx.practice, practiceKb());
      }
      case 'more':
      case 'chat':
        clearKb(mid);
        return u.lesson ? resume(u, '') : startLesson(u);
      case 'slow': {
        const item = byId.get(arg);
        if (item) await sendVoice(item, true);
        return;
      }
      case 'set':
        if (sets().some((s) => s.id === arg)) u.settings.activeSet = arg;
        return tg.call('editMessageReplyMarkup', { chat_id: chat, message_id: mid, reply_markup: setsMarkup(u) }).catch(() => {});
      case 'time': {
        const h = +arg;
        const set = new Set(u.settings.times);
        set.has(h) ? set.delete(h) : set.add(h);
        u.settings.times = [...set];
        return tg.call('editMessageText', { chat_id: chat, message_id: mid, text: timesText(u), parse_mode: 'HTML', reply_markup: timesMarkup(u) }).catch(() => {});
      }
      case 'pause':
        u.settings.paused = !u.settings.paused;
        return tg.call('editMessageText', { chat_id: chat, message_id: mid, text: timesText(u), parse_mode: 'HTML', reply_markup: timesMarkup(u) }).catch(() => {});
    }
    if (!live) return clearKb(mid);
    const t = L.queue[L.pos];
    const item = byId.get(t.id);
    switch (action) {
      case 'hint': {
        if (L.stage !== 'ask') return;
        const w = tokens(answer(item));
        L.hinted = true;
        return send(`${tx.hintStart} <b>${esc(w.slice(0, Math.max(1, Math.floor(w.length / 3))).join(' '))} …</b>`);
      }
      case 'dunno':
        if (L.stage === 'ask') return onDunno(u);
        return;
      case 'accept':
        if (L.stage !== 'repeat') return;
        acceptInstead(u, t);
        return advance(u, `${tx.accepted}\n\n`);
      case 'known':
        if (L.stage !== 'intro') return;
        u.srs[item.id] = { lvl: 3, due: now() + INTERVALS[3], lapses: 0, seen: 1, last: now() };
        L.skip.push(item.id);
        return advance(u);
      case 'next':
        if (L.stage === 'intro') markIntroduced(u, item);
        return advance(u);
    }
  }

  // ---------- регистрация ----------
  // Сюда попадают только те, кого пропустил белый список (см. access.js).
  // Бонус за приглашение работает только в открытом режиме (ACCESS=open).
  async function register(from, startArg) {
    const id = String(from.id);
    const refBy = OPEN && /^ref_\d+$/.test(startArg || '') ? startArg.slice(4) : null;
    const referrer = refBy && refBy !== id ? await getUser(refBy) : null;
    const u = newUser(from, now());
    if (referrer) {
      u.refBy = referrer.id;
      u.trialUntil += REF_DAYS * DAY;
      normalize(referrer);
      referrer.refs = (referrer.refs || 0) + 1;
      referrer.trialUntil = Math.max(now(), referrer.trialUntil || 0) + REF_DAYS * DAY;
      await saveUser(referrer);
      tg.call('sendMessage', { chat_id: referrer.id, text: T(referrer.lang).invitedBonus }).catch(() => {});
    }
    await saveUser(u);
    await addToList('users', id);
    return u;
  }

  // ---------- входящие ----------
  async function handleUpdate(update) {
    const msg = update.message;
    const cb = update.callback_query;
    const from = (msg || cb)?.from;
    const c = msg?.chat || cb?.message?.chat;
    if (!from || !c || c.type !== 'private' || from.is_bot) return;
    // Чужим — молча ничего: ни ответа, ни записи в базу ученика, ни вызовов ИИ.
    if (!(await access.allowed(from.id))) {
      if (cb) tg.call('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      await access.noteDenied(from, now()).catch(() => {});
      return;
    }
    chat = String(c.id);

    const [cmd, ...rest] = (msg?.text || '').trim().split(/\s+/);
    const command = cmd?.startsWith('/') ? cmd.split('@')[0].toLowerCase() : null;
    const arg = rest.join(' ');

    let u = await getUser(from.id);
    if (!u) {
      u = await register(from, command === '/start' ? arg : '');
      if (!u) return;
      use(u);
      await send(tx.chooseLang, langKb);
      return;
    }
    normalize(u);
    isOwner = u.id === (await ownerId());
    use(u);
    if (update.update_id <= u.lastUpdate) return;
    u.lastUpdate = update.update_id;
    u.lastActive = now();
    u.blocked = false;

    try {
      if (!u.lang && !(cb && cb.data?.startsWith('lang:'))) await send(tx.chooseLang, langKb);
      else if (cb) await onCallback(u, cb);
      else if (command) await onCommand(u, command, arg);
      else if (msg.voice || msg.audio || msg.video_note) {
        if (!u.lesson) await startLesson(u, `${tx.letsStart}\n\n`);
        else if (!speech?.canHear) await send(tx.noVoice);
        else if (!voiceAllowed(u)) await send(tx.voiceLimit(FREE_VOICE));
        else if ((msg.voice || msg.audio || msg.video_note).duration > 60) await send(tx.tooLong);
        else if (!budget.take(u)) await send(tx.aiLimit(budget.LIMIT));
        else {
          tg.call('sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {});
          const media = msg.voice || msg.audio || msg.video_note;
          const blob = await tg.download(media.file_id);
          u.usage.voice++;
          const text = (await speech.transcribe(blob, 'voice.ogg', P.learn)).trim();
          if (!text) await send(tx.notHeard);
          else await onAnswer(u, text, msg.message_id, true);
        }
      } else if (msg.text) {
        if (!u.lesson) await startLesson(u);
        else await onAnswer(u, msg.text, msg.message_id, false);
      } else if (msg.photo) {
        await send(tx.photoSoon);
      }
    } catch (e) {
      console.error(e);
      await send(tx.error(esc(String(e.message || e).slice(0, 200)))).catch(() => {});
    } finally {
      await saveUser(u);
    }
  }

  // ---------- напоминания (раз в час, всем по их расписанию) ----------
  async function tick() {
    const ids = (await store.get('users')) || [];
    const owner = await ownerId();
    const { hour } = local(now());
    for (const id of ids) {
      const u = await getUser(id);
      if (!u || !u.lang || u.blocked) continue;
      if (!(await access.allowed(id))) continue; // убран из белого списка — не пишем
      normalize(u);
      if (u.settings.paused || !u.settings.times.includes(hour)) continue;
      if (now() - (u.lastActive || 0) < 90 * MIN) continue; // только что занимался — не дёргаем
      isOwner = u.id === owner;
      use(u);
      try {
        await send(tx.reminderApp(P.learn), practiceKb());
      } catch (e) {
        if (/blocked|deactivated|chat not found/i.test(String(e.message))) u.blocked = true;
        else console.error('tick', id, e);
      } finally {
        await saveUser(u);
      }
    }
  }

  return { handleUpdate, tick };
}
