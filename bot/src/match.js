// Сравнение ответа с эталоном — та же логика, что в веб-приложении (app/app.js).
export const norm = (s) => String(s || '')
  .normalize('NFC')
  .toLowerCase()
  .replace(/ё/g, 'е')
  .replace(/[’‘]/g, "'")
  .replace(/[​-‏‪-‮⁦-⁩﻿]/g, '')
  .replace(/[֑-ׇ]/g, '')
  .replace(/[׳״'"`.,!?;:()\-–—־]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();
export const tokens = (s) => String(s).replace(/[.,!?;:]/g, '').split(/\s+/).filter(Boolean);
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const hasHebrew = (s) => /[א-ת]/.test(s);

function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const simStr = (a, b) => (!a && !b ? 1 : 1 - lev(a, b) / Math.max(a.length, b.length));
const squash = (s) => norm(s).replace(/\s+/g, '');
const loose = (s) => squash(s).replace(/[וי]/g, '');

export function similarity(answer, target) {
  return Math.max(simStr(squash(answer), squash(target)), simStr(loose(answer), loose(target)) - 0.03);
}
// targets — правильный ответ и допустимые варианты.
export function bestMatch(answer, targets) {
  let best = { score: 0, target: targets[0] };
  for (const t of targets) {
    const sc = similarity(answer, t);
    if (sc > best.score) best = { score: sc, target: t };
  }
  return best;
}
// Подсветка по словам для Telegram (HTML): пропущенное в эталоне — подчёркнуто,
// лишнее/неверное в ответе — зачёркнуто.
export function diffWords(answer, target) {
  const a = norm(answer).split(' ').filter(Boolean);
  const tRaw = tokens(target);
  const t = tRaw.map(norm);
  const eq = (x, y) => !y || simStr(x, y) >= 0.7 || simStr(x.replace(/[וי]/g, ''), y.replace(/[וי]/g, '')) >= 0.8;
  const m = a.length, n = t.length;
  const L = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = eq(a[i], t[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const hitA = new Set(), hitT = new Set();
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (eq(a[i], t[j])) { hitA.add(i); hitT.add(j); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  return {
    target: tRaw.map((w, k) => (hitT.has(k) || !t[k] ? esc(w) : `<u><b>${esc(w)}</b></u>`)).join(' '),
    answer: a.map((w, k) => (hitA.has(k) ? esc(w) : `<s>${esc(w)}</s>`)).join(' '),
  };
}
