// Интервальное повторение — как в веб-приложении.
export const MIN = 60e3, DAY = 864e5;
export const INTERVALS = [0, 10 * MIN, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY, 60 * DAY, 120 * DAY];

export function grade(st, id, g, now) {
  const r = st.srs[id] || { lvl: 0, due: 0, lapses: 0, seen: 0 };
  const first = r.seen === 0 && !r.introduced;
  r.seen++;
  r.last = now;
  if (g === 'again') { r.lvl = 1; r.lapses++; }
  else if (g === 'hard') { r.lvl = Math.max(1, r.lvl); }
  else { r.lvl = Math.min(INTERVALS.length - 1, first ? 2 : r.lvl + 1); }
  let iv = INTERVALS[r.lvl];
  if (g === 'hard') iv = Math.max(10 * MIN, iv * 0.5);
  r.due = now + iv;
  st.srs[id] = r;
}

// level — выбранная ступень: новые фразы только из неё, и повторение тоже в основном её фразы.
// Фразы других ступеней, которым пора повториться, ждут — в урок попадает не больше одной.
export function buildLesson(st, items, sets, now, level = 0) {
  const s = st.settings;
  const due = items
    .filter((i) => st.srs[i.id] && st.srs[i.id].due <= now)
    .sort((a, b) => (st.srs[b.id].lapses - st.srs[a.id].lapses) || (st.srs[a.id].due - st.srs[b.id].due));
  const here = level ? due.filter((i) => i.level === level) : due;
  const other = level ? due.filter((i) => i.level !== level) : [];
  const idx = Math.max(0, sets.findIndex((x) => x.id === s.activeSet));
  const order = [...sets.slice(idx), ...sets.slice(0, idx)];
  let fresh = [];
  for (const set of order) {
    for (const i of items) {
      if (fresh.length >= s.newPerLesson) break;
      if (i.set === set.id && !st.srs[i.id]) fresh.push(i);
    }
    if (fresh.length >= s.newPerLesson) break;
  }
  if (here.length >= s.perLesson * 3) fresh = fresh.slice(0, 1); // на ступени много долгов — сначала их
  const reviewN = s.perLesson + (fresh.length ? 0 : s.newPerLesson);
  const reviews = [...here.slice(0, reviewN - (other.length ? 1 : 0)), ...other.slice(0, 1)].slice(0, reviewN);
  if (!fresh.length && reviews.length < reviewN) {
    // Новых на ступени нет — добираем: другие ступени, потом то, что скоро и так подойдёт (сначала своей ступени).
    const rest = [
      ...other.slice(1),
      ...items.filter((i) => st.srs[i.id] && !due.includes(i)).sort((a, b) => ((level && a.level !== level) - (level && b.level !== level)) || (st.srs[a.id].due - st.srs[b.id].due)),
    ];
    for (const i of rest) { if (reviews.length >= reviewN) break; if (!reviews.includes(i)) reviews.push(i); }
  }
  if (fresh.length) s.activeSet = fresh[0].set;
  return { fresh, reviews };
}

// Порядок урока: сначала знакомство с новыми фразами ступени, потом вперемешку повторение и «вспомни новую».
// Новая фраза не спрашивается сразу после своего показа.
export function lessonOrder(fresh, reviews) {
  const intros = fresh.map((item) => ({ item, step: 'intro', phase: 'new' }));
  const mix = shuffle([
    ...reviews.map((item) => ({ item, step: 'ask', phase: 'review' })),
    ...fresh.map((item) => ({ item, step: 'ask', phase: 'new' })),
  ]);
  const last = fresh.at(-1);
  if (last && mix.length > 1 && mix[0].item === last) [mix[0], mix[1]] = [mix[1], mix[0]];
  return [...intros, ...mix];
}

export function shuffle(a) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
