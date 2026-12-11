// Тексты интерфейса бота: русский и английский.
import { BASE_ITEMS, SETS } from '../../app/content.js';
import { ITEMS_EN, INSTR_EN, SETS_EN } from './content_en.js';

export const LANGS = ['ru', 'en'];

const RU = {
  chooseLang: 'Выбери язык заданий:\nChoose your language:',
  help: (bot) => `<b>Tagid Li</b> (תגיד לי — «скажи мне») — иврит каждый день, по чуть-чуть.

<b>▶️ Заниматься</b> — тренировка: фраза звучит сама, ты держишь 🎤 и отвечаешь на иврите.
Или прямо в чате: я пишу фразу по-русски, ты отвечаешь <b>голосовым</b> (или текстом).
✅ Правильно — сразу следующая.
❌ Ошибка — покажу, какие слова не те, озвучу правильный вариант, ты повторишь вслух.

Несколько раз в день я сам присылаю урок — первая фраза видна прямо в уведомлении.

/lesson — урок сейчас
/sets — что учим
/times — когда напоминать
/stats — статистика
/invite — пригласить друга
/plan — мой тариф
/lang — язык (русский / English)`,
  lessonHead: (r, n) => `Урок · ${[r && `повторить: ${r}`, n && `новых: ${n}`].filter(Boolean).join(', ')}`,
  allDone: 'Всё повторено, новых фраз в наборах нет. 🎉',
  newPhrase: 'Новая фраза',
  listenRepeat: 'Послушай и повтори вслух 🎤',
  known: 'Я это уже знаю',
  next: 'Дальше ➡️',
  hint: '💡 Подсказка',
  dunno: '🤷 Не помню',
  tip: '🎤 Ответь голосовым или текстом',
  again: 'ещё раз · ',
  qSay: 'Как сказать на иврите?',
  qSit: 'Ситуация — что скажешь?',
  great: '✓ Отлично!',
  willReturn: 'Ничего, эта фраза ещё вернётся.',
  almost: '🟡 <b>Почти</b>',
  wrong: '❌ <b>Не так</b>',
  you: 'Ты',
  need: 'Нужно',
  repeatVoice: 'Послушай и повтори голосом 🎤',
  accept: '✅ Я сказал правильно, засчитать',
  skip: 'Пропустить ➡️',
  oneMore: 'Ещё разок 🙂',
  correctIs: 'Правильно так:',
  accepted: '✅ Засчитано.',
  hintStart: '💡 Начало:',
  answerHebrew: 'Ответь на иврите 🙂 Или нажми «🤷 Не помню».',
  repeatHebrew: 'Повтори фразу на иврите 🙂 Или нажми «Дальше».',
  done: (first, total, streak, next) => `🎉 <b>Урок готов!</b>\n${total ? `С первого раза: <b>${first} из ${total}</b>\n` : ''}Серия: ${streak} дн.${next ? `\nСледующее напоминание — ${next}.` : ''}`,
  todayAt: (h) => `сегодня в ${h}:00`,
  tomorrowAt: (h) => `завтра в ${h}:00`,
  more: 'Ещё урок ▶️',
  stats: (s) => `📊 <b>Статистика</b>\nСерия: ${s.streak} дн.\nВыучено фраз: ${s.learned} из ${s.all}\nЖдут повторения: ${s.due}\nОтветов: ${s.tasks}, с первого раза ${s.pct}%\nУроков: ${s.lessons}`,
  setsTitle: '📚 <b>Что учим</b>\nНовые фразы берутся из выбранного набора, потом из следующих.',
  times: (paused, list) => `⏰ <b>Напоминания</b> (время Израиля)\n${paused ? 'Сейчас на паузе.' : `Сейчас: ${list || 'нет'}`}\nНажми на час, чтобы включить или выключить.`,
  pause: '⏸ Пауза напоминаний',
  unpause: '▶️ Включить напоминания',
  resume: '⏰ Продолжим? Ты остановился здесь:',
  reminder: '⏰ <b>Время иврита!</b>',
  letsStart: 'Начнём урок 🙂',
  noVoice: 'Распознавание голоса пока не настроено — ответь текстом.',
  notHeard: 'Не расслышал 🙈 Попробуй ещё раз, поближе к микрофону.',
  photoSoon: 'Фото страниц из ульпана скоро научусь превращать в фразы. Пока — голосом или текстом 🙂',
  error: (m) => `⚠️ Что-то пошло не так: ${m}`,
  slow: '🐢 Медленнее',
  voiceLimit: (n) => `На сегодня бесплатные голосовые закончились (${n} в день). Отвечай текстом — проверка работает так же.\n\nБез ограничений: пригласи друга — /invite (+7 дней обоим).`,
  waitlist: 'Бот сейчас в закрытом тесте. Я записал тебя в список ожидания — напишу, как только откроемся. 🙌\n\nЕсли у тебя есть приглашение от друга — открой его ссылку.',
  invite: (link, n) => `🎁 <b>Пригласи друга</b>\nЗа каждого друга, который начнёт заниматься, — <b>+7 дней без ограничений</b> тебе и ему.\n\nТвоя ссылка:\n${link}\n\nПриглашено: ${n}`,
  invitedBonus: '🎁 Друг пришёл по твоей ссылке — тебе +7 дней без ограничений!',
  plan: (p) => `💳 <b>Тариф</b>: ${p.pro ? (p.paid ? 'Pro' : `пробный, до ${p.until}`) : 'бесплатный'}\n${p.pro ? 'Голосовые ответы без ограничений.' : `Голосовых ответов в день: ${p.limit}. Текстом — без ограничений.`}\n\nПодписка Pro скоро появится. Пока продлить пробный период можно приглашениями: /invite`,
  welcomeTrial: (days) => `🎁 У тебя ${days} дней без ограничений.`,
  langSet: 'Язык: русский 🇷🇺',
  openApp: '▶️ Заниматься',
  chatHere: '💬 Ответить здесь, в чате',
  practice: '👇 Нажми <b>▶️ Заниматься</b>: фразы озвучены, отвечаешь голосом одной кнопкой, следующая открывается сама.',
  reminderApp: '⏰ <b>Время иврита!</b> Пара минут — и готово 👇',
};

const EN = {
  chooseLang: 'Выбери язык заданий:\nChoose your language:',
  help: () => `<b>Tagid Li</b> (תגיד לי — “tell me”) — a little Hebrew every day.

<b>▶️ Practice</b> — the phrase is spoken for you, you hold 🎤 and answer in Hebrew.
Or right here in chat: I send a phrase in English, you answer with a <b>voice message</b> (or text).
✅ Right — the next one comes right away.
❌ Mistake — I show which words are off, play the correct version, and you repeat it out loud.

A few times a day I send you a lesson myself — the first phrase shows right in the notification.

/lesson — start a lesson
/sets — what we’re learning
/times — reminder times
/stats — your progress
/invite — invite a friend
/plan — your plan
/lang — language (English / русский)`,
  lessonHead: (r, n) => `Lesson · ${[r && `review: ${r}`, n && `new: ${n}`].filter(Boolean).join(', ')}`,
  allDone: 'Everything is reviewed and there are no new phrases left. 🎉',
  newPhrase: 'New phrase',
  listenRepeat: 'Listen and repeat out loud 🎤',
  known: 'I know this',
  next: 'Next ➡️',
  hint: '💡 Hint',
  dunno: '🤷 Don’t know',
  tip: '🎤 Answer with a voice message or text',
  again: 'again · ',
  qSay: 'How do you say it in Hebrew?',
  qSit: 'Situation — what would you say?',
  great: '✓ Great!',
  willReturn: 'No worries, this one will come back.',
  almost: '🟡 <b>Almost</b>',
  wrong: '❌ <b>Not quite</b>',
  you: 'You',
  need: 'Correct',
  repeatVoice: 'Listen and repeat it by voice 🎤',
  accept: '✅ I said it right, count it',
  skip: 'Skip ➡️',
  oneMore: 'One more time 🙂',
  correctIs: 'Here’s how to say it:',
  accepted: '✅ Counted.',
  hintStart: '💡 Starts with:',
  answerHebrew: 'Answer in Hebrew 🙂 Or tap “🤷 Don’t know”.',
  repeatHebrew: 'Repeat the phrase in Hebrew 🙂 Or tap “Next”.',
  done: (first, total, streak, next) => `🎉 <b>Lesson done!</b>\n${total ? `First try: <b>${first} of ${total}</b>\n` : ''}Streak: ${streak} day${streak === 1 ? '' : 's'}.${next ? `\nNext reminder — ${next}.` : ''}`,
  todayAt: (h) => `today at ${h}:00`,
  tomorrowAt: (h) => `tomorrow at ${h}:00`,
  more: 'Another lesson ▶️',
  stats: (s) => `📊 <b>Progress</b>\nStreak: ${s.streak} days\nPhrases learned: ${s.learned} of ${s.all}\nWaiting for review: ${s.due}\nAnswers: ${s.tasks}, first try ${s.pct}%\nLessons: ${s.lessons}`,
  setsTitle: '📚 <b>What we’re learning</b>\nNew phrases come from the selected set, then from the next ones.',
  times: (paused, list) => `⏰ <b>Reminders</b> (Israel time)\n${paused ? 'Paused right now.' : `Now: ${list || 'none'}`}\nTap an hour to turn it on or off.`,
  pause: '⏸ Pause reminders',
  unpause: '▶️ Turn reminders on',
  resume: '⏰ Shall we continue? You stopped here:',
  reminder: '⏰ <b>Hebrew time!</b>',
  letsStart: 'Let’s start a lesson 🙂',
  noVoice: 'Voice recognition isn’t set up yet — please answer with text.',
  notHeard: 'Couldn’t hear that 🙈 Try again, closer to the mic.',
  photoSoon: 'Soon I’ll be able to turn photos of your ulpan pages into phrases. For now — voice or text 🙂',
  error: (m) => `⚠️ Something went wrong: ${m}`,
  slow: '🐢 Slower',
  voiceLimit: (n) => `You’ve used today’s free voice answers (${n} a day). Keep going with text — checking works the same.\n\nFor unlimited: invite a friend — /invite (+7 days for both of you).`,
  waitlist: 'The bot is in closed testing right now. I’ve added you to the waitlist and will message you as soon as we open. 🙌\n\nIf a friend sent you an invite — open their link.',
  invite: (link, n) => `🎁 <b>Invite a friend</b>\nFor every friend who starts learning — <b>+7 days unlimited</b> for you and for them.\n\nYour link:\n${link}\n\nInvited: ${n}`,
  invitedBonus: '🎁 A friend joined with your link — +7 days unlimited for you!',
  plan: (p) => `💳 <b>Plan</b>: ${p.pro ? (p.paid ? 'Pro' : `trial, until ${p.until}`) : 'free'}\n${p.pro ? 'Unlimited voice answers.' : `Voice answers per day: ${p.limit}. Text answers are unlimited.`}\n\nPro subscription is coming soon. For now you can extend your trial by inviting friends: /invite`,
  welcomeTrial: (days) => `🎁 You have ${days} days unlimited.`,
  langSet: 'Language: English 🇬🇧',
  openApp: '▶️ Practice',
  chatHere: '💬 Answer here in chat',
  practice: '👇 Tap <b>▶️ Practice</b>: phrases are spoken for you, you answer by voice with one button, and the next one opens by itself.',
  reminderApp: '⏰ <b>Hebrew time!</b> Just a couple of minutes 👇',
};

const DICT = { ru: RU, en: EN };
export const T = (lang) => DICT[lang] || RU;

// Задание и подсказка на языке пользователя.
export function itemText(item, lang) {
  if (lang !== 'en') return { q: item.ru, note: item.note || '' };
  if (item.kind === 'transform') return { q: INSTR_EN[item.ru] || item.ru, note: '' };
  const e = ITEMS_EN[item.id];
  return { q: e?.[0] || item.ru, note: e ? e[1] : item.note || '' };
}
export function setTitle(set, lang) {
  return lang === 'en' ? SETS_EN[set.id]?.[0] || set.title : set.title;
}

// Для проверки: у всех ли фраз есть английский вариант.
export const missingEn = () => BASE_ITEMS.filter((i) => i.kind !== 'transform' && !ITEMS_EN[i.id]).map((i) => i.id)
  .concat(BASE_ITEMS.filter((i) => i.kind === 'transform' && !INSTR_EN[i.ru]).map((i) => i.id))
  .concat(SETS.filter((s) => !SETS_EN[s.id]).map((s) => s.id));

export const COMMANDS = {
  ru: [
    { command: 'lesson', description: 'Урок сейчас' },
    { command: 'sets', description: 'Что учим' },
    { command: 'times', description: 'Когда напоминать' },
    { command: 'stats', description: 'Статистика' },
    { command: 'invite', description: 'Пригласить друга' },
    { command: 'plan', description: 'Мой тариф' },
    { command: 'lang', description: 'Язык / Language' },
  ],
  en: [
    { command: 'lesson', description: 'Start a lesson' },
    { command: 'sets', description: 'What we’re learning' },
    { command: 'times', description: 'Reminder times' },
    { command: 'stats', description: 'Your progress' },
    { command: 'invite', description: 'Invite a friend' },
    { command: 'plan', description: 'Your plan' },
    { command: 'lang', description: 'Language / Язык' },
  ],
};
