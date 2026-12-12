// Проверка ответа — общая для мини-аппа и чата.
// Сначала быстрое сравнение с эталоном; если не совпало — ИИ решает, не другой ли это верный вариант,
// и предлагает исправленную версию именно того, что сказал ученик.
import { bestMatch, diffWords, norm } from './match.js';
import { answerOf, altsOf, promptOf, inLang } from './langs.js';
import { judgeAnswer } from './ai.js';

export const OK = 0.85;
export const MINOR = 0.6;
export const REPEAT_OK = 0.8;

export async function checkAnswer({ item, heard, pair, ai }) {
  const { learn, from, ui } = pair;
  const reference = answerOf(item, learn);
  const targets = [reference, ...altsOf(item, learn)];
  if (!inLang(heard, learn)) return { heard, score: 0, verdict: 'wrong', wrongLang: true, target: reference, diff: { answer: '', target: reference }, isRef: true };
  const best = bestMatch(heard, targets);
  const score = Math.round(best.score * 1000) / 1000;
  if (score >= OK) return { heard, score, verdict: 'correct', target: best.target, diff: diffWords(heard, best.target), isRef: true };
  let verdict = score >= MINOR ? 'minor' : 'wrong';
  let target = best.target;
  let why = '';
  let alt = false;
  if (ai) {
    try {
      const p = promptOf(item, from);
      const j = await judgeAnswer(ai, { prompt: p.src ? `${p.q}: ${p.src}` : p.q, reference, heard, learn, from, ui });
      if (j.verdict === 'correct') return { heard, score: Math.max(score, 0.9), verdict: 'correct', target: reference, alt: true, diff: diffWords(heard, heard), isRef: true };
      verdict = j.verdict;
      why = j.why;
      if (j.fixed && inLang(j.fixed, learn)) target = j.fixed;
    } catch (e) {
      console.error('judge', e);
    }
  }
  const isRef = targets.some((t) => norm(t) === norm(target));
  return { heard, score, verdict, target, why, alt, diff: diffWords(heard, target), isRef, reference };
}
