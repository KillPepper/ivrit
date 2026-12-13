// ИИ (OpenAI): проверка ответа «по смыслу» и разговорные сценарии.
import { LANG_EN } from './langs.js';

const MODELS = (env) => [env.CHAT_MODEL || 'gpt-4.1-mini', 'gpt-4o-mini'];

export function openaiChat(env) {
  const key = env.OPENAI_API_KEY;
  if (!key) return null;
  async function ask(system, user, maxTokens = 400) {
    let last = null;
    for (const model of MODELS(env)) {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        }),
      });
      if (r.ok) {
        const data = await r.json();
        try { return JSON.parse(data.choices?.[0]?.message?.content || '{}'); } catch { return {}; }
      }
      last = `${r.status}: ${(await r.text()).slice(0, 150)}`;
      if (![400, 403, 404].includes(r.status)) break; // модель недоступна — пробуем запасную
    }
    throw new Error(`ИИ ${last}`);
  }
  return { ask };
}

// Проверка ответа, который не совпал с эталоном буква в букву: может, это другой верный вариант.
// Возвращает { verdict: 'correct' | 'minor' | 'wrong', fixed, why }.
export async function judgeAnswer(ai, { prompt, reference, heard, learn, from, ui }) {
  const L = LANG_EN[learn];
  const system = `You check spoken answers of a language learner practising ${L}. The learner sees a task in ${LANG_EN[from]} and must say it in ${L}.
The answer was transcribed from speech, so ignore punctuation, capitalization and spelling variants that sound the same${learn === 'he' ? ', and missing/extra matres lectionis (ו/י)' : ''}.
Decide:
- "correct": the answer says the same thing naturally and grammatically (synonyms and different word order are fine; small natural variations are fine).
- "minor": understandable and close, but with a small grammar/word mistake.
- "wrong": meaning is different, or major mistakes, or it is not ${L}.
"fixed": the learner's own answer with the minimal corrections to make it correct and natural ${L} (if it is unrelated or empty, use the reference). ${learn === 'he' ? 'Write Hebrew without niqqud. Use masculine forms for the speaker unless the learner clearly used feminine.' : ''}
"why": one short explanation of the main mistake in ${LANG_EN[ui]} (empty if correct). Max 15 words.
Reply with JSON: {"verdict": "...", "fixed": "...", "why": "..."}`;
  const user = `Task (${LANG_EN[from]}): ${prompt}\nReference answer: ${reference}\nLearner said: ${heard}`;
  const r = await ai.ask(system, user, 250);
  const verdict = ['correct', 'minor', 'wrong'].includes(r.verdict) ? r.verdict : 'wrong';
  return { verdict, fixed: String(r.fixed || reference).slice(0, 300), why: String(r.why || '').slice(0, 200) };
}

// ---------- разговор ----------
export const SCENES = {
  cafe: { e: '☕', ru: 'В кафе', en: 'At a café', brief: 'You are a waiter in a small café. Greet the customer, take the order, answer questions about the menu, bring the bill.' },
  doctor: { e: '🩺', ru: 'У врача', en: 'At the doctor', brief: 'You are a family doctor. Ask what is bothering the patient, ask follow-up questions (since when, temperature, pain), give simple advice.' },
  shop: { e: '🛒', ru: 'В магазине', en: 'In a shop', brief: 'You are a shop assistant in a clothing shop. Help the customer find something, talk about sizes, prices, exchanges.' },
  neighbor: { e: '🏠', ru: 'Сосед', en: 'Neighbour', brief: 'You are a friendly neighbour who meets the learner in the stairwell. Small talk: family, work, the building, plans for the weekend.' },
  school: { e: '🏫', ru: 'Учитель ребёнка', en: 'Child’s teacher', brief: 'You are the homeroom teacher of the learner’s son. Talk about how the boy is doing at school, homework, a school trip.' },
  service: { e: '📞', ru: 'Звонок в сервис', en: 'Service call', brief: 'You are a customer-service agent of an internet provider on the phone. The internet at the learner’s home does not work. Ask questions, suggest solutions, schedule a technician.' },
  taxi: { e: '🚕', ru: 'Такси', en: 'Taxi', brief: 'You are a talkative taxi driver. Ask where to go, chat about traffic, the city, where the passenger is from.' },
  work: { e: '💼', ru: 'Коллега', en: 'Colleague', brief: 'You are a colleague at work. Talk about the day, a project, a meeting, lunch plans.' },
  meet: { e: '👋', ru: 'Знакомство', en: 'Meeting someone', brief: 'You just met the learner at a friend’s party. Get to know each other: name, where from, family, work, hobbies.' },
  free: { e: '🎲', ru: 'Свободная тема', en: 'Free talk', brief: 'You are a friendly conversation partner. Pick a light everyday topic and keep the conversation going; follow the learner if they change the topic.' },
};

// Одна реплика разговора. history — [{ who: 'ai' | 'me', text }].
// Как говорить с учеником каждой ступени.
const LEVEL_STYLE = {
  A1: 'level A1 (beginner): very short sentences of 3–7 words, present tense, the most common everyday words, one simple question per turn',
  A2: 'level A2: short simple sentences up to ~12 words, present and past tense, common everyday words',
  B1: 'level B1: natural sentences up to ~18 words, all tenses, everyday connectors (because, although, if)',
  B2: 'level B2: natural fluent speech up to ~25 words, idioms and richer vocabulary are welcome, formal register when the scene needs it',
};

export async function talkTurn(ai, { scene, history, learn, from, ui, cefr = 'A2', heard, start }) {
  const S = SCENES[scene] || SCENES.free;
  const L = LANG_EN[learn];
  const style = LEVEL_STYLE[cefr] || LEVEL_STYLE.A2;
  const system = `You are a role-play conversation partner for a language learner practising spoken ${L} at ${style}.
Scene: ${S.brief}${learn === 'he' ? ' The scene takes place in Israel.' : learn === 'ru' ? ' The scene can take place anywhere Russian is spoken.' : ''}
Rules:
- Speak only ${L}${learn === 'he' ? ' (modern Israeli Hebrew, no niqqud)' : ''}. Stay in character. Your character is a man (the voice is male).
- 1–2 sentences per turn, matching the learner's level above. Ask a question to keep the conversation going.
- Address the learner in masculine forms unless they clearly speak about themselves in feminine.
- After about 8 exchanges, wrap up the scene naturally and set "end": true.
For the learner's last line (if any), check it: if it has mistakes or sounds unnatural, give "fix" = the corrected natural version in ${L} and "why" = a very short explanation in ${LANG_EN[ui]} (max 12 words). If it is fine, "fix" = "" and "why" = "".
Also give "tr" = translation of your reply into ${LANG_EN[from]}, "hint" = one simple possible answer the learner could say next (in ${L}) and "hintTr" = its translation into ${LANG_EN[from]}.
Reply with JSON: {"fix": "", "why": "", "reply": "", "tr": "", "hint": "", "hintTr": "", "end": false}`;
  const lines = history.slice(-16).map((h) => `${h.who === 'ai' ? 'You' : 'Learner'}: ${h.text}`);
  const user = start
    ? 'Start the scene with your first line.'
    : `Conversation so far:\n${lines.join('\n')}\nLearner (just now): ${heard}`;
  const r = await ai.ask(system, user, 500);
  const s = (x, n = 400) => String(x || '').slice(0, n);
  return { fix: s(r.fix, 300), why: s(r.why, 200), reply: s(r.reply), tr: s(r.tr), hint: s(r.hint, 300), hintTr: s(r.hintTr, 300), end: !!r.end };
}
