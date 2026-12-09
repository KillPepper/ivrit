// Проверка ответов и генерация новых фраз через Claude API.
// Ключ хранится только в localStorage этого устройства.
import Anthropic from 'https://esm.sh/@anthropic-ai/sdk@1.11.0';

export const MODELS = {
  'claude-opus-5-5': 'Claude Opus 5.5 — лучшее качество',
  'claude-sonnet-5-5': 'Claude Sonnet 5.5 — дешевле',
  'claude-haiku-5-5': 'Claude Haiku 5.5 — самый дешёвый',
};

let cached = { key: null, client: null };
function getClient(apiKey) {
  if (cached.key !== apiKey) {
    cached = { key: apiKey, client: new Anthropic({ apiKey, dangerouslyAllowBrowser: true }) };
  }
  return cached.client;
}

function systemPrompt(settings) {
  const g = settings.gender === 'f' ? 'женщина (первое лицо — женский род)' : 'мужчина (первое лицо — мужской род)';
  return `Ты — репетитор разговорного иврита для русскоязычного ученика, живущего в Израиле.
Ученик закончил ульпан Алеф, Бет и часть Гимеля: грамматику и словарь в целом знает, но мало практикуется, поэтому медленно собирает фразы в речи. Цель — беглый бытовой разговорный иврит. Ученик: ${g}.
Правила:
- Ответ ученика часто приходит из распознавания речи: игнорируй пунктуацию, пробелы, мелкие орфографические и «диктовочные» ошибки (например, похожие по звучанию буквы), если на слух фраза была бы правильной.
- Принимай любую естественную и грамматически правильную формулировку, не только эталонную.
- Иврит пиши без огласовок, в современном разговорном стиле, как сказал бы израильтянин.
- Объяснения — по-русски, коротко (1–2 предложения), по делу, без похвал и воды.`;
}

const EVAL_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['correct', 'minor', 'wrong'] },
    corrected: { type: 'string' },
    explanation: { type: 'string' },
    natural: { type: 'string' },
  },
  required: ['verdict', 'corrected', 'explanation', 'natural'],
  additionalProperties: false,
};

const GEN_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['say', 'situation', 'transform'] },
          topic: { type: 'string', enum: ['kids', 'doctor', 'shop', 'home', 'office', 'phone', 'talk', 'work', 'opinion', 'city', 'grammar'] },
          ru: { type: 'string' },
          src: { type: 'string' },
          he: { type: 'string' },
          alt: { type: 'array', items: { type: 'string' } },
          note: { type: 'string' },
        },
        required: ['kind', 'topic', 'ru', 'src', 'he', 'alt', 'note'],
        additionalProperties: false,
      },
    },
  },
  required: ['items'],
  additionalProperties: false,
};

const PAIRS_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          ru: { type: 'string' },
          he: { type: 'string' },
          alt: { type: 'array', items: { type: 'string' } },
          note: { type: 'string' },
        },
        required: ['ru', 'he', 'alt', 'note'],
        additionalProperties: false,
      },
    },
  },
  required: ['items'],
  additionalProperties: false,
};

const PAIRS_RULES = `Для каждой фразы:
- ru: фраза по-русски (если исходник на другом языке — переведи на русский; явные опечатки исправь);
- he: перевод на естественный современный разговорный иврит, без огласовок, как сказал бы израильтянин;
- alt: 0–1 другой естественный вариант;
- note: короткая подсказка по-русски о ключевой конструкции или слове (или пустая строка).
Имена людей и мест можно заменить на израильские, если так естественнее. Сохраняй порядок фраз. Диалоги вида «вопрос — ответ» оставляй одной карточкой.`;

async function callJSON(settings, { prompt, content, schema, effort, maxTokens }) {
  const client = getClient(settings.apiKey);
  const params = {
    model: settings.model,
    max_tokens: maxTokens,
    system: systemPrompt(settings),
    output_config: { effort, format: { type: 'json_schema', schema } },
    messages: [{ role: 'user', content: content || prompt }],
  };
  let res;
  try {
    if (settings.model === 'claude-haiku-5-5') {
      res = await client.messages.create(params);
    } else {
      // При отказе модели запрос автоматически повторяется на рекомендованной резервной модели.
      res = await client.beta.messages.create({
        ...params,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      });
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('неверный API-ключ');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('у ключа нет доступа к этой модели');
    if (e instanceof Anthropic.RateLimitError) throw new Error('превышен лимит запросов, попробуй позже');
    if (e instanceof Anthropic.BadRequestError) throw new Error(e.error?.error?.message || e.message);
    if (e instanceof Anthropic.APIConnectionError) throw new Error('нет связи с сервером');
    if (e instanceof Anthropic.APIError) throw new Error(`ошибка API (${e.status})`);
    throw e;
  }
  if (res.stop_reason === 'refusal') throw new Error('Модель отказалась отвечать на этот запрос.');
  if (res.stop_reason === 'max_tokens') throw new Error('Ответ модели обрезан (max_tokens).');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return JSON.parse(text);
}

export function describeTask(item) {
  if (item.kind === 'say') return `Задание: скажи на иврите: «${item.ru}»`;
  if (item.kind === 'situation') return `Задание (ситуация): ${item.ru}\nУченик должен сказать подходящую реплику на иврите.`;
  return `Задание: ${item.ru}. Исходная фраза: ${item.src}`;
}

export async function evaluate(settings, item, answer) {
  const prompt = `${describeTask(item)}
Эталон: ${item.he}${item.alt?.length ? `\nДругие допустимые варианты: ${item.alt.join(' | ')}` : ''}
Ответ ученика: ${answer}

Оцени ответ:
- verdict: "correct" — правильно и естественно (возможно, иначе, чем эталон); "minor" — смысл передан, но есть мелкая ошибка (род, предлог, форма глагола, порядок слов) или звучит неестественно; "wrong" — смысл не передан, грубые ошибки или ответ не на иврите.
- corrected: ответ ученика с минимальными исправлениями (если "correct" — сам ответ без изменений).
- explanation: по-русски, что не так и почему (если "correct" — пустая строка или короткое полезное замечание).
- natural: как это сказал бы израильтянин в жизни (одна фраза).`;
  return callJSON(settings, { prompt, schema: EVAL_SCHEMA, effort: 'low', maxTokens: 4000 });
}

export async function generate(settings, { count, mistakes, known }) {
  const prompt = `Сгенерируй ${count} новых учебных карточек для этого ученика.
Состав: примерно половина kind="say" (ru — русская фраза, he — перевод), треть kind="situation" (ru — описание бытовой ситуации от второго лица, he — образцовая реплика), остальное kind="transform" (ru — инструкция по-русски вроде «Скажи в прошедшем времени», src — исходная фраза на иврите, he — результат).
Для say и situation поле src — пустая строка. alt — 0–2 других естественных варианта. note — короткая подсказка по-русски о ключевом слове или конструкции (или пустая строка).
Уровень B1–B2: частотные разговорные блоки, связки (כי, למרות ש, אם, אילו, נראה לי ש, בעצם, העניין הוא ש), глаголы в разных временах и биньянах, местоимённые окончания (לי, אותו, שלה, איתו). Темы — реальная жизнь в Израиле: дети и школа, врач, магазин, ремонт, учреждения, звонки, соседи, работа.
Фразы короткие (до 12 слов), такие, что нужны в жизни завтра.
${mistakes.length ? `Недавние ошибки ученика (сделай часть карточек на те же конструкции, но с другими фразами):\n${mistakes.map((m) => `- задание: ${m.task}; ответ: ${m.answer}; правильно: ${m.corrected}`).join('\n')}` : ''}
Не повторяй эти фразы: ${known.slice(-80).join(' | ')}`;
  const out = await callJSON(settings, { prompt, schema: GEN_SCHEMA, effort: 'medium', maxTokens: 16000 });
  return out.items;
}

export async function translateLines(settings, lines) {
  const out = [];
  for (let i = 0; i < lines.length; i += 40) {
    const chunk = lines.slice(i, i + 40);
    const prompt = `Сделай учебные карточки из этих фраз (${chunk.length} шт., по одной карточке на строку).\n${PAIRS_RULES}\n\nФразы:\n${chunk.map((l, k) => `${k + 1}. ${l}`).join('\n')}`;
    const res = await callJSON(settings, { prompt, schema: PAIRS_SCHEMA, effort: 'medium', maxTokens: 16000 });
    out.push(...res.items);
  }
  return out;
}

export async function extractFromImage(settings, jpegBase64) {
  const content = [
    { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpegBase64 } },
    {
      type: 'text',
      text: `На фото учебный лист с фразами (часто две колонки: русский и перевод на другой язык). Возьми все фразы по порядку. Если есть русская колонка — бери русские фразы оттуда, перевод на другом языке игнорируй. Сделай из каждой учебную карточку.\n${PAIRS_RULES}`,
    },
  ];
  const res = await callJSON(settings, { content, schema: PAIRS_SCHEMA, effort: 'medium', maxTokens: 16000 });
  return res.items;
}
