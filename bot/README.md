# Telegram-бот «Од паам» (עוד פעם — «ещё раз»)

Тот же метод, что в веб-приложении, но в Telegram:
бот пишет фразу по-русски → ты отвечаешь **голосовым** (или текстом) на иврите →
верно: 👍 и сразу следующая; ошибка: правильный вариант текстом и голосом → повторяешь вслух → дальше.
Несколько раз в день бот сам присылает урок — первая фраза видна прямо в уведомлении.

## Как устроено

- Cloudflare Worker (бесплатный тариф): вебхук Telegram + напоминания раз в час (`crons`).
- Прогресс — в Cloudflare D1 (таблица `kv`).
- Голос: OpenAI — `gpt-4o-transcribe` (распознавание иврита) и `gpt-4o-mini-tts`, мужской голос `onyx`.
  Озвучка каждой фразы генерируется один раз и дальше берётся из кеша Telegram.
- Фразы и наборы — общие с приложением: `app/content.js`.
- Бот личный: отвечает только тому, кто первым нажал /start.

## Секреты

В репозитории их нет. Они задаются только так и хранятся в Cloudflare:

```
npx wrangler secret put TELEGRAM_TOKEN    # от @BotFather
npx wrangler secret put OPENAI_API_KEY    # platform.openai.com → API keys
npx wrangler secret put WEBHOOK_SECRET    # любая длинная случайная строка
```

## Установка (один раз)

```
cd bot
npx wrangler login
npx wrangler d1 create odpaam        # вписать database_id в wrangler.toml
npx wrangler deploy
curl -X POST -H "x-setup-key: <WEBHOOK_SECRET>" https://odpaam-bot.<аккаунт>.workers.dev/setup
```

Потом в Telegram открыть бота и нажать /start.

## Команды бота

/lesson — урок сейчас · /sets — что учим · /times — когда напоминать (время Израиля) · /stats — статистика

## Чтобы бот «выскакивал» при входе в Telegram

iPhone → Команды → Автоматизация → «+» → **Приложение** → Telegram → «Открыто» → «Выполнять сразу» →
действие **«Открыть URL»**: `tg://resolve?domain=OdPaamBot`.
