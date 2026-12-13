// Тексты интерфейса бота: русский и английский.
import { BASE_ITEMS, SETS } from '../../app/content.js';
import { ITEMS_EN, INSTR_EN, SETS_EN } from './content_en.js';
import { langName, FLAG } from './langs.js';

const N = (ui) => (code, form) => langName(code, ui, form);
const nr = N('ru'), ne = N('en');

export const LANGS = ['ru', 'en'];

const RU = {
  chooseLang: 'Выбери язык заданий:\nChoose your language:',
  help: () => `<b>Tagid Li</b> (תגיד לי — «скажи мне») — иврит, английский или русский каждый день, по чуть-чуть.

<b>▶️ Заниматься</b> — там три режима:
🎤 <b>Тренировка</b> — фраза звучит сама, ты держишь 🎤 и отвечаешь вслух. Верно — сразу следующая; ошибка — покажу, какие слова не те, озвучу правильно, повторишь.
🎧 <b>Аудиоурок</b> — без рук, как Пимслер: слушаешь, отвечаешь в паузу, слышишь правильный ответ. Можно прислать файлом в чат — слушать в машине или на прогулке.
💬 <b>Разговор</b> — живой диалог с ИИ: врач, магазин, сосед, такси… Поправлю ошибки по ходу.

Учить можно любой язык с любого: /learn
Ступень — от Алефа до Далета (для английского и русского — A1–B2): /level
Можно и прямо в чате: я пишу фразу, ты отвечаешь <b>голосовым</b> или текстом.

/lesson — урок сейчас
/learn — какой язык учим
/level — ступень
/sets — наборы фраз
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
  qSay: (L) => `Как сказать ${nr(L, 'prep')}?`,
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
  answerIn: (L) => `Ответь ${nr(L, 'prep')} 🙂 Или нажми «🤷 Не помню».`,
  repeatIn: (L) => `Повтори фразу ${nr(L, 'prep')} 🙂 Или нажми «Дальше».`,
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
  why: '💡',
  altOk: 'Так тоже можно. Ещё вариант:',
  letsStart: 'Начнём урок 🙂',
  noVoice: 'Распознавание голоса пока не настроено — ответь текстом.',
  notHeard: 'Не расслышал 🙈 Попробуй ещё раз, поближе к микрофону.',
  photoSoon: 'Фото страниц из ульпана скоро научусь превращать в фразы. Пока — голосом или текстом 🙂',
  error: (m) => `⚠️ Что-то пошло не так: ${m}`,
  slow: '🐢 Медленнее',
  voiceLimit: (n) => `На сегодня бесплатные голосовые закончились (${n} в день). Отвечай текстом — проверка работает так же.\n\nБез ограничений: пригласи друга — /invite (+7 дней обоим).`,
  aiLimit: (n) => `На сегодня лимит голосовой проверки исчерпан (${n} обращений к ИИ в день). Отвечай текстом — сверка с ответом работает. Завтра лимит обновится.`,
  tooLong: 'Слишком длинное голосовое — ответ на фразу укладывается в минуту. Запиши короче или ответь текстом.',
  inviteClosed: '🔒 Бот сейчас закрыт: заниматься могут только те, кого добавил владелец. Чтобы добавить друга, пусть владелец впишет его Telegram ID в список.',
  invite: (link, n) => `🎁 <b>Пригласи друга</b>\nЗа каждого друга, который начнёт заниматься, — <b>+7 дней без ограничений</b> тебе и ему.\n\nТвоя ссылка:\n${link}\n\nПриглашено: ${n}`,
  invitedBonus: '🎁 Друг пришёл по твоей ссылке — тебе +7 дней без ограничений!',
  plan: (p) => `💳 <b>Тариф</b>: ${p.pro ? (p.paid ? 'Pro' : `пробный, до ${p.until}`) : 'бесплатный'}\n${p.pro ? 'Голосовые ответы без ограничений.' : `Голосовых ответов в день: ${p.limit}. Текстом — без ограничений.`}\n\nПодписка Pro скоро появится. Пока продлить пробный период можно приглашениями: /invite`,
  welcomeTrial: (days) => `🎁 У тебя ${days} дней без ограничений.`,
  langSet: 'Язык: русский 🇷🇺',
  openApp: '▶️ Заниматься',
  chatHere: '💬 Ответить здесь, в чате',
  practice: '👇 Нажми <b>▶️ Заниматься</b>: 🎤 тренировка голосом, 🎧 аудиоурок без рук, 💬 разговор с ИИ.',
  reminderApp: (L) => `⏰ <b>Время ${nr(L, 'gen')}!</b> Пара минут — и готово 👇`,
  learnAsk: 'Какой язык учим?',
  fromAsk: (L) => `Учим ${nr(L, 'nom')}. На каком языке давать задания?`,
  pairSet: (L, F) => `Учим: ${FLAG[L]} <b>${nr(L, 'nom')}</b> · задания: ${FLAG[F]} ${nr(F, 'prep')}\nПрогресс по каждой паре языков хранится отдельно.`,
  langBtn: (c) => `${FLAG[c]} ${nr(c, 'nom')[0].toUpperCase()}${nr(c, 'nom').slice(1)}`,
  levelAsk: (L, list) => `Выбери ступень (${nr(L, 'nom')}):\n\n${list.map((x) => `<b>${x.name}</b> — ${x.desc}`).join('\n')}\n\nНовые фразы берутся из выбранной ступени, повторение идёт по всем. Сменить можно в любой момент: /level`,
  levelSet: (name) => `Ступень: <b>${name}</b> ✅`,
};

const EN = {
  chooseLang: 'Выбери язык заданий:\nChoose your language:',
  help: () => `<b>Tagid Li</b> (תגיד לי — “tell me”) — a little Hebrew, English or Russian every day.

<b>▶️ Practice</b> has three modes:
🎤 <b>Training</b> — the phrase is spoken for you, you hold 🎤 and answer out loud. Right — the next one comes at once; wrong — I show which words are off, play it correctly, and you repeat.
🎧 <b>Audio lesson</b> — hands-free, Pimsleur style: listen, answer in the pause, hear the right answer. Send it to the chat as a file for the car or a walk.
💬 <b>Conversation</b> — a real dialogue with AI: doctor, shop, neighbour, taxi… I correct mistakes as we go.

Learn any of the three languages from any other: /learn
Pick your level — Aleph to Dalet for Hebrew, A1–B2 for English and Russian: /level
Or right here in chat: I send a phrase, you answer with a <b>voice message</b> or text.

/lesson — start a lesson
/learn — which language to learn
/level — your level
/sets — phrase sets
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
  qSay: (L) => `How do you say it ${ne(L, 'prep')}?`,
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
  answerIn: (L) => `Answer ${ne(L, 'prep')} 🙂 Or tap “🤷 Don’t know”.`,
  repeatIn: (L) => `Repeat the phrase ${ne(L, 'prep')} 🙂 Or tap “Next”.`,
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
  why: '💡',
  altOk: 'That works too. Another way:',
  letsStart: 'Let’s start a lesson 🙂',
  noVoice: 'Voice recognition isn’t set up yet — please answer with text.',
  notHeard: 'Couldn’t hear that 🙈 Try again, closer to the mic.',
  photoSoon: 'Soon I’ll be able to turn photos of your ulpan pages into phrases. For now — voice or text 🙂',
  error: (m) => `⚠️ Something went wrong: ${m}`,
  slow: '🐢 Slower',
  voiceLimit: (n) => `You’ve used today’s free voice answers (${n} a day). Keep going with text — checking works the same.\n\nFor unlimited: invite a friend — /invite (+7 days for both of you).`,
  aiLimit: (n) => `You’ve reached today’s limit for voice checking (${n} AI requests a day). Keep going with text — answers are still checked. The limit resets tomorrow.`,
  tooLong: 'That voice message is too long — an answer fits in a minute. Record a shorter one or type it.',
  inviteClosed: '🔒 The bot is private right now: only people added by the owner can use it. To add a friend, the owner puts their Telegram ID on the list.',
  invite: (link, n) => `🎁 <b>Invite a friend</b>\nFor every friend who starts learning — <b>+7 days unlimited</b> for you and for them.\n\nYour link:\n${link}\n\nInvited: ${n}`,
  invitedBonus: '🎁 A friend joined with your link — +7 days unlimited for you!',
  plan: (p) => `💳 <b>Plan</b>: ${p.pro ? (p.paid ? 'Pro' : `trial, until ${p.until}`) : 'free'}\n${p.pro ? 'Unlimited voice answers.' : `Voice answers per day: ${p.limit}. Text answers are unlimited.`}\n\nPro subscription is coming soon. For now you can extend your trial by inviting friends: /invite`,
  welcomeTrial: (days) => `🎁 You have ${days} days unlimited.`,
  langSet: 'Language: English 🇬🇧',
  openApp: '▶️ Practice',
  chatHere: '💬 Answer here in chat',
  practice: '👇 Tap <b>▶️ Practice</b>: 🎤 voice training, 🎧 hands-free audio lesson, 💬 AI conversation.',
  reminderApp: (L) => `⏰ <b>${ne(L, 'nom')} time!</b> Just a couple of minutes 👇`,
  learnAsk: 'Which language do you want to learn?',
  fromAsk: (L) => `Learning ${ne(L, 'nom')}. Which language should the tasks be in?`,
  pairSet: (L, F) => `Learning: ${FLAG[L]} <b>${ne(L, 'nom')}</b> · tasks: ${FLAG[F]} ${ne(F, 'prep')}\nProgress is kept separately for each language pair.`,
  langBtn: (c) => `${FLAG[c]} ${ne(c, 'nom')}`,
  levelAsk: (L, list) => `Pick your ${ne(L, 'nom')} level:\n\n${list.map((x) => `<b>${x.name}</b> — ${x.desc}`).join('\n')}\n\nNew phrases come from the chosen level; reviews cover everything. Change it any time: /level`,
  levelSet: (name) => `Level: <b>${name}</b> ✅`,
};

const DICT = { ru: RU, en: EN };
export const T = (lang) => DICT[lang] || RU;

// Для проверки: у всех ли фраз есть английский вариант.
export const missingEn = () => BASE_ITEMS.filter((i) => i.kind !== 'transform' && !ITEMS_EN[i.id]).map((i) => i.id)
  .concat(BASE_ITEMS.filter((i) => i.kind === 'transform' && !INSTR_EN[i.ru]).map((i) => i.id))
  .concat(SETS.filter((s) => !SETS_EN[s.id]).map((s) => s.id));

export const COMMANDS = {
  ru: [
    { command: 'lesson', description: 'Урок сейчас' },
    { command: 'learn', description: 'Какой язык учим' },
    { command: 'level', description: 'Ступень (Алеф–Далет, A1–B2)' },
    { command: 'sets', description: 'Наборы фраз' },
    { command: 'times', description: 'Когда напоминать' },
    { command: 'stats', description: 'Статистика' },
    { command: 'invite', description: 'Пригласить друга' },
    { command: 'plan', description: 'Мой тариф' },
    { command: 'lang', description: 'Язык / Language' },
  ],
  en: [
    { command: 'lesson', description: 'Start a lesson' },
    { command: 'learn', description: 'Which language to learn' },
    { command: 'level', description: 'Your level (Aleph–Dalet, A1–B2)' },
    { command: 'sets', description: 'Phrase sets' },
    { command: 'times', description: 'Reminder times' },
    { command: 'stats', description: 'Your progress' },
    { command: 'invite', description: 'Invite a friend' },
    { command: 'plan', description: 'Your plan' },
    { command: 'lang', description: 'Language / Язык' },
  ],
};
