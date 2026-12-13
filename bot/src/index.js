// Cloudflare Worker: вебхук Telegram + почасовые напоминания.
// Секреты (задаются через `wrangler secret put`, в коде их нет):
//   TELEGRAM_TOKEN  — токен от @BotFather
//   WEBHOOK_SECRET  — случайная строка, чтобы чужие не слали запросы в вебхук
//   OPENAI_API_KEY  — распознавание голосовых и озвучка
//   OWNER_ID        — (желательно) твой Telegram id: владелец, Pro навсегда, /admin
//   ALLOWED_USERS   — Telegram ID, кому можно пользоваться (через запятую); остальным — тишина
// Переменные в wrangler.toml: ACCESS = "allowlist" | "open", AI_PER_DAY, FREE_VOICE_PER_DAY.
import { createBot } from './bot.js';
import { telegram } from './tg.js';
import { openaiSpeech } from './speech.js';
import { d1Store } from './store.js';
import { COMMANDS } from './i18n.js';
import { createApi } from './api.js';
import { openaiChat } from './ai.js';
import MINIAPP_HTML from '../miniapp/index.html';

const makeBot = (env) => createBot({ tg: telegram(env.TELEGRAM_TOKEN), speech: openaiSpeech(env), ai: openaiChat(env), store: d1Store(env.DB), env });

const DESCRIPTION = {
  ru: 'Иврит, английский или русский — каждый день, голосом. Фраза звучит, ты отвечаешь вслух; ошибся — покажу, где, и озвучу правильно. Аудиоуроки для прогулки и машины, разговоры с ИИ.',
  en: 'Hebrew, English or Russian — every day, by voice. Hear a phrase, answer out loud; get it wrong and I show where and play it right. Hands-free audio lessons and AI conversations.',
};
const SHORT = { ru: 'Иврит, английский, русский — голосом, каждый день', en: 'Hebrew, English, Russian — speak a little every day' };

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
    if (url.pathname === '/app' || url.pathname === '/app/') {
      return new Response(MINIAPP_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
    }
    if (url.pathname.startsWith('/api/')) {
      const api = createApi({ store: d1Store(env.DB), speech: openaiSpeech(env), ai: openaiChat(env), tg: telegram(env.TELEGRAM_TOKEN), env, cache: typeof caches !== 'undefined' ? caches.default : null });
      return api.handle(req, url);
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
      // По умолчанию — английский, для русскоязычных Telegram — русский.
      for (const lang of ['en', 'ru']) {
        const lc = lang === 'en' ? {} : { language_code: 'ru' };
        out[`commands_${lang}`] = await tg.call('setMyCommands', { commands: COMMANDS[lang], ...lc });
        out[`description_${lang}`] = await tg.call('setMyDescription', { description: DESCRIPTION[lang], ...lc });
        out[`short_${lang}`] = await tg.call('setMyShortDescription', { short_description: SHORT[lang], ...lc });
      }
      // Кнопка меню слева от поля ввода — открывает тренировку.
      out.menu = await tg.call('setChatMenuButton', { menu_button: { type: 'web_app', text: '▶️ Practice', web_app: { url: `${url.origin}/app` } } });
      out.me = await tg.call('getMe');
      await d1Store(env.DB).put('botname', out.me.username);
      return Response.json(out);
    }
    return new Response('ok');
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(makeBot(env).tick().catch((e) => console.error(e)));
  },
};
