// Cloudflare Worker: вебхук Telegram + почасовые напоминания.
// Секреты (задаются через `wrangler secret put`, в коде их нет):
//   TELEGRAM_TOKEN  — токен от @BotFather
//   WEBHOOK_SECRET  — случайная строка, чтобы чужие не слали запросы в вебхук
//   OPENAI_API_KEY  — распознавание голосовых и озвучка
import { createBot } from './bot.js';
import { telegram } from './tg.js';
import { openaiSpeech } from './speech.js';
import { d1Store } from './store.js';

const makeBot = (env) => createBot({ tg: telegram(env.TELEGRAM_TOKEN), speech: openaiSpeech(env), store: d1Store(env.DB), env });

const COMMANDS = [
  { command: 'lesson', description: 'Урок сейчас' },
  { command: 'sets', description: 'Что учим' },
  { command: 'times', description: 'Когда напоминать' },
  { command: 'stats', description: 'Статистика' },
  { command: 'help', description: 'Как это работает' },
];

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === '/webhook' && req.method === 'POST') {
      if (!env.WEBHOOK_SECRET || req.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) {
        return new Response('forbidden', { status: 403 });
      }
      const update = await req.json();
      // Отвечаем Telegram сразу, а распознавание/озвучку делаем в фоне — иначе он шлёт повторы.
      ctx.waitUntil(makeBot(env).handleUpdate(update).catch((e) => console.error(e)));
      return new Response('ok');
    }
    if (url.pathname === '/setup' && req.method === 'POST') {
      if (!env.WEBHOOK_SECRET || req.headers.get('x-setup-key') !== env.WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
      const tg = telegram(env.TELEGRAM_TOKEN);
      const out = {};
      out.webhook = await tg.call('setWebhook', {
        url: `${url.origin}/webhook`,
        secret_token: env.WEBHOOK_SECRET,
        allowed_updates: ['message', 'callback_query'],
        drop_pending_updates: true,
      });
      out.commands = await tg.call('setMyCommands', { commands: COMMANDS });
      out.description = await tg.call('setMyDescription', { description: 'Иврит каждый день: я пишу фразу по-русски, ты отвечаешь голосовым на иврите. Ошибся — озвучу правильно, повторишь.' });
      out.short = await tg.call('setMyShortDescription', { short_description: 'Иврит голосом, по чуть-чуть каждый день' });
      out.me = await tg.call('getMe');
      return Response.json(out);
    }
    return new Response('ok');
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(makeBot(env).tick().catch((e) => console.error(e)));
  },
};
