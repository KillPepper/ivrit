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
  // Берём не строго «самые проблемные первыми», а случайно из первых в очереди — иначе при каждом открытии одно и то же.
  const pickFrom = (list, n) => shuffle(list.slice(0, n + 3)).slice(0, n);
  const nOther = other.length ? 1 : 0;
  const reviews = [...pickFrom(here, reviewN - nOther), ...pickFrom(other, nOther)].slice(0, reviewN);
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

// Порядок урока — вперемешку, как в аудиокурсах:
// • начало каждый раз разное: то новая фраза, то лёгкое повторение (из тех, что ты знаешь хорошо);
//   фразы, с которых начинался прошлый урок или которые ты только что проходил (avoid), в начало не ставим;
// • новые фразы вкраплены между повторениями, а «вспомни» новой фразы — через пару заданий после показа;
// • трудные фразы (с ошибками) — во второй половине урока, а не первым делом.
export function lessonOrder(fresh, reviews, { srs = {}, avoid = new Set(), rnd = Math.random } = {}) {
  const lapses = (i) => srs[i.id]?.lapses || 0;
  const mix = (list) => shuffle(list, rnd);
  let revs = [...mix(reviews.filter((i) => !lapses(i))), ...mix(reviews.filter((i) => lapses(i)))];
  const news = [...fresh];
  const out = [];
  const pending = []; // новые фразы, которые надо будет вспомнить: { item, at }
  const push = (item, step, phase) => out.push({ item, step, phase });
  const intro = () => { const item = news.shift(); push(item, 'intro', 'new'); pending.push({ item, at: out.length + 2 }); };
  const review = (k = 0) => push(revs.splice(k, 1)[0], 'ask', 'review');

  // Начало.
  const easy = revs.findIndex((i) => !avoid.has(i.id) && !lapses(i));
  const okNew = news.length && !avoid.has(news[0].id);
  const anyRev = revs.findIndex((i) => !avoid.has(i.id)); // запасной вариант: любое повторение, но не то же, что в прошлый раз
  if (okNew && (easy < 0 || rnd() < 0.5)) intro();
  else if (easy >= 0) review(easy);
  else if (anyRev >= 0) review(anyRev);
  else if (news.length) intro();

  while (news.length || revs.length || pending.length) {
    const ready = pending.findIndex((p) => p.at <= out.length);
    if (ready >= 0 && (rnd() < 0.7 || (!news.length && !revs.length))) {
      push(pending.splice(ready, 1)[0].item, 'ask', 'new');
    } else if (news.length && out.at(-1)?.step !== 'intro' && (rnd() < 0.5 || revs.length < news.length * 2)) {
      intro();
    } else if (revs.length) {
      review();
    } else if (news.length) {
      intro();
    } else {
      push(pending.shift().item, 'ask', 'new');
    }
  }
  return out;
}

export function shuffle(a, rnd = Math.random) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
