var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};

// src/engine/rng.ts
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function randomSeed() {
  return Math.floor(Math.random() * 4294967295) >>> 0;
}
function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}
function deriveSeed(seed, salt) {
  let h = (seed ^ Math.imul(salt + 2654435769, 2246822507)) >>> 0;
  h = Math.imul(h ^ h >>> 16, 2146121005) >>> 0;
  h = Math.imul(h ^ h >>> 15, 2221713035) >>> 0;
  return (h ^ h >>> 16) >>> 0;
}
var init_rng = __esm({
  "src/engine/rng.ts"() {
    "use strict";
  }
});

// src/engine/cards.ts
function fullDeck() {
  return Array.from({ length: DECK_SIZE }, (_, i) => i);
}
function parseCard(s) {
  const t = s.trim().toUpperCase();
  const suitCode = t.slice(-1);
  const rankCode = t.slice(0, -1);
  const suit = SUIT_CODES.indexOf(suitCode);
  const rank = RANK_LABELS.indexOf(rankCode);
  if (suit < 0 || rank < 0) throw new Error(`L\xE1 b\xE0i kh\xF4ng h\u1EE3p l\u1EC7: "${s}"`);
  return makeCard(rank, suit);
}
function parseCards(list2) {
  return list2.map(parseCard);
}
function cardLabel(c) {
  return `${RANK_LABELS[rankOf(c)]}${SUIT_SYMBOLS[suitOf(c)]}`;
}
function rankLabel(rank) {
  return RANK_LABELS[rank] ?? "?";
}
function sortCards(cards) {
  return [...cards].sort((a, b) => a - b);
}
function cardsMask(cards) {
  let m = 0;
  for (const c of cards) m += 2 ** c;
  return m;
}
function removeCards(hand, cards) {
  const set = new Set(cards);
  return hand.filter((c) => !set.has(c));
}
function containsAll(hand, cards) {
  const set = new Set(hand);
  return cards.every((c) => set.has(c));
}
function rankCounts(cards) {
  const counts = new Array(13).fill(0);
  for (const c of cards) counts[rankOf(c)]++;
  return counts;
}
function groupByRank(cards) {
  const groups = Array.from({ length: 13 }, () => []);
  for (const c of sortCards(cards)) groups[rankOf(c)].push(c);
  return groups;
}
var RANK_LABELS, SUIT_CODES, SUIT_SYMBOLS, RANK_TWO, RANK_ACE, DECK_SIZE, rankOf, suitOf, makeCard, isTwo, isRed;
var init_cards = __esm({
  "src/engine/cards.ts"() {
    "use strict";
    RANK_LABELS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
    SUIT_CODES = ["S", "C", "D", "H"];
    SUIT_SYMBOLS = ["\u2660", "\u2663", "\u2666", "\u2665"];
    RANK_TWO = 12;
    RANK_ACE = 11;
    DECK_SIZE = 52;
    rankOf = (c) => c >> 2;
    suitOf = (c) => c & 3;
    makeCard = (rank, suit) => rank * 4 + suit;
    isTwo = (c) => rankOf(c) === RANK_TWO;
    isRed = (c) => suitOf(c) >= 2;
  }
});

// src/engine/combos.ts
function make(type, cards, len) {
  return { type, cards, top: cards[cards.length - 1], len };
}
function parseCombo(input) {
  if (input.length === 0) return null;
  const cards = sortCards(input);
  for (let i = 1; i < cards.length; i++) if (cards[i] === cards[i - 1]) return null;
  const n = cards.length;
  if (n === 1) return make("single", cards, 1);
  const firstRank = rankOf(cards[0]);
  const sameRank = cards.every((c) => rankOf(c) === firstRank);
  if (sameRank) {
    if (n === 2) return make("pair", cards, 2);
    if (n === 3) return make("triple", cards, 3);
    if (n === 4) return make("quad", cards, 4);
    return null;
  }
  if (cards.some(isTwo)) return null;
  if (n >= 3) {
    let ok = true;
    for (let i = 1; i < n; i++) {
      if (rankOf(cards[i]) !== rankOf(cards[i - 1]) + 1) {
        ok = false;
        break;
      }
    }
    if (ok) return make("straight", cards, n);
  }
  if (n >= 6 && n % 2 === 0) {
    let ok = true;
    for (let i = 0; i < n; i += 2) {
      if (rankOf(cards[i]) !== rankOf(cards[i + 1])) {
        ok = false;
        break;
      }
      if (i > 0 && rankOf(cards[i]) !== rankOf(cards[i - 2]) + 1) {
        ok = false;
        break;
      }
    }
    if (ok) return make("pairSeq", cards, n / 2);
  }
  return null;
}
function isBomb(c) {
  return c.type === "quad" || c.type === "pairSeq";
}
function isTwos(c) {
  return (c.type === "single" || c.type === "pair" || c.type === "triple") && isTwo(c.top);
}
function comboName(c) {
  const r = rankOf(c.top);
  switch (c.type) {
    case "single":
      return cardLabel(c.top);
    case "pair":
      return r === RANK_TWO ? `\u0111\xF4i heo (${c.cards.map(cardLabel).join(" ")})` : `\u0111\xF4i ${rankLabel(r)}`;
    case "triple":
      return r === RANK_TWO ? "s\xE1m c\xF4 heo" : `s\xE1m c\xF4 ${rankLabel(r)}`;
    case "quad":
      return r === RANK_TWO ? "t\u1EE9 qu\xFD heo" : `t\u1EE9 qu\xFD ${rankLabel(r)}`;
    case "straight": {
      const ranks = c.cards.map((x) => rankLabel(rankOf(x)));
      return c.len >= 6 ? `s\u1EA3nh ${ranks[0]}\u2192${ranks[ranks.length - 1]} (${c.len} l\xE1)` : `s\u1EA3nh ${ranks.join("-")}`;
    }
    case "pairSeq": {
      const from = rankLabel(rankOf(c.cards[0]));
      const to = rankLabel(r);
      return `${c.len} \u0111\xF4i th\xF4ng ${from}\u2192${to}`;
    }
  }
}
function combinations(arr, k) {
  const out = [];
  const cur = [];
  const rec = (start) => {
    if (cur.length === k) {
      out.push([...cur]);
      return;
    }
    for (let i = start; i <= arr.length - (k - cur.length); i++) {
      cur.push(arr[i]);
      rec(i + 1);
      cur.pop();
    }
  };
  rec(0);
  return out;
}
function product(choices) {
  let acc = [[]];
  for (const opts of choices) {
    const next = [];
    for (const prefix of acc) for (const o of opts) next.push([...prefix, o]);
    acc = next;
  }
  return acc;
}
function enumerateCombos(hand) {
  const key = sortCards(hand).join(",");
  const hit = enumCache.get(key);
  if (hit) return hit;
  const byRank = groupByRank(hand);
  const out = [];
  for (let r = 0; r < 13; r++) {
    const g = byRank[r];
    for (const c of g) out.push(make("single", [c], 1));
    if (g.length >= 2) for (const p of combinations(g, 2)) out.push(make("pair", p, 2));
    if (g.length >= 3) for (const t of combinations(g, 3)) out.push(make("triple", t, 3));
    if (g.length === 4) out.push(make("quad", [...g], 4));
  }
  for (let start = 0; start <= RANK_ACE - 2; start++) {
    if (byRank[start].length === 0) continue;
    for (let end = start + 2; end <= RANK_ACE; end++) {
      let ok = true;
      for (let r = start; r <= end; r++) if (byRank[r].length === 0) ok = false;
      if (!ok) break;
      const choices = [];
      for (let r = start; r <= end; r++) choices.push(byRank[r].map((c) => c));
      for (const p of product(choices)) out.push(make("straight", p, p.length));
    }
  }
  for (let start = 0; start <= RANK_ACE - 2; start++) {
    if (byRank[start].length < 2) continue;
    for (let end = start + 2; end <= RANK_ACE; end++) {
      let ok = true;
      for (let r = start; r <= end; r++) if (byRank[r].length < 2) ok = false;
      if (!ok) break;
      const choices = [];
      for (let r = start; r <= end; r++) choices.push(combinations(byRank[r], 2));
      for (const p of product(choices)) {
        const cards = p.flat();
        out.push(make("pairSeq", cards, cards.length / 2));
      }
    }
  }
  if (enumCache.size > 2e4) enumCache.clear();
  enumCache.set(key, out);
  return out;
}
function twoValue(c, black, red) {
  return isRed(c) ? red : black;
}
var enumCache;
var init_combos = __esm({
  "src/engine/combos.ts"() {
    "use strict";
    init_cards();
    enumCache = /* @__PURE__ */ new Map();
  }
});

// src/engine/rules.config.ts
function cloneRules(r) {
  return {
    ...r,
    instantWin: { ...r.instantWin },
    instantWinPriority: [...r.instantWinPriority]
  };
}
var INSTANT_WIN_LABELS, DEFAULT_RULES, SCORING;
var init_rules_config = __esm({
  "src/engine/rules.config.ts"() {
    "use strict";
    INSTANT_WIN_LABELS = {
      dragon: "S\u1EA3nh r\u1ED3ng",
      fourTriples: "4 s\xE1m c\xF4",
      sameColor: "12 l\xE1 \u0111\u1ED3ng m\xE0u",
      fivePairSeq: "5 \u0111\xF4i th\xF4ng",
      quadTwos: "T\u1EE9 qu\xFD heo",
      sixPairs: "6 \u0111\xF4i",
      quadThrees: "T\u1EE9 qu\xFD 3"
    };
    DEFAULT_RULES = {
      numPlayers: 4,
      endMode: "ranking",
      mustPlayLowestFirst: true,
      direction: "ccw",
      pairSeqInterrupt: false,
      instantWin: {
        dragon: true,
        quadTwos: true,
        fivePairSeq: true,
        sixPairs: true,
        fourTriples: false,
        sameColor: false,
        quadThrees: false
      },
      instantWinPriority: ["dragon", "fourTriples", "sameColor", "fivePairSeq", "quadTwos", "sixPairs", "quadThrees"]
    };
    SCORING = {
      /** Tiền hạng theo số người: Nhất → Bét (đơn vị B). */
      ranking: {
        4: [2, 1, -1, -2],
        3: [1, 0, -1],
        2: [1, -1]
      },
      /** Chế độ Đếm lá: mỗi lá còn lại trả người Nhất. */
      perCard: 0.1,
      /** Bị Cóng ở chế độ Đếm lá: mỗi lá tính gấp đôi. */
      perCardCong: 0.2,
      /** Giá chặt / thối. */
      chop: {
        blackTwo: 0.5,
        redTwo: 1,
        pairSeq3: 1.5,
        quad: 2,
        pairSeq4: 3
      },
      /** Cóng ở chế độ Xếp hạng: trả thêm cho người Nhất. */
      congExtra: 2,
      /** Tới trắng: mỗi người còn lại trả. */
      instantWin: 2
    };
  }
});

// src/engine/compare.ts
function beats(a, b) {
  if (a.type === b.type && a.cards.length === b.cards.length) {
    return a.top > b.top;
  }
  const bSingleTwo = b.type === "single" && isTwo(b.top);
  const bPairTwo = b.type === "pair" && isTwo(b.top);
  if (a.type === "pairSeq") {
    if (a.len === 3) return bSingleTwo;
    if (bSingleTwo || bPairTwo) return true;
    if (b.type === "quad") return true;
    if (b.type === "pairSeq") return b.len === 3 || b.len === 4 && a.len > 4;
    return false;
  }
  if (a.type === "quad") {
    if (bSingleTwo || bPairTwo) return true;
    if (b.type === "pairSeq") return b.len === 3;
    return false;
  }
  return false;
}
function isChop(a, b) {
  if (!isBomb(a)) return false;
  if (!(isTwos(b) || isBomb(b))) return false;
  return beats(a, b);
}
function chopValue(b) {
  const t = SCORING.chop;
  if (isTwos(b)) return b.cards.reduce((s, c) => s + twoValue(c, t.blackTwo, t.redTwo), 0);
  if (b.type === "quad") return t.quad;
  if (b.type === "pairSeq") return b.len >= 4 ? t.pairSeq4 : t.pairSeq3;
  return 0;
}
var init_compare = __esm({
  "src/engine/compare.ts"() {
    "use strict";
    init_cards();
    init_combos();
    init_rules_config();
  }
});

// src/engine/instantWin.ts
function matches(kind, hand, counts, ctx) {
  switch (kind) {
    case "dragon": {
      for (let r = 0; r <= RANK_ACE; r++) if (counts[r] === 0) return false;
      return true;
    }
    case "quadTwos":
      return counts[RANK_TWO] === 4;
    case "fivePairSeq": {
      let run = 0;
      for (let r = 0; r <= RANK_ACE; r++) {
        run = counts[r] >= 2 ? run + 1 : 0;
        if (run >= 5) return true;
      }
      return false;
    }
    case "sixPairs": {
      let pairs = 0;
      for (let r = 0; r < 13; r++) pairs += Math.floor(counts[r] / 2);
      return pairs >= 6;
    }
    case "fourTriples": {
      let triples = 0;
      for (let r = 0; r < 13; r++) if (counts[r] >= 3) triples++;
      return triples >= 4;
    }
    case "sameColor": {
      const red = hand.filter(isRed).length;
      return red >= 12 || hand.length - red >= 12;
    }
    case "quadThrees":
      return ctx.isFirstGame && counts[0] === 4;
  }
}
function detectInstantWin(hand, ctx) {
  if (hand.length !== 13) return null;
  const counts = rankCounts(hand);
  for (const kind of ctx.rules.instantWinPriority) {
    if (!ctx.rules.instantWin[kind]) continue;
    if (matches(kind, hand, counts, ctx)) return { kind, label: INSTANT_WIN_LABELS[kind] };
  }
  return null;
}
function resolveInstantWinners(hands, ctx) {
  let best = null;
  hands.forEach((hand, player) => {
    const win = detectInstantWin(hand, ctx);
    if (!win) return;
    const prio = ctx.rules.instantWinPriority.indexOf(win.kind);
    const high = Math.max(...hand);
    if (!best || prio < best.prio || prio === best.prio && high > best.high) {
      best = { player, win, prio, high };
    }
  });
  if (!best) return null;
  const b = best;
  return { player: b.player, win: b.win };
}
var init_instantWin = __esm({
  "src/engine/instantWin.ts"() {
    "use strict";
    init_cards();
    init_rules_config();
  }
});

// src/engine/scoring.ts
function nextPlayerOf(n, p, dir) {
  return dir === "cw" ? (p + 1) % n : (p - 1 + n) % n;
}
function orderAfter(n, from, dir) {
  const out = [];
  let p = from;
  for (let i = 0; i < n - 1; i++) {
    p = nextPlayerOf(n, p, dir);
    out.push(p);
  }
  return out;
}
function computeThoi(hand) {
  const t = SCORING.chop;
  const items = [];
  for (const c of hand) {
    if (isTwo(c)) items.push({ label: `Heo ${cardLabel(c)}`, value: twoValue(c, t.blackTwo, t.redTwo) });
  }
  const byRank = groupByRank(hand.filter((c) => !isTwo(c)));
  const used = new Array(13).fill(false);
  for (let r2 = 0; r2 <= RANK_ACE; r2++) {
    if (byRank[r2].length === 4) {
      items.push({ label: `T\u1EE9 qu\xFD ${rankLabel(r2)}`, value: t.quad });
      used[r2] = true;
    }
  }
  let r = 0;
  while (r <= RANK_ACE) {
    if (!used[r] && byRank[r].length >= 2) {
      let e = r;
      while (e + 1 <= RANK_ACE && !used[e + 1] && byRank[e + 1].length >= 2) e++;
      const len = e - r + 1;
      if (len >= 3) {
        items.push({
          label: `${len} \u0111\xF4i th\xF4ng ${rankLabel(r)}\u2192${rankLabel(e)}`,
          value: len >= 4 ? t.pairSeq4 : t.pairSeq3
        });
      }
      r = e + 1;
    } else r++;
  }
  return { items, total: items.reduce((s, i) => s + i.value, 0) };
}
function round2(x) {
  return Math.round(x * 100) / 100;
}
function sumEvents(events, base) {
  const totals = [...base];
  for (const e of events) {
    totals[e.from] -= e.amount;
    totals[e.to] += e.amount;
  }
  return totals.map(round2);
}
function computeResult(s) {
  const n = s.n;
  const dir = s.rules.direction;
  const events = [...s.coinEvents];
  const cardsLeft = s.hands.map((h) => h.length);
  const thoi = [];
  const at = s.moveCount;
  if (s.instantWin) {
    const w = s.instantWin.player;
    for (const p of orderAfter(n, w, dir)) {
      events.push({ kind: "instant", from: p, to: w, amount: SCORING.instantWin, note: `T\u1EDBi tr\u1EAFng (${s.instantWin.label})`, moveIndex: at });
    }
    const ranking2 = [w, ...orderAfter(n, w, dir)];
    return {
      endMode: "instant",
      ranking: ranking2,
      placeDelta: new Array(n).fill(0),
      events,
      totals: sumEvents(events, new Array(n).fill(0)),
      thoi,
      cong: [],
      instantWin: s.instantWin,
      cardsLeft
    };
  }
  const winner = s.finished[0];
  const congOrdered = winner === void 0 ? [...s.cong] : orderAfter(n, winner, dir).filter((p) => s.cong.includes(p));
  if (s.rules.endMode === "count") {
    const others = orderAfter(n, winner, dir);
    for (const p of others) {
      const isCong = s.cong.includes(p);
      const cards = isCong ? 13 : s.hands[p].length;
      const amount = round2(cards * (isCong ? SCORING.perCardCong : SCORING.perCard));
      if (amount > 0) {
        events.push({
          kind: "cards",
          from: p,
          to: winner,
          amount,
          note: isCong ? `C\xF3ng: ${cards} l\xE1 \xD7 ${SCORING.perCardCong}B` : `C\xF2n ${cards} l\xE1 \xD7 ${SCORING.perCard}B`,
          moveIndex: at
        });
      }
      const th = computeThoi(s.hands[p]);
      if (th.total > 0) {
        thoi.push({ player: p, items: th.items, total: th.total });
        events.push({ kind: "thoi", from: p, to: winner, amount: th.total, note: `Th\u1ED1i ${th.items.map((i) => i.label).join(", ")}`, moveIndex: at });
      }
    }
    const active = others.filter((p) => !s.cong.includes(p));
    active.sort((a, b) => s.hands[a].length - s.hands[b].length);
    const ranking2 = [winner, ...active, ...congOrdered];
    return {
      endMode: "count",
      ranking: ranking2,
      placeDelta: new Array(n).fill(0),
      events,
      totals: sumEvents(events, new Array(n).fill(0)),
      thoi,
      cong: congOrdered,
      instantWin: null,
      cardsLeft
    };
  }
  const remaining = orderAfter(n, s.finished[s.finished.length - 1] ?? 0, dir).filter((p) => !s.out[p]);
  const ranking = [...s.finished, ...remaining, ...congOrdered];
  for (let p = 0; p < n; p++) if (!ranking.includes(p)) ranking.push(p);
  const table = SCORING.ranking[n];
  const placeDelta = new Array(n).fill(0);
  ranking.forEach((p, i) => {
    placeDelta[p] = table[i];
  });
  for (const p of congOrdered) {
    events.push({ kind: "cong", from: p, to: winner, amount: SCORING.congExtra, note: "C\xF3ng (ch\u01B0a \u0111\xE1nh \u0111\u01B0\u1EE3c l\xE1 n\xE0o)", moveIndex: at });
  }
  const last = ranking[ranking.length - 1];
  const thoiPayers = new Set(congOrdered);
  if (last !== winner) thoiPayers.add(last);
  for (const p of ranking) {
    if (!thoiPayers.has(p)) continue;
    const th = computeThoi(s.hands[p]);
    if (th.total > 0) {
      thoi.push({ player: p, items: th.items, total: th.total });
      events.push({ kind: "thoi", from: p, to: winner, amount: th.total, note: `Th\u1ED1i ${th.items.map((i) => i.label).join(", ")}`, moveIndex: at });
    }
  }
  return {
    endMode: "ranking",
    ranking,
    placeDelta,
    events,
    totals: sumEvents(events, placeDelta),
    thoi,
    cong: congOrdered,
    instantWin: null,
    cardsLeft
  };
}
function toCoins(amountB, bet) {
  return Math.round(amountB * bet);
}
var init_scoring = __esm({
  "src/engine/scoring.ts"() {
    "use strict";
    init_cards();
    init_combos();
    init_rules_config();
  }
});

// src/engine/game.ts
function dealHands(n, seed) {
  const deck = shuffle(fullDeck(), mulberry32(seed));
  const hands = [];
  for (let i = 0; i < n; i++) hands.push(sortCards(deck.slice(i * HAND_SIZE, (i + 1) * HAND_SIZE)));
  return { hands, undealt: sortCards(deck.slice(n * HAND_SIZE)) };
}
function newGame(opts) {
  const n = opts.rules.numPlayers;
  const { hands, undealt } = dealHands(n, opts.seed);
  return createGameFromHands({ ...opts, hands, undealt });
}
function createGameFromHands(opts) {
  const rules = cloneRules(opts.rules);
  const n = opts.hands.length;
  const hands = opts.hands.map(sortCards);
  let turn = 0;
  let requiredCard = null;
  const prev = opts.previousWinner;
  if (!opts.isFirstGame && prev !== void 0 && prev !== null && prev >= 0 && prev < n) {
    turn = prev;
  } else {
    let lowest = Infinity;
    hands.forEach((h, p) => {
      if (h.length && h[0] < lowest) {
        lowest = h[0];
        turn = p;
      }
    });
    if (opts.isFirstGame && rules.mustPlayLowestFirst && Number.isFinite(lowest)) requiredCard = lowest;
  }
  const state = {
    rules,
    n,
    seed: opts.seed,
    isFirstGame: opts.isFirstGame,
    initialHands: hands.map((h) => [...h]),
    hands,
    undealt: sortCards(opts.undealt ?? []),
    turn,
    trick: { leader: turn, plays: [], passed: new Array(n).fill(false) },
    trickCount: 0,
    finished: [],
    cong: [],
    out: new Array(n).fill(false),
    hasPlayed: new Array(n).fill(false),
    requiredCard,
    chopChain: null,
    coinEvents: [],
    history: [],
    moveCount: 0,
    phase: "playing",
    instantWin: null,
    result: null
  };
  if (hands.every((h) => h.length === HAND_SIZE)) {
    const iw = resolveInstantWinners(hands, { rules, isFirstGame: opts.isFirstGame });
    if (iw) {
      state.instantWin = { player: iw.player, kind: iw.win.kind, label: iw.win.label };
      state.phase = "ended";
      state.result = computeResult(state);
    }
  }
  return state;
}
function createCustomState(o) {
  const n = o.hands.length;
  const passed = new Array(n).fill(false);
  for (const p of o.passed ?? []) passed[p] = true;
  const plays = [];
  let leader = o.turn;
  if (o.current) {
    const combo = parseCombo(o.current.cards);
    if (!combo) throw new Error("B\u1ED9 tr\xEAn b\xE0n kh\xF4ng h\u1EE3p l\u1EC7");
    plays.push({ player: o.current.by, combo, chop: false, intercept: false });
    leader = o.current.by;
  }
  const hands = o.hands.map(sortCards);
  const out = hands.map((h) => h.length === 0);
  return {
    rules: cloneRules(o.rules),
    n,
    seed: o.seed ?? 1,
    isFirstGame: false,
    initialHands: hands.map((h) => [...h]),
    hands,
    undealt: [],
    turn: o.turn,
    trick: { leader, plays, passed },
    trickCount: 0,
    finished: [],
    cong: [],
    out,
    hasPlayed: o.hasPlayed ? [...o.hasPlayed] : new Array(n).fill(true),
    requiredCard: null,
    chopChain: null,
    coinEvents: [],
    history: [],
    moveCount: 0,
    phase: "playing",
    instantWin: null,
    result: null
  };
}
function currentTop(s) {
  const plays = s.trick.plays;
  return plays.length ? plays[plays.length - 1] : null;
}
function activePlayers(s) {
  const out = [];
  for (let p = 0; p < s.n; p++) if (!s.out[p]) out.push(p);
  return out;
}
function canIntercept(s, player, combo) {
  if (!s.rules.pairSeqInterrupt) return false;
  if (player === s.turn || s.out[player] || !s.trick.passed[player]) return false;
  const top = currentTop(s);
  if (!top || top.player === player) return false;
  if (!(isTwos(top.combo) || isBomb(top.combo))) return false;
  if (combo.type !== "pairSeq" || combo.len < 4) return false;
  return beats(combo, top.combo);
}
function validateMove(s, player, move) {
  if (s.phase !== "playing") return "V\xE1n \u0111\xE3 k\u1EBFt th\xFAc.";
  if (player < 0 || player >= s.n) return "Ng\u01B0\u1EDDi ch\u01A1i kh\xF4ng h\u1EE3p l\u1EC7.";
  if (s.out[player]) return "B\u1EA1n \u0111\xE3 h\u1EBFt l\u01B0\u1EE3t ch\u01A1i v\xE1n n\xE0y.";
  const top = currentTop(s);
  if (move.type === "pass") {
    if (player !== s.turn) return "Ch\u01B0a \u0111\u1EBFn l\u01B0\u1EE3t.";
    if (!top) return "\u0110ang d\u1EABn v\xF2ng, kh\xF4ng \u0111\u01B0\u1EE3c b\u1ECF l\u01B0\u1EE3t.";
    return null;
  }
  const cards = move.cards;
  if (!cards.length) return "Ch\u01B0a ch\u1ECDn l\xE1 n\xE0o.";
  if (new Set(cards).size !== cards.length) return "L\xE1 b\xE0i b\u1ECB tr\xF9ng.";
  if (!containsAll(s.hands[player], cards)) return "L\xE1 b\xE0i kh\xF4ng c\xF3 tr\xEAn tay.";
  const combo = parseCombo(cards);
  if (!combo) return "B\u1ED9 b\xE0i kh\xF4ng h\u1EE3p l\u1EC7.";
  if (player !== s.turn) {
    return canIntercept(s, player, combo) ? null : "Ch\u01B0a \u0111\u1EBFn l\u01B0\u1EE3t.";
  }
  if (s.trick.passed[player]) return "B\u1EA1n \u0111\xE3 b\u1ECF l\u01B0\u1EE3t trong v\xF2ng n\xE0y.";
  if (!top) {
    if (s.requiredCard !== null && !cards.includes(s.requiredCard)) {
      return `N\u01B0\u1EDBc \u0111\u1EA7u ph\u1EA3i c\xF3 ${cardLabel(s.requiredCard)}.`;
    }
    return null;
  }
  if (!beats(combo, top.combo)) return `Kh\xF4ng \u0111\xE8 \u0111\u01B0\u1EE3c ${comboName(top.combo)}.`;
  return null;
}
function cloneState(s) {
  return {
    ...s,
    hands: [...s.hands],
    trick: { leader: s.trick.leader, plays: [...s.trick.plays], passed: [...s.trick.passed] },
    finished: [...s.finished],
    cong: [...s.cong],
    out: [...s.out],
    hasPlayed: [...s.hasPlayed],
    coinEvents: [...s.coinEvents],
    history: [...s.history]
  };
}
function firstActiveAfter(s, p) {
  for (const q of orderAfter(s.n, p, s.rules.direction)) if (!s.out[q]) return q;
  return p;
}
function shouldEnd(s) {
  if (s.rules.endMode === "count") return s.finished.length >= 1;
  return activePlayers(s).length <= 1;
}
function endGame(s) {
  s.phase = "ended";
  s.chopChain = null;
  s.result = computeResult(s);
}
function advance(s, actor) {
  const top = currentTop(s);
  if (!top) return;
  const lastPlayer = top.player;
  for (const p of orderAfter(s.n, actor, s.rules.direction)) {
    if (p === lastPlayer || s.out[p] || s.trick.passed[p]) continue;
    s.turn = p;
    return;
  }
  const leader = s.out[lastPlayer] ? firstActiveAfter(s, lastPlayer) : lastPlayer;
  s.history.push({ kind: "trickWon", player: lastPlayer, nextLeader: leader });
  s.trick = { leader, plays: [], passed: new Array(s.n).fill(false) };
  s.trickCount++;
  s.chopChain = null;
  s.turn = leader;
}
function applyMove(state, player, move, opts = {}) {
  const err = validateMove(state, player, move);
  if (err) throw new IllegalMoveError(err);
  const s = cloneState(state);
  const auto = !!opts.auto;
  if (move.type === "pass") {
    s.trick.passed[player] = true;
    s.history.push({ kind: "pass", player, auto });
    s.moveCount++;
    advance(s, player);
    return s;
  }
  const combo = parseCombo(move.cards);
  const top = currentTop(s);
  const intercept = player !== s.turn;
  const chop = top ? isChop(combo, top.combo) : false;
  s.hands[player] = removeCards(s.hands[player], combo.cards);
  s.hasPlayed[player] = true;
  s.requiredCard = null;
  if (chop && top) {
    const value = chopValue(top.combo);
    let total = value;
    const chained = s.chopChain !== null && s.chopChain.chopper === top.player;
    if (chained && s.chopChain) {
      s.coinEvents.push({
        kind: "refund",
        from: s.chopChain.chopper,
        to: s.chopChain.victim,
        amount: s.chopChain.total,
        note: "Ho\xE0n ti\u1EC1n ch\u1EB7t tr\u01B0\u1EDBc (ch\u1EB7t ch\u1ED3ng)",
        moveIndex: s.moveCount
      });
      total = s.chopChain.total + value;
    }
    s.coinEvents.push({
      kind: "chop",
      from: top.player,
      to: player,
      amount: total,
      note: chained ? `B\u1ECB ch\u1EB7t ch\u1ED3ng (${comboName(top.combo)}), ch\u1ECBu c\u1ED9ng d\u1ED3n` : `B\u1ECB ch\u1EB7t ${comboName(top.combo)}`,
      moveIndex: s.moveCount
    });
    s.chopChain = { total, chopper: player, victim: top.player };
  } else {
    s.chopChain = null;
  }
  if (intercept) s.trick.passed[player] = false;
  s.trick.plays.push({ player, combo, chop, intercept });
  s.history.push({
    kind: "play",
    player,
    cards: combo.cards,
    comboType: combo.type,
    chop,
    intercept,
    auto,
    leading: top === null
  });
  s.moveCount++;
  if (s.hands[player].length === 0) {
    s.finished.push(player);
    s.out[player] = true;
    s.history.push({ kind: "out", player, place: s.finished.length });
    if (s.finished.length === 1) {
      for (const p of orderAfter(s.n, player, s.rules.direction)) {
        if (!s.out[p] && !s.hasPlayed[p]) {
          s.cong.push(p);
          s.out[p] = true;
          s.history.push({ kind: "cong", player: p });
        }
      }
    }
    if (shouldEnd(s)) {
      endGame(s);
      return s;
    }
  }
  advance(s, player);
  return s;
}
function timeoutMove(s) {
  const p = s.turn;
  if (currentTop(s)) return { type: "pass" };
  const hand = sortCards(s.hands[p]);
  const card = s.requiredCard !== null && hand.includes(s.requiredCard) ? s.requiredCard : hand[0];
  return { type: "play", cards: [card] };
}
var IllegalMoveError, HAND_SIZE;
var init_game = __esm({
  "src/engine/game.ts"() {
    "use strict";
    init_cards();
    init_combos();
    init_compare();
    init_instantWin();
    init_rng();
    init_rules_config();
    init_scoring();
    IllegalMoveError = class extends Error {
    };
    HAND_SIZE = 13;
  }
});

// src/engine/view.ts
function toPlayerView(s, me) {
  const played = [];
  for (const h of s.history) if (h.kind === "play") played.push(...h.cards);
  return {
    kind: "PlayerView",
    me,
    n: s.n,
    rules: { ...s.rules, instantWin: { ...s.rules.instantWin }, instantWinPriority: [...s.rules.instantWinPriority] },
    isFirstGame: s.isFirstGame,
    hand: [...s.hands[me]],
    handCounts: s.hands.map((h) => h.length),
    played: sortCards(played),
    trick: { leader: s.trick.leader, plays: [...s.trick.plays], passed: [...s.trick.passed] },
    trickCount: s.trickCount,
    turn: s.turn,
    finished: [...s.finished],
    cong: [...s.cong],
    out: [...s.out],
    hasPlayed: [...s.hasPlayed],
    requiredCard: s.requiredCard,
    chopChain: s.chopChain ? { ...s.chopChain } : null,
    coinEvents: [...s.coinEvents],
    history: [...s.history],
    phase: s.phase
  };
}
function legalPlays(hand, top, requiredCard) {
  const all = enumerateCombos(hand);
  if (!top) {
    if (requiredCard !== null) return all.filter((c) => c.cards.includes(requiredCard));
    return all;
  }
  return all.filter((c) => beats(c, top));
}
function legalMoves(v) {
  if (v.phase !== "playing" || v.turn !== v.me || v.out[v.me]) return [];
  const top = currentTop(v);
  const plays = legalPlays(v.hand, top ? top.combo : null, v.requiredCard);
  const moves = plays.map((c) => ({ type: "play", cards: c.cards }));
  if (top) moves.push({ type: "pass" });
  return moves;
}
var init_view = __esm({
  "src/engine/view.ts"() {
    "use strict";
    init_cards();
    init_combos();
    init_compare();
    init_game();
  }
});

// src/ai/strength.ts
function staticStrength(c) {
  const r = rankOf(c.top);
  const s = suitOf(c.top);
  switch (c.type) {
    case "single":
      if (r === RANK_TWO) return 0.86 + 0.045 * s;
      return 0.55 * (r / RANK_ACE) ** 2 + 0.01 * s;
    case "pair":
      if (r === RANK_TWO) return 0.97;
      return 0.78 * (r / RANK_ACE) ** 1.5 + 0.01 * s;
    case "triple":
      return r === RANK_TWO ? 1 : 0.45 + 0.5 * (r / RANK_ACE);
    case "straight": {
      const t = Math.max(0, (r - 2) / 9);
      return Math.min(0.97, 0.12 + 0.55 * t + 0.13 * (c.len - 3));
    }
    case "quad":
    case "pairSeq":
      return 0.97;
  }
}
function countBeaters(c, unseenCounts, unseenSet) {
  const r = rankOf(c.top);
  switch (c.type) {
    case "single": {
      let h = 0;
      for (let id = c.top + 1; id < 52; id++) if (unseenSet.has(id)) h++;
      return h;
    }
    case "pair":
    case "triple": {
      const k = c.type === "pair" ? 2 : 3;
      let h = 0;
      for (let rr = r; rr <= RANK_TWO; rr++) {
        if (unseenCounts[rr] < k) continue;
        if (rr === r) {
          let higher = false;
          for (let s = suitOf(c.top) + 1; s < 4; s++) if (unseenSet.has(rr * 4 + s)) higher = true;
          if (higher && c.type === "pair") h++;
        } else h++;
      }
      return h;
    }
    case "straight": {
      const L = c.len;
      let h = 0;
      for (let end = r; end <= RANK_ACE; end++) {
        const start = end - L + 1;
        if (start < 0) continue;
        let ok = true;
        for (let x = start; x <= end; x++) if (unseenCounts[x] === 0) ok = false;
        if (!ok) continue;
        if (end === r) {
          let higher = false;
          for (let s = suitOf(c.top) + 1; s < 4; s++) if (unseenSet.has(end * 4 + s)) higher = true;
          if (higher) h++;
        } else h++;
      }
      return h;
    }
    case "quad": {
      let h = 0;
      for (let rr = r + 1; rr <= RANK_TWO; rr++) if (unseenCounts[rr] === 4) h++;
      return h + pairSeqRuns(unseenCounts, 4);
    }
    case "pairSeq": {
      let h = 0;
      if (c.len === 3) {
        for (let rr = 0; rr <= RANK_TWO; rr++) if (unseenCounts[rr] === 4) h++;
      }
      return h + pairSeqRuns(unseenCounts, c.len, r);
    }
  }
}
function pairSeqRuns(counts, L, minTop = -1) {
  let h = 0;
  for (let end = L - 1; end <= RANK_ACE; end++) {
    if (end < minTop) continue;
    let ok = true;
    for (let x = end - L + 1; x <= end; x++) if (counts[x] < 2) ok = false;
    if (ok) h++;
  }
  return h;
}
function bombsPossible(unseenCounts) {
  for (let r = 0; r <= RANK_TWO; r++) if (unseenCounts[r] === 4) return true;
  return pairSeqRuns(unseenCounts, 3) > 0;
}
function makeStrengthCtx(unseen) {
  return { unseenCounts: rankCounts(unseen), unseenSet: new Set(unseen) };
}
function contextStrength(c, ctx) {
  const h = countBeaters(c, ctx.unseenCounts, ctx.unseenSet);
  let s;
  if (h === 0) s = 1;
  else {
    const k = c.type === "single" ? 0.55 : c.type === "straight" ? 1.4 : 1.1;
    s = 1 / (1 + k * h);
  }
  if (s === 1 && c.type !== "quad" && c.type !== "pairSeq" && rankOf(c.top) === RANK_TWO && c.type !== "triple") {
    if (bombsPossible(ctx.unseenCounts)) s = 0.9;
  }
  return s;
}
function isMaster(c, ctx) {
  return countBeaters(c, ctx.unseenCounts, ctx.unseenSet) === 0;
}
var init_strength = __esm({
  "src/ai/strength.ts"() {
    "use strict";
    init_cards();
  }
});

// src/ai/context.ts
function ctxFromView(v, counting) {
  let sctx = null;
  let ctxKey = "";
  if (counting) {
    const seen = /* @__PURE__ */ new Set([...v.hand, ...v.played]);
    const unseen = fullDeck().filter((c) => !seen.has(c));
    sctx = makeStrengthCtx(unseen);
    ctxKey = String(cardsMask(unseen));
  }
  return {
    me: v.me,
    n: v.n,
    rules: v.rules,
    hand: v.hand,
    top: currentTop(v),
    requiredCard: v.requiredCard,
    handCounts: v.handCounts,
    out: v.out,
    passed: v.trick.passed,
    opponents: orderAfter(v.n, v.me, v.rules.direction).filter((p) => !v.out[p]),
    sctx,
    ctxKey
  };
}
function ctxFromState(s, p) {
  return {
    me: p,
    n: s.n,
    rules: s.rules,
    hand: s.hands[p],
    top: currentTop(s),
    requiredCard: s.requiredCard,
    handCounts: s.hands.map((h) => h.length),
    out: s.out,
    passed: s.trick.passed,
    opponents: orderAfter(s.n, p, s.rules.direction).filter((q) => !s.out[q]),
    sctx: null,
    ctxKey: ""
  };
}
function inheritLeader(ctx) {
  if (!ctx.top) return null;
  const last = ctx.top.player;
  if (!ctx.out[last]) return last;
  for (const q of orderAfter(ctx.n, last, ctx.rules.direction)) if (!ctx.out[q]) return q;
  return null;
}
var init_context = __esm({
  "src/ai/context.ts"() {
    "use strict";
    init_cards();
    init_game();
    init_scoring();
    init_strength();
  }
});

// src/ai/handAnalyzer.ts
function comboCost(strength, c) {
  let cost = 1 + WEAKNESS_WEIGHT * (1 - strength);
  if (isBomb(c)) cost -= 0.15;
  return cost;
}
function analyzeHand(handIn, sctx = null, ctxKey = "") {
  const hand = sortCards(handIn);
  const key = sctx ? `${cardsMask(hand)}|${ctxKey}` : `${cardsMask(hand)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const k = hand.length;
  const index = /* @__PURE__ */ new Map();
  hand.forEach((c, i) => index.set(c, i));
  const combos = enumerateCombos(hand);
  const byLow = Array.from({ length: k }, () => []);
  for (const combo of combos) {
    let mask = 0;
    for (const c of combo.cards) mask |= 1 << index.get(c);
    const low = index.get(combo.cards[0]);
    const strength = sctx ? contextStrength(combo, sctx) : staticStrength(combo);
    const cost = comboCost(strength, combo);
    byLow[low].push({ mask, cost, a: { combo, strength, cost } });
  }
  const full = (1 << k) - 1;
  const best = new Float64Array(1 << k).fill(-1);
  const choice = new Int32Array(1 << k).fill(-1);
  const choiceIdx = new Int32Array(1 << k).fill(-1);
  best[0] = 0;
  const solve = (mask) => {
    if (best[mask] >= 0) return best[mask];
    let low = 0;
    while (!(mask & 1 << low)) low++;
    let bestVal = Infinity;
    let bestJ = -1;
    const list2 = byLow[low];
    for (let j = 0; j < list2.length; j++) {
      const m2 = list2[j].mask;
      if ((m2 & mask) !== m2) continue;
      const v = list2[j].cost + solve(mask ^ m2);
      if (v < bestVal - 1e-9) {
        bestVal = v;
        bestJ = j;
      }
    }
    best[mask] = bestVal;
    choice[mask] = low;
    choiceIdx[mask] = bestJ;
    return bestVal;
  };
  const score = k ? solve(full) : 0;
  const groups = [];
  let m = full;
  while (m) {
    const low = choice[m];
    const j = choiceIdx[m];
    const item = byLow[low][j];
    groups.push(item.a);
    m ^= item.mask;
  }
  groups.sort((x, y) => x.strength - y.strength || y.combo.cards.length - x.combo.cards.length);
  const controls = groups.filter((g) => g.strength >= CONTROL_THRESHOLD || isBomb(g.combo));
  const weak = groups.filter((g) => g.strength < WEAK_THRESHOLD && !isBomb(g.combo));
  const trash = groups.filter((g) => g.combo.type === "single" && g.strength < WEAK_THRESHOLD).map((g) => g.combo.top);
  const turnsToFinish = groups.length + Math.max(0, weak.length - controls.length - 1);
  const result = {
    groups,
    numCombos: groups.length,
    weak,
    controls,
    trash,
    turnsToFinish,
    score
  };
  if (cache.size > 5e4) cache.clear();
  cache.set(key, result);
  return result;
}
function planString(a) {
  if (!a.groups.length) return "H\u1EBFt b\xE0i";
  const ordered = [...a.groups].sort((x, y) => {
    const tx = x.combo.type === "single" && rankOf(x.combo.top) === RANK_TWO ? 1 : 0;
    const ty = y.combo.type === "single" && rankOf(y.combo.top) === RANK_TWO ? 1 : 0;
    return tx - ty || x.combo.top - y.combo.top;
  });
  const parts = ordered.map((g) => {
    const name = comboName(g.combo);
    return name.charAt(0).toUpperCase() + name.slice(1);
  });
  return `${parts.join(" | ")} (${a.numCombos} b\u1ED9)`;
}
var WEAKNESS_WEIGHT, CONTROL_THRESHOLD, WEAK_THRESHOLD, cache;
var init_handAnalyzer = __esm({
  "src/ai/handAnalyzer.ts"() {
    "use strict";
    init_cards();
    init_combos();
    init_strength();
    WEAKNESS_WEIGHT = 1;
    CONTROL_THRESHOLD = 0.72;
    WEAK_THRESHOLD = 0.35;
    cache = /* @__PURE__ */ new Map();
  }
});

// src/ai/policy.ts
function isMasterish(ctx, g) {
  if (ctx.sctx) return isMaster(g.combo, ctx.sctx);
  return g.strength >= 0.95;
}
function precious(c) {
  return isTwos(c) || isBomb(c);
}
function keepList(groups, played) {
  return groups.map((g) => g.combo).filter((c) => c !== played && precious(c)).slice(0, 2);
}
function decideLead(ctx, feat) {
  const A = analyzeHand(ctx.hand, ctx.sctx, ctx.ctxKey);
  const groups = A.groups;
  const scoredFromGroups = () => groups.map((g, i) => ({ move: playOf(g.combo), combo: g.combo, util: -i, reasons: [] }));
  if (ctx.requiredCard !== null) {
    const req = ctx.requiredCard;
    const options = legalPlays(ctx.hand, null, req);
    let best = options[0];
    let bestVal = Infinity;
    for (const c2 of options) {
      const rest = analyzeHand(removeCards(ctx.hand, c2.cards), ctx.sctx, ctx.ctxKey);
      const v = rest.score - 0.05 * c2.cards.length - (precious(c2) ? -1 : 0);
      if (v < bestVal) {
        bestVal = v;
        best = c2;
      }
    }
    const reasons = [{ t: "first", combo: best, required: req }];
    return { move: playOf(best), combo: best, reasons, analysis: A, scored: [{ move: playOf(best), combo: best, util: 0, reasons }] };
  }
  if (groups.length === 1) {
    const c2 = groups[0].combo;
    const reasons = [{ t: "leadLast", combo: c2 }];
    return { move: playOf(c2), combo: c2, reasons, analysis: A, scored: scoredFromGroups() };
  }
  const finish = (c2, reasons) => {
    const keep = keepList(groups, c2);
    if (keep.length && !precious(c2)) reasons.push({ t: "keep", items: keep });
    return { move: playOf(c2), combo: c2, reasons, analysis: A, scored: scoredFromGroups() };
  };
  if (feat.pathToWin) {
    const masters = groups.filter((g) => isMasterish(ctx, g));
    const rest = groups.filter((g) => !isMasterish(ctx, g));
    if (masters.length >= 1 && rest.length <= 1) {
      const m = [...masters].sort((a, b) => b.combo.cards.length - a.combo.cards.length || a.combo.top - b.combo.top)[0];
      return finish(m.combo, [{ t: "pathToWin", combo: m.combo, remaining: groups.length }]);
    }
  }
  const nonPrecious = groups.filter((g) => !precious(g.combo));
  const pool = nonPrecious.length ? nonPrecious : groups;
  if (feat.blockBao) {
    const bao = ctx.opponents.filter((p) => ctx.handCounts[p] === 1);
    const two = ctx.opponents.filter((p) => ctx.handCounts[p] === 2);
    if (bao.length) {
      const nonSingles = pool.filter((g) => g.combo.type !== "single");
      const allNonSingles = groups.filter((g) => g.combo.type !== "single");
      const pickFrom = nonSingles.length ? nonSingles : allNonSingles;
      if (pickFrom.length) {
        return finish(pickFrom[0].combo, [{ t: "blockBaoLead", combo: pickFrom[0].combo, who: bao, forcedSingle: false }]);
      }
      const singles = [...groups].sort((a, b) => b.combo.top - a.combo.top);
      const master = singles.find((g) => isMasterish(ctx, g));
      const c2 = (master ?? singles[0]).combo;
      return finish(c2, [{ t: "blockBaoLead", combo: c2, who: bao, forcedSingle: true }]);
    }
    if (two.length) {
      const nonPairs = pool.filter((g) => g.combo.type !== "pair" || isMasterish(ctx, g));
      if (nonPairs.length && nonPairs[0] !== pool[0]) {
        return finish(nonPairs[0].combo, [{ t: "avoidPairLead", combo: nonPairs[0].combo, who: two }]);
      }
    }
  }
  const c = pool[0].combo;
  return finish(c, [{ t: "leadWeakest", combo: c }]);
}
function decideFollow(ctx, feat, pers) {
  const A = analyzeHand(ctx.hand, ctx.sctx, ctx.ctxKey);
  const top = ctx.top;
  if (!top) throw new Error("decideFollow c\u1EA7n b\u1ED9 tr\xEAn b\xE0n");
  const plays = legalPlays(ctx.hand, top.combo, null);
  if (!plays.length) {
    const reasons = [{ t: "passNoBeat" }];
    return { move: PASS_MOVE, combo: null, reasons, analysis: A, scored: [{ move: PASS_MOVE, combo: null, util: 0, reasons }] };
  }
  const base = A.score;
  const groupKeys = new Set(A.groups.map((g) => g.combo.cards.join(",")));
  const oppCounts = ctx.opponents.map((p) => ctx.handCounts[p]);
  const minOpp = oppCounts.length ? Math.min(...oppCounts) : 13;
  const topOwnerDanger = !ctx.out[top.player] && ctx.handCounts[top.player] <= 2 && top.player !== ctx.me;
  const followers = ctx.opponents.filter((p) => p !== top.player && !ctx.passed[p]);
  const followDanger = followers.filter((p) => ctx.handCounts[p] === top.combo.cards.length || ctx.handCounts[p] === 1);
  const danger = feat.blockBao && (topOwnerDanger || followDanger.length > 0);
  const dangerWho = [...topOwnerDanger ? [top.player] : [], ...followDanger];
  const scored = plays.map((c) => {
    const rest = removeCards(ctx.hand, c.cards);
    const reasons = [];
    if (rest.length === 0) {
      return { move: playOf(c), combo: c, util: 100, reasons: [{ t: "leadLast", combo: c }] };
    }
    const restA = analyzeHand(rest, ctx.sctx, ctx.ctxKey);
    const value = base - restA.score;
    const exact = groupKeys.has(c.cards.join(","));
    let util = value - 2e-3 * c.top;
    const chop = isChop(c, top.combo);
    if (chop) {
      util += CHOP_BONUS[pers] + chopValue(top.combo);
      reasons.push({ t: "chop", combo: c, top: top.combo, value: chopValue(top.combo) });
    } else if (isBomb(c)) {
      util -= 1.5;
    }
    if (isTwos(c)) {
      let pen = TWO_PENALTY[pers];
      let why = "only";
      if (rankOf(top.combo.top) >= RANK_ACE) {
        pen -= 0.5;
        why = "regain";
      }
      if (rest.length <= 3) {
        pen -= 0.7;
        why = "endgame";
      }
      if (feat.blockBao && minOpp <= 2) {
        pen -= 0.7;
        why = "danger";
      }
      util -= Math.max(0, pen);
      if (!chop) reasons.push({ t: "useTwo", combo: c, why });
    }
    if (danger) {
      util += 2.5 + (top.combo.type === "single" ? 0.15 * rankOf(c.top) + 0.01 * suitOf(c.top) : 0);
      reasons.push({ t: "blockBaoBeat", combo: c, who: dangerWho });
    }
    if (ctx.sctx && isMaster(c, ctx.sctx)) {
      util += 0.3;
      reasons.push({ t: "master", combo: c });
    }
    if (!reasons.length) reasons.push({ t: "beat", combo: c, top: top.combo, exactGroup: exact });
    return { move: playOf(c), combo: c, util, reasons };
  });
  scored.sort((a, b) => b.util - a.util);
  let threshold = PASS_THRESHOLD[pers];
  let passReason = null;
  if (feat.leaderOut && ctx.out[top.player] && inheritLeader(ctx) === ctx.me) {
    threshold += 0.8;
    passReason = { t: "passLeaderOut", who: top.player };
  }
  const best = scored[0];
  const passReasons = passReason ? [passReason] : best.combo && isTwos(best.combo) ? [{ t: "passKeepTwo", two: best.combo }] : [{ t: "passKeep", best: best.combo }];
  const passScored = { move: PASS_MOVE, combo: null, util: threshold, reasons: passReasons };
  const all = [...scored, passScored].sort((a, b) => b.util - a.util);
  if (best.util < threshold) {
    return { move: PASS_MOVE, combo: null, reasons: passReasons, analysis: A, scored: all };
  }
  return { move: best.move, combo: best.combo, reasons: best.reasons, analysis: A, scored: all };
}
function policyDecide(ctx, feat, pers) {
  return ctx.top ? decideFollow(ctx, feat, pers) : decideLead(ctx, feat);
}
var MEDIUM_FEATURES, HARD_FEATURES, TWO_PENALTY, PASS_THRESHOLD, CHOP_BONUS, playOf, PASS_MOVE;
var init_policy = __esm({
  "src/ai/policy.ts"() {
    "use strict";
    init_cards();
    init_combos();
    init_compare();
    init_view();
    init_context();
    init_handAnalyzer();
    init_strength();
    MEDIUM_FEATURES = { blockBao: false, pathToWin: false, leaderOut: false };
    HARD_FEATURES = { blockBao: true, pathToWin: true, leaderOut: true };
    TWO_PENALTY = { cautious: 1.5, balanced: 1.1, aggressive: 0.7 };
    PASS_THRESHOLD = { cautious: 0.45, balanced: 0.3, aggressive: 0.1 };
    CHOP_BONUS = { cautious: 0.8, balanced: 1.5, aggressive: 2.2 };
    playOf = (c) => ({ type: "play", cards: c.cards });
    PASS_MOVE = { type: "pass" };
  }
});

// src/ai/montecarlo.ts
function collectPasses(v) {
  const out = [];
  let top = null;
  for (const h of v.history) {
    if (h.kind === "play") {
      top = { type: h.comboType, cards: h.cards, top: h.cards[h.cards.length - 1], len: h.comboType === "pairSeq" ? h.cards.length / 2 : h.cards.length };
    } else if (h.kind === "trickWon") {
      top = null;
    } else if (h.kind === "pass" && top && h.player !== v.me && !h.auto) {
      if (top.type === "single" || top.type === "pair") out.push({ player: h.player, top });
    }
  }
  return out;
}
function hasCheapBeater(hand, top) {
  for (const c of enumerateCombos(hand)) {
    if (c.type !== top.type || c.cards.length !== top.cards.length) continue;
    if (isTwo(c.top) && !isTwo(top.top)) continue;
    if (rankOf(c.top) > rankOf(top.top) + 3) continue;
    if (beats(c, top)) return true;
  }
  return false;
}
function sampleWorld(v, rng, passes = collectPasses(v)) {
  const seen = /* @__PURE__ */ new Set([...v.hand, ...v.played]);
  const unseen = fullDeck().filter((c) => !seen.has(c));
  let hands = [];
  let undealt = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    const deck = shuffle(unseen, rng);
    hands = [];
    let pos = 0;
    for (let p = 0; p < v.n; p++) {
      if (p === v.me) {
        hands.push([...v.hand]);
        continue;
      }
      const k = v.handCounts[p];
      hands.push(deck.slice(pos, pos + k).sort((a, b) => a - b));
      pos += k;
    }
    undealt = deck.slice(pos);
    let w = 1;
    for (const ps of passes) if (hasCheapBeater(hands[ps.player], ps.top)) w *= 0.55;
    if (rng() < w) break;
  }
  return {
    rules: v.rules,
    n: v.n,
    seed: 0,
    isFirstGame: v.isFirstGame,
    initialHands: [],
    hands,
    undealt,
    turn: v.turn,
    trick: { leader: v.trick.leader, plays: [...v.trick.plays], passed: [...v.trick.passed] },
    trickCount: v.trickCount,
    finished: [...v.finished],
    cong: [...v.cong],
    out: [...v.out],
    hasPlayed: [...v.hasPlayed],
    requiredCard: v.requiredCard,
    chopChain: v.chopChain ? { ...v.chopChain } : null,
    coinEvents: [],
    history: [],
    moveCount: 0,
    phase: "playing",
    instantWin: null,
    result: null
  };
}
function rollout(start, me, feat = ROLLOUT_FEATURES) {
  let s = start;
  let guard = 0;
  while (s.phase === "playing" && !s.out[me] && guard++ < 500) {
    const p = s.turn;
    const res = policyDecide(ctxFromState(s, p), feat, "balanced");
    s = applyMove(s, p, res.move);
  }
  const n = s.n;
  let place;
  if (s.result) place = s.result.ranking.indexOf(me);
  else if (s.finished.includes(me)) place = s.finished.indexOf(me);
  else if (s.cong.includes(me)) place = n - 1;
  else place = n - 1;
  return { first: s.finished[0] === me, placeScore: n > 1 ? 1 - place / (n - 1) : 1 };
}
function utilityOf(o) {
  return (o.first ? 0.6 : 0) + 0.4 * o.placeScore;
}
function evaluateMoves(v, moves, opts) {
  const rng = mulberry32(opts.seed);
  const passes = collectPasses(v);
  const stats = moves.map(() => ({ wins: 0, util: 0, n: 0 }));
  const start = now();
  const minS = opts.minSamples ?? 6;
  const maxS = opts.samples ?? opts.maxSamples ?? 400;
  const budget = opts.budgetMs ?? 600;
  let samples = 0;
  while (samples < maxS) {
    if (opts.samples === void 0 && samples >= minS && now() - start > budget) break;
    const world = sampleWorld(v, rng, passes);
    for (let i = 0; i < moves.length; i++) {
      let s;
      try {
        s = applyMove(world, v.me, moves[i]);
      } catch {
        continue;
      }
      const o = rollout(s, v.me);
      stats[i].wins += o.first ? 1 : 0;
      stats[i].util += utilityOf(o);
      stats[i].n++;
    }
    samples++;
  }
  const evals = moves.map((move, i) => ({
    move,
    winRate: stats[i].n ? stats[i].wins / stats[i].n : 0,
    utility: stats[i].n ? stats[i].util / stats[i].n : 0,
    n: stats[i].n
  }));
  return { evals, samples };
}
function sameMove(a, b) {
  if (a.type !== b.type) return false;
  if (a.type === "pass" || b.type === "pass") return true;
  if (a.cards.length !== b.cards.length) return false;
  const sa = [...a.cards].sort((x, y) => x - y);
  const sb = [...b.cards].sort((x, y) => x - y);
  return sa.every((c, i) => c === sb[i]);
}
var ROLLOUT_FEATURES, now;
var init_montecarlo = __esm({
  "src/ai/montecarlo.ts"() {
    "use strict";
    init_cards();
    init_combos();
    init_compare();
    init_game();
    init_rng();
    init_context();
    init_policy();
    ROLLOUT_FEATURES = { blockBao: true, pathToWin: true, leaderOut: false };
    now = () => typeof performance !== "undefined" ? performance.now() : Date.now();
  }
});

// src/ai/bots/hard.ts
function decideHard(v, pers) {
  return policyDecide(ctxFromView(v, true), HARD_FEATURES, pers);
}
var init_hard = __esm({
  "src/ai/bots/hard.ts"() {
    "use strict";
    init_context();
    init_policy();
  }
});

// src/ai/bots/expert.ts
function candidateMoves(v, hard, max = 8) {
  const out = [];
  const add = (m) => {
    if (out.length >= max) return;
    if (!out.some((x) => sameMove(x, m))) out.push(m);
  };
  const legal = legalMoves(v);
  if (legal.length <= max) {
    add(hard.move);
    for (const m of legal) add(m);
    return out;
  }
  add(hard.move);
  if (v.trick.plays.length === 0) {
    for (const g of hard.analysis.groups) add({ type: "play", cards: g.combo.cards });
    const low = Math.min(...v.hand);
    const withLow = enumerateCombos(v.hand).filter((c) => c.cards.includes(low) && (v.requiredCard === null || c.cards.includes(v.requiredCard))).sort((a, b) => b.cards.length - a.cards.length);
    for (const c of withLow.slice(0, 3)) add({ type: "play", cards: c.cards });
  } else {
    for (const s of hard.scored) add(s.move);
    add({ type: "pass" });
  }
  return out;
}
function decideExpert(v, pers, opts) {
  const hard = decideHard(v, pers);
  const cands = candidateMoves(v, hard);
  if (cands.length <= 1) {
    return { move: hard.move, reasons: hard.reasons, policy: hard, winRate: NaN, evals: [], samples: 0 };
  }
  const { evals, samples } = evaluateMoves(v, cands, {
    seed: opts.seed,
    budgetMs: opts.budgetMs ?? 600,
    samples: opts.samples,
    minSamples: 8
  });
  const sorted = [...evals].sort((a, b) => b.utility - a.utility);
  let chosen = sorted[0];
  const hardEval = evals.find((e) => sameMove(e.move, hard.move));
  if (hardEval && chosen.utility - hardEval.utility < 0.015) chosen = hardEval;
  const second = sorted.find((e) => !sameMove(e.move, chosen.move));
  const fromPolicy = hard.scored.find((s) => sameMove(s.move, chosen.move));
  const baseReasons = sameMove(chosen.move, hard.move) ? hard.reasons : fromPolicy ? fromPolicy.reasons : [];
  const reasons = [
    ...baseReasons.slice(0, 2),
    { t: "mc", winRate: chosen.winRate, samples, second: second ? { move: second.move, winRate: second.winRate } : void 0 }
  ];
  return { move: chosen.move, reasons, policy: hard, winRate: chosen.winRate, evals: sorted, samples };
}
var init_expert = __esm({
  "src/ai/bots/expert.ts"() {
    "use strict";
    init_combos();
    init_view();
    init_montecarlo();
    init_hard();
  }
});

// src/ai/bots/medium.ts
function decideMedium(v, pers) {
  return policyDecide(ctxFromView(v, false), MEDIUM_FEATURES, pers);
}
var init_medium = __esm({
  "src/ai/bots/medium.ts"() {
    "use strict";
    init_context();
    init_policy();
  }
});

// src/ai/bots/novice.ts
function decideNovice(v, rng) {
  const top = currentTop(v);
  const plays = legalPlays(v.hand, top ? top.combo : null, v.requiredCard);
  if (!plays.length) return { move: { type: "pass" }, combo: null, reasons: [{ t: "passNoBeat" }] };
  if (top) {
    const chops = plays.filter((c2) => isChop(c2, top.combo));
    const normal = plays.filter((c2) => !isChop(c2, top.combo));
    if (!normal.length && chops.length && rng() < 0.5) {
      return { move: { type: "pass" }, combo: null, reasons: [{ t: "forgotChop" }] };
    }
    if (rng() < 0.22) return { move: { type: "pass" }, combo: null, reasons: [{ t: "passKeep", best: null }] };
  }
  const weights = plays.map((c2) => {
    let w = 1 / (1 + rankOf(c2.top)) ** 1.3;
    if (isTwos(c2)) w *= 0.25;
    if (isBomb(c2)) w *= 0.3;
    if (!top && c2.type === "single") w *= 1.6;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let x = rng() * total;
  let pickIdx = 0;
  for (let i = 0; i < plays.length; i++) {
    x -= weights[i];
    if (x <= 0) {
      pickIdx = i;
      break;
    }
  }
  const c = plays[pickIdx];
  return { move: { type: "play", cards: c.cards }, combo: c, reasons: [{ t: "random" }] };
}
var init_novice = __esm({
  "src/ai/bots/novice.ts"() {
    "use strict";
    init_cards();
    init_combos();
    init_compare();
    init_game();
    init_view();
  }
});

// src/ai/explain.ts
function list(names) {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} v\xE0 ${names[names.length - 1]}`;
}
function cn(c) {
  return comboName(c);
}
function pct(x) {
  return `${Math.round(x * 100)}%`;
}
function explainReasons(reasons, nameOf = defaultName) {
  const out = [];
  for (const r of reasons) {
    switch (r.t) {
      case "first":
        out.push(
          r.combo.cards.length > 1 ? `N\u01B0\u1EDBc \u0111\u1EA7u ph\u1EA3i c\xF3 ${cardLabel(r.required)} n\xEAn \u0111\xE1nh k\xE8m th\xE0nh ${cn(r.combo)} \u0111\u1EC3 x\u1EA3 nhi\u1EC1u l\xE1.` : `N\u01B0\u1EDBc \u0111\u1EA7u ph\u1EA3i c\xF3 ${cardLabel(r.required)}; \u0111\u1EC3 ri\xEAng l\u1EBB v\xEC kh\xF4ng gh\xE9p b\u1ED9 \u0111\u01B0\u1EE3c t\u1ED1t h\u01A1n.`
        );
        break;
      case "leadLast":
        out.push(`\u0110\xE2y l\xE0 b\u1ED9 cu\u1ED1i c\xF9ng \u2014 \u0111\xE1nh ${cn(r.combo)} l\xE0 v\u1EC1.`);
        break;
      case "leadWeakest":
        out.push(`\u0110ang d\u1EABn v\xF2ng n\xEAn x\u1EA3 b\u1ED9 y\u1EBFu nh\u1EA5t tr\u01B0\u1EDBc (${cn(r.combo)}).`);
        break;
      case "pathToWin":
        out.push(
          `\u0110\xE3 t\xEDnh \u0111\u01B0\u1EE3c \u0111\u01B0\u1EDDng v\u1EC1: \u0111\xE1nh ${cn(r.combo)} (kh\xF4ng ai \u0111\xE8 \u0111\u01B0\u1EE3c) \u0111\u1EC3 gi\u1EEF quy\u1EC1n, c\xF2n ${r.remaining - 1} b\u1ED9 sau \u0111\xF3.`
        );
        break;
      case "blockBaoLead": {
        const who = list(r.who.map(nameOf));
        out.push(
          r.forcedSingle ? `${who} \u0111ang b\xE1o n\xEAn bu\u1ED9c ph\u1EA3i \u0111\xE1nh r\xE1c th\xEC \u0111\xE1nh l\xE1 l\u1EDBn nh\u1EA5t (${cn(r.combo)}).` : `${who} \u0111ang b\xE1o 1 l\xE1 \u2014 kh\xF4ng \u0111\xE1nh r\xE1c, chuy\u1EC3n sang ${cn(r.combo)} \u0111\u1EC3 ch\u1EB7n.`
        );
        break;
      }
      case "avoidPairLead":
        out.push(`${list(r.who.map(nameOf))} c\xF2n 2 l\xE1 n\xEAn tr\xE1nh \u0111\xE1nh \u0111\xF4i; \u0111\xE1nh ${cn(r.combo)} an to\xE0n h\u01A1n.`);
        break;
      case "beat":
        out.push(
          r.exactGroup ? `\u0110\xE8 ${cn(r.top)} b\u1EB1ng ${cn(r.combo)} \u2014 b\u1ED9 nh\u1ECF nh\u1EA5t \u0111\u1EE7 \u0111\xE8 v\xE0 kh\xF4ng ph\xE1 c\xE1ch x\u1EBFp b\xE0i.` : `\u0110\xE8 ${cn(r.top)} b\u1EB1ng ${cn(r.combo)}, ch\u1EA5p nh\u1EADn ch\u1EC9nh l\u1EA1i c\xE1ch x\u1EBFp m\u1ED9t ch\xFAt.`
        );
        break;
      case "useTwo":
        out.push(
          {
            regain: `D\xF9ng ${cn(r.combo)} \u0111\u1EC3 gi\xE0nh l\u1EA1i quy\u1EC1n d\u1EABn v\xF2ng t\u1EEB b\u1ED9 l\u1EDBn.`,
            endgame: `S\u1EAFp v\u1EC1 n\xEAn d\xF9ng ${cn(r.combo)} \u0111\u1EC3 gi\xE0nh quy\u1EC1n r\u1ED3i x\u1EA3 n\u1ED1t.`,
            danger: `C\xF3 ng\u01B0\u1EDDi s\u1EAFp v\u1EC1 n\xEAn ph\u1EA3i d\xF9ng ${cn(r.combo)} \u0111\u1EC3 ch\u1EB7n.`,
            only: `\u0110\xE1nh ${cn(r.combo)} \u0111\u1EC3 gi\xE0nh v\xF2ng.`
          }[r.why]
        );
        break;
      case "chop":
        out.push(`Ch\u1EB7t! ${cn(r.combo)} \u0111\xE8 ${cn(r.top)} \u2014 v\u1EEBa gi\xE0nh quy\u1EC1n v\u1EEBa \u0111\u01B0\u1EE3c ${r.value}B.`);
        break;
      case "blockBaoBeat":
        out.push(`${list(r.who.map(nameOf))} s\u1EAFp v\u1EC1 \u2014 ph\u1EA3i \u0111\xE8 ngay b\u1EB1ng ${cn(r.combo)} \u0111\u1EC3 ch\u1EB7n.`);
        break;
      case "master":
        out.push(`${cn(r.combo)} l\xE0 qu\xE2n c\xE1i l\xFAc n\xE0y: kh\xF4ng ai c\xF2n \u0111\xE8 \u0111\u01B0\u1EE3c.`);
        break;
      case "avoidBreak":
        out.push(`Tr\xE1nh ph\xE1 ${cn(r.combo)}.`);
        break;
      case "keep": {
        const items = r.items.map(cn);
        if (items.length) out.push(`Gi\u1EEF ${list(items)} \u0111\u1EC3 gi\xE0nh quy\u1EC1n cu\u1ED1i v\xE1n.`);
        break;
      }
      case "passNoBeat":
        out.push("Kh\xF4ng c\xF3 b\u1ED9 n\xE0o \u0111\xE8 \u0111\u01B0\u1EE3c n\xEAn b\u1ECF l\u01B0\u1EE3t.");
        break;
      case "passKeep":
        out.push(
          r.best ? `B\u1ECF l\u01B0\u1EE3t: \u0111\xE8 b\u1EB1ng ${cn(r.best)} s\u1EBD ph\xE1 b\xE0i, kh\xF4ng \u0111\xE1ng.` : "B\u1ECF l\u01B0\u1EE3t \u0111\u1EC3 gi\u1EEF c\xE1ch x\u1EBFp b\xE0i."
        );
        break;
      case "passKeepTwo":
        out.push(`B\u1ECF l\u01B0\u1EE3t, ch\u01B0a ph\xED ${cn(r.two)} s\u1EDBm \u2014 gi\u1EEF heo cho l\xFAc c\u1EA7n.`);
        break;
      case "passLeaderOut":
        out.push(`${nameOf(r.who)} \u0111\xE3 v\u1EC1; n\u1EBFu c\u1EA3 b\xE0n b\u1ECF l\u01B0\u1EE3t m\xECnh \u0111\u01B0\u1EE3c d\u1EABn v\xF2ng, n\xEAn nh\u01B0\u1EDDng.`);
        break;
      case "random":
        out.push("\u0110\xE1nh theo c\u1EA3m t\xEDnh, th\xEDch ra b\xE0i nh\u1ECF tr\u01B0\u1EDBc.");
        break;
      case "forgotChop":
        out.push("Qu\xEAn m\u1EA5t l\xE0 c\xF3 th\u1EC3 ch\u1EB7t\u2026");
        break;
      case "mc":
        out.push(
          r.second ? `M\xF4 ph\u1ECFng ${r.samples} c\xE1ch chia b\xE0i: n\u01B0\u1EDBc n\xE0y v\u1EC1 Nh\u1EA5t ~${pct(r.winRate)}, h\u01A1n ph\u01B0\u01A1ng \xE1n k\u1EBF (~${pct(r.second.winRate)}).` : `M\xF4 ph\u1ECFng ${r.samples} c\xE1ch chia b\xE0i: v\u1EC1 Nh\u1EA5t ~${pct(r.winRate)}.`
        );
        break;
    }
  }
  return dedupe(out).slice(0, 3);
}
function dedupe(a) {
  return [...new Set(a)];
}
function describeMove(m, combo) {
  if (m.type === "pass") return "b\u1ECF l\u01B0\u1EE3t";
  if (!combo) return "\u0111\xE1nh";
  return `\u0111\xE1nh ${comboName(combo)}`;
}
function chatLine(reasons, rng) {
  const r = reasons[0];
  if (!r) return void 0;
  const roll = rng();
  if (r.t === "chop") return ["Ch\u1EB7t n\xE8!", "Ch\u1EB7t lu\xF4n!", "H\xE0ng \u0111\xE2y!"][Math.floor(roll * 3)];
  if (r.t === "leadLast") return ["V\u1EC1 nha!", "H\u1EBFt b\xE0i!", "T\u1EDBi lu\xF4n!"][Math.floor(roll * 3)];
  if (roll > 0.22) return void 0;
  if (r.t === "passNoBeat" || r.t === "passKeep" || r.t === "passKeepTwo") return ["Qua!", "Th\xF4i nh\u01B0\u1EDDng.", "B\u1ECF!"][Math.floor(roll * 13) % 3];
  if (r.t === "blockBaoBeat") return "\u0110\xE2u d\u1EC5 v\u1EADy!";
  if (r.t === "useTwo") return "Heo n\xE8!";
  return void 0;
}
var defaultName;
var init_explain = __esm({
  "src/ai/explain.ts"() {
    "use strict";
    init_cards();
    init_combos();
    defaultName = (p) => `Ng\u01B0\u1EDDi ${p + 1}`;
  }
});

// src/ai/types.ts
var init_types = __esm({
  "src/ai/types.ts"() {
    "use strict";
  }
});

// src/ai/index.ts
function nameFn(opts) {
  return (p) => opts.names?.[p] ?? `Ng\u01B0\u1EDDi ${p + 1}`;
}
function decide(view, profile, opts = {}) {
  const seed = opts.seed ?? deriveSeed(view.handCounts.reduce((a, b) => a * 17 + b, 7), view.history.length);
  const rng = mulberry32(seed);
  const nameOf = nameFn(opts);
  let move;
  let reasons;
  let plan;
  let winRate;
  let alternatives;
  switch (profile.level) {
    case "novice": {
      const r = decideNovice(view, rng);
      move = r.move;
      reasons = r.reasons;
      plan = planString(analyzeHand(view.hand));
      break;
    }
    case "medium": {
      const r = decideMedium(view, profile.personality);
      move = r.move;
      reasons = r.reasons;
      plan = planString(r.analysis);
      break;
    }
    case "hard": {
      const r = decideHard(view, profile.personality);
      move = r.move;
      reasons = r.reasons;
      plan = planString(r.analysis);
      if (opts.samples !== 0 && (opts.budgetMs ?? 1) > 0) {
        const { evals } = evaluateMoves(view, [move], { seed, samples: opts.samples ?? 24 });
        winRate = evals[0]?.winRate;
      }
      break;
    }
    case "expert": {
      const r = decideExpert(view, profile.personality, { seed, budgetMs: opts.budgetMs, samples: opts.samples });
      move = r.move;
      reasons = r.reasons;
      plan = planString(r.policy.analysis);
      winRate = Number.isFinite(r.winRate) ? r.winRate : void 0;
      alternatives = r.evals.slice(0, 3).map((e) => ({ move: e.move, winRate: e.winRate }));
      break;
    }
  }
  return {
    move,
    reasons: explainReasons(reasons, nameOf),
    plan,
    winRate,
    alternatives,
    chat: chatLine(reasons, rng)
  };
}
var init_ai = __esm({
  "src/ai/index.ts"() {
    "use strict";
    init_combos();
    init_rng();
    init_expert();
    init_hard();
    init_medium();
    init_novice();
    init_explain();
    init_handAnalyzer();
    init_montecarlo();
    init_types();
    init_montecarlo();
  }
});

// server/app.ts
import { randomBytes as randomBytes3 } from "node:crypto";

// src/baccarat/engine/baccarat.config.ts
var BACCARAT_CONFIG = {
  decks: 8,
  /** Lá cắt đặt ở vị trí còn [min, max] lá trong shoe. */
  cutCardRemaining: { min: 14, max: 20 },
  /** Lá đầu là 10/J/Q/K thì đốt số lá này. */
  burnForTenValue: 10,
  payouts: {
    player: 1,
    /** Bàn có hoa hồng: trừ 5%. */
    bankerCommission: 0.95,
    /** Bàn không hoa hồng: 1:1, riêng Cái thắng 6 điểm trả 0,5:1. */
    bankerNoCommission: 1,
    bankerNoCommissionSix: 0.5,
    tie: 8,
    playerPair: 11,
    bankerPair: 11,
    eitherPair: 5,
    perfectPair: 25,
    perfectPairBoth: 200,
    super6TwoCards: 12,
    super6ThreeCards: 20,
    small: 1.5,
    big: 0.54,
    /** Long Bảo: thắng bằng natural. */
    dragonNatural: 1,
    /** Long Bảo: thắng không phải natural, theo cách biệt điểm. */
    dragonMargin: { 9: 30, 8: 10, 7: 6, 6: 4, 5: 2, 4: 1 }
  },
  limits: {
    mainMin: 1e3,
    mainMax: 5e6,
    sideMax: 5e5
  },
  chips: [1e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6],
  /** Xác suất lý thuyết với 8 bộ bài (để hiển thị bên cạnh thống kê shoe). */
  theory: { banker: 0.4586, player: 0.4462, tie: 0.0952 },
  /** Số tham chiếu lợi thế nhà cái cửa chính. */
  referenceEdge: { banker: 0.0106, player: 0.0124, tie: 0.144 },
  historyLimit: 100,
  liveCountdownSec: 15
};
var MAIN_BETS = ["player", "tie", "banker"];
var SIDE_BETS = [
  "playerPair",
  "dragonPlayer",
  "perfectPair",
  "small",
  "eitherPair",
  "big",
  "super6",
  "dragonBanker",
  "bankerPair"
];
var ALL_BETS = [...MAIN_BETS, ...SIDE_BETS];
var BET_LABELS = {
  player: "CON",
  banker: "C\xC1I",
  tie: "H\xD2A",
  playerPair: "Con \u0110\xF4i",
  bankerPair: "C\xE1i \u0110\xF4i",
  eitherPair: "\u0110\xF4i B\u1EA5t K\u1EF3",
  perfectPair: "\u0110\xF4i Ho\xE0n H\u1EA3o",
  super6: "Super 6",
  small: "Nh\u1ECF",
  big: "L\u1EDBn",
  dragonPlayer: "Long B\u1EA3o Con",
  dragonBanker: "Long B\u1EA3o C\xE1i"
};
function isMainBet(b) {
  return b === "player" || b === "banker" || b === "tie";
}

// src/baccarat/engine/cards.ts
var B_RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
var B_SUIT_SYMBOLS = ["\u2660", "\u2663", "\u2666", "\u2665"];
var bRank = (c) => Math.floor(c / 4);
var bSuit = (c) => c % 4;
function cardPoint(c) {
  const r = bRank(c);
  return r <= 8 ? r + 1 : 0;
}
function handTotal(cards) {
  let s = 0;
  for (const c of cards) s += cardPoint(c);
  return s % 10;
}
function bCardLabel(c) {
  return `${B_RANKS[bRank(c)]}${B_SUIT_SYMBOLS[bSuit(c)]}`;
}
function isPair(a, b) {
  return bRank(a) === bRank(b);
}
function isPerfectPair(a, b) {
  return a === b;
}

// src/baccarat/engine/payouts.ts
function betOutcome(bet, c, table) {
  const p = BACCARAT_CONFIG.payouts;
  const win = (odds) => ({ outcome: "win", odds });
  const lose = { outcome: "lose", odds: 0 };
  const push = { outcome: "push", odds: 0 };
  switch (bet) {
    case "player":
      return c.winner === "P" ? win(p.player) : c.winner === "T" ? push : lose;
    case "banker":
      if (c.winner === "T") return push;
      if (c.winner !== "B") return lose;
      if (table === "commission") return win(p.bankerCommission);
      return win(c.bankerTotal === 6 ? p.bankerNoCommissionSix : p.bankerNoCommission);
    case "tie":
      return c.winner === "T" ? win(p.tie) : lose;
    case "playerPair":
      return c.playerPair ? win(p.playerPair) : lose;
    case "bankerPair":
      return c.bankerPair ? win(p.bankerPair) : lose;
    case "eitherPair":
      return c.playerPair || c.bankerPair ? win(p.eitherPair) : lose;
    case "perfectPair":
      if (c.playerPerfectPair && c.bankerPerfectPair) return win(p.perfectPairBoth);
      return c.playerPerfectPair || c.bankerPerfectPair ? win(p.perfectPair) : lose;
    case "super6":
      if (c.winner === "B" && c.bankerTotal === 6) return win(c.banker.length === 2 ? p.super6TwoCards : p.super6ThreeCards);
      return lose;
    case "small":
      return c.cardsDealt === 4 ? win(p.small) : lose;
    case "big":
      return c.cardsDealt >= 5 ? win(p.big) : lose;
    case "dragonPlayer":
    case "dragonBanker": {
      const side = bet === "dragonPlayer" ? "P" : "B";
      const mine = side === "P" ? c.playerTotal : c.bankerTotal;
      const theirs = side === "P" ? c.bankerTotal : c.playerTotal;
      const myNatural = side === "P" ? c.playerNatural : c.bankerNatural;
      if (c.winner === "T") {
        return c.playerNatural && c.bankerNatural ? push : lose;
      }
      if (c.winner !== side) return lose;
      if (myNatural) return win(p.dragonNatural);
      const margin = mine - theirs;
      const odds = p.dragonMargin[margin];
      return odds !== void 0 ? win(odds) : lose;
    }
  }
}
function settleBet(bet, stake, c, table) {
  const { outcome, odds } = betOutcome(bet, c, table);
  const returned = outcome === "win" ? stake + Math.floor(stake * odds + 1e-9) : outcome === "push" ? stake : 0;
  return { bet, stake, outcome, odds, returned, profit: returned - stake };
}
function settleBets(bets, c, table) {
  const results = [];
  for (const b of ALL_BETS) {
    const stake = bets[b] ?? 0;
    if (stake > 0) results.push(settleBet(b, stake, c, table));
  }
  const totalStake2 = results.reduce((a, r) => a + r.stake, 0);
  const totalReturned = results.reduce((a, r) => a + r.returned, 0);
  return { results, totalStake: totalStake2, totalReturned, net: totalReturned - totalStake2 };
}
function totalStake(bets) {
  return ALL_BETS.reduce((a, b) => a + (bets[b] ?? 0), 0);
}
function validateBets(bets, tableGold) {
  const L = BACCARAT_CONFIG.limits;
  const total = totalStake(bets);
  if (total <= 0) return "Ch\u01B0a \u0111\u1EB7t c\u01B0\u1EE3c.";
  if ((bets.player ?? 0) > 0 && (bets.banker ?? 0) > 0) return "Kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1EB7t c\xF9ng l\xFAc c\u1EA3 Con v\xE0 C\xE1i.";
  for (const b of ALL_BETS) {
    const v = bets[b] ?? 0;
    if (v < 0 || !Number.isInteger(v)) return "Ti\u1EC1n c\u01B0\u1EE3c kh\xF4ng h\u1EE3p l\u1EC7.";
    if (v === 0) continue;
    if (isMainBet(b)) {
      if (v < L.mainMin) return `C\u1EEDa ch\xEDnh t\u1ED1i thi\u1EC3u ${L.mainMin.toLocaleString("vi-VN")}.`;
      if (v > L.mainMax) return `C\u1EEDa ch\xEDnh t\u1ED1i \u0111a ${L.mainMax.toLocaleString("vi-VN")}.`;
    } else if (v > L.sideMax) {
      return `M\u1ED7i c\u1EEDa ph\u1EE5 t\u1ED1i \u0111a ${L.sideMax.toLocaleString("vi-VN")}.`;
    }
  }
  if (total > tableGold) return "T\u1ED5ng ti\u1EC1n c\u01B0\u1EE3c v\u01B0\u1EE3t s\u1ED1 v\xE0ng tr\xEAn b\xE0n.";
  return null;
}

// src/baccarat/engine/rules.ts
function playerDraws(playerTwoCardTotal) {
  return playerTwoCardTotal <= 5;
}
function bankerDraws(bankerTwoCardTotal, x) {
  const b = bankerTwoCardTotal;
  if (x === null) return b <= 5;
  switch (b) {
    case 0:
    case 1:
    case 2:
      return true;
    case 3:
      return x !== 8;
    case 4:
      return x >= 2 && x <= 7;
    case 5:
      return x >= 4 && x <= 7;
    case 6:
      return x === 6 || x === 7;
    default:
      return false;
  }
}
function dealCoup(draw) {
  const p = [];
  const b = [];
  const order = [];
  p.push(draw());
  order.push("P");
  b.push(draw());
  order.push("B");
  p.push(draw());
  order.push("P");
  b.push(draw());
  order.push("B");
  const p2 = handTotal(p);
  const b2 = handTotal(b);
  const playerNatural = p2 >= 8;
  const bankerNatural = b2 >= 8;
  const natural = playerNatural || bankerNatural;
  if (!natural) {
    let x = null;
    if (playerDraws(p2)) {
      const c = draw();
      p.push(c);
      order.push("P");
      x = cardPoint(c);
    }
    if (bankerDraws(b2, x)) {
      b.push(draw());
      order.push("B");
    }
  }
  const pt = handTotal(p);
  const bt = handTotal(b);
  return {
    player: p,
    banker: b,
    playerInitial: p2,
    bankerInitial: b2,
    playerTotal: pt,
    bankerTotal: bt,
    playerNatural,
    bankerNatural,
    natural,
    winner: pt > bt ? "P" : bt > pt ? "B" : "T",
    playerPair: isPair(p[0], p[1]),
    bankerPair: isPair(b[0], b[1]),
    playerPerfectPair: isPerfectPair(p[0], p[1]),
    bankerPerfectPair: isPerfectPair(b[0], b[1]),
    cardsDealt: p.length + b.length,
    order
  };
}

// src/baccarat/engine/shoe.ts
init_rng();
function cryptoRandom() {
  const buf = new Uint32Array(64);
  let idx = buf.length;
  const next = () => {
    if (idx >= buf.length) {
      globalThis.crypto.getRandomValues(buf);
      idx = 0;
    }
    return buf[idx++];
  };
  return {
    int(max) {
      if (max <= 1) return 0;
      const limit = Math.floor(4294967296 / max) * max;
      let x = next();
      while (x >= limit) x = next();
      return x % max;
    }
  };
}
function fisherYates(arr, rnd) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd.int(i + 1);
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}
function freshDeckCards(decks = BACCARAT_CONFIG.decks) {
  const out = [];
  for (let d = 0; d < decks; d++) for (let c = 0; c < 52; c++) out.push(c);
  return out;
}
function burnCountFor(first) {
  const p = cardPoint(first);
  return p === 0 ? BACCARAT_CONFIG.burnForTenValue : p;
}
function newShoe(number, rnd, ordered) {
  const cards = ordered ? [...ordered] : fisherYates(freshDeckCards(), rnd);
  const burnCard = cards[0];
  const burnCount = burnCountFor(burnCard);
  const { min, max } = BACCARAT_CONFIG.cutCardRemaining;
  const remainingAtCut = min + rnd.int(max - min + 1);
  return {
    number,
    cards,
    pos: 1 + burnCount,
    cutPos: Math.max(1 + burnCount, cards.length - remainingAtCut),
    burnCard,
    burnCount,
    coupsDealt: 0,
    cutInCoup: null
  };
}
function isShoeFinished(s) {
  return s.cutInCoup !== null && s.coupsDealt >= s.cutInCoup + 1;
}
function coupDrawer(shoe) {
  const s = { ...shoe };
  const coupNo = shoe.coupsDealt + 1;
  return {
    draw: () => {
      if (s.pos >= s.cards.length) throw new Error("Shoe h\u1EBFt b\xE0i");
      if (s.pos >= s.cutPos && s.cutInCoup === null) s.cutInCoup = coupNo;
      return s.cards[s.pos++];
    },
    finish: () => ({ ...s, coupsDealt: coupNo })
  };
}

// src/baccarat/explain/explainCoup.ts
var BANKER_RULE_TEXT = {
  0: "0\u20132 \u0111i\u1EC3m lu\xF4n r\xFAt",
  1: "0\u20132 \u0111i\u1EC3m lu\xF4n r\xFAt",
  2: "0\u20132 \u0111i\u1EC3m lu\xF4n r\xFAt",
  3: "3 \u0111i\u1EC3m r\xFAt tr\u1EEB khi l\xE1 th\u1EE9 3 c\u1EE7a Con l\xE0 8",
  4: "4 \u0111i\u1EC3m ch\u1EC9 r\xFAt khi l\xE1 th\u1EE9 3 c\u1EE7a Con l\xE0 2\u20137",
  5: "5 \u0111i\u1EC3m ch\u1EC9 r\xFAt khi l\xE1 th\u1EE9 3 c\u1EE7a Con l\xE0 4\u20137",
  6: "6 \u0111i\u1EC3m ch\u1EC9 r\xFAt khi l\xE1 th\u1EE9 3 c\u1EE7a Con l\xE0 6 ho\u1EB7c 7",
  7: "7 \u0111i\u1EC3m lu\xF4n d\u1EEBng"
};
function explainCoup(c, tableType, settlement) {
  const pCards = c.player.slice(0, 2).map(bCardLabel).join(" + ");
  const bCards = c.banker.slice(0, 2).map(bCardLabel).join(" + ");
  const steps = [`Chia 4 l\xE1 \u0111\u1EA7u: Con ${pCards} (${c.playerInitial} \u0111i\u1EC3m) \xB7 C\xE1i ${bCards} (${c.bankerInitial} \u0111i\u1EC3m).`];
  let highlightCell = null;
  let shortParts = [];
  if (c.natural) {
    const who = c.playerNatural && c.bankerNatural ? "c\u1EA3 Con v\xE0 C\xE1i" : c.playerNatural ? "Con" : "C\xE1i";
    steps.push(`Natural! ${who} \u0111\u1EA1t ${Math.max(c.playerInitial, c.bankerInitial)} \u0111i\u1EC3m t\u1EEB 2 l\xE1 \u0111\u1EA7u \u2192 d\u1EEBng ngay, kh\xF4ng c\u1EEDa n\xE0o r\xFAt th\xEAm.`);
    shortParts.push(`Natural ${c.playerTotal}\u2013${c.bankerTotal}`);
  } else {
    let x = null;
    if (c.player.length === 3) {
      x = cardPoint(c.player[2]);
      steps.push(`C\u1EEDa Con c\xF3 ${c.playerInitial} \u0111i\u1EC3m (\u2264 5) \u2192 r\xFAt l\xE1 th\u1EE9 3 l\xE0 ${bCardLabel(c.player[2])} (${x} \u0111i\u1EC3m) \u2192 t\u1ED5ng Con = ${c.playerTotal}.`);
      shortParts.push(`Con ${c.playerInitial}\u2192${c.playerTotal}`);
    } else {
      steps.push(`C\u1EEDa Con c\xF3 ${c.playerInitial} \u0111i\u1EC3m (6\u20137) \u2192 d\u1EEBng, kh\xF4ng r\xFAt th\xEAm.`);
      shortParts.push(`Con \u0111\u1EE9ng ${c.playerInitial}`);
    }
    if (c.bankerInitial <= 7) highlightCell = { b2: c.bankerInitial, x };
    const draws = bankerDraws(c.bankerInitial, x);
    if (x === null) {
      steps.push(
        draws ? `Con kh\xF4ng r\xFAt n\xEAn C\xE1i x\xE9t 0\u20135 r\xFAt / 6\u20137 d\u1EEBng: C\xE1i c\xF3 ${c.bankerInitial} \u0111i\u1EC3m \u2192 r\xFAt ${bCardLabel(c.banker[2])} \u2192 t\u1ED5ng C\xE1i = ${c.bankerTotal}.` : `Con kh\xF4ng r\xFAt n\xEAn C\xE1i x\xE9t 0\u20135 r\xFAt / 6\u20137 d\u1EEBng: C\xE1i c\xF3 ${c.bankerInitial} \u0111i\u1EC3m \u2192 d\u1EEBng.`
      );
    } else {
      const rule = BANKER_RULE_TEXT[c.bankerInitial] ?? "";
      steps.push(
        draws ? `Con r\xFAt l\xE1 ${x} \u0111i\u1EC3m; C\xE1i c\xF3 ${c.bankerInitial} \u0111i\u1EC3m (${rule}) \u2192 r\xFAt ${bCardLabel(c.banker[2])} \u2192 t\u1ED5ng C\xE1i = ${c.bankerTotal}.` : `Con r\xFAt l\xE1 ${x} \u0111i\u1EC3m; C\xE1i c\xF3 ${c.bankerInitial} \u0111i\u1EC3m (${rule}) \u2192 d\u1EEBng.`
      );
    }
    shortParts.push(draws ? `C\xE1i ${c.bankerInitial}\u2192${c.bankerTotal}` : `C\xE1i \u0111\u1EE9ng ${c.bankerInitial}`);
  }
  const winLine = c.winner === "P" ? `K\u1EBFt qu\u1EA3: Con th\u1EAFng (${c.playerTotal} > ${c.bankerTotal}).` : c.winner === "B" ? `K\u1EBFt qu\u1EA3: C\xE1i th\u1EAFng (${c.bankerTotal} > ${c.playerTotal}).` : `K\u1EBFt qu\u1EA3: H\xF2a (${c.playerTotal} = ${c.bankerTotal}) \u2014 c\u1EEDa Con v\xE0 C\xE1i ho\xE0n ti\u1EC1n.`;
  steps.push(winLine);
  const specials = [];
  if (c.playerPair) specials.push(c.playerPerfectPair ? "Con \u0110\xF4i Ho\xE0n H\u1EA3o" : "Con \u0110\xF4i");
  if (c.bankerPair) specials.push(c.bankerPerfectPair ? "C\xE1i \u0110\xF4i Ho\xE0n H\u1EA3o" : "C\xE1i \u0110\xF4i");
  if (c.winner === "B" && c.bankerTotal === 6) specials.push(`Super 6 (${c.banker.length} l\xE1)`);
  specials.push(c.cardsDealt === 4 ? "4 l\xE1 (Nh\u1ECF th\u1EAFng)" : `${c.cardsDealt} l\xE1 (L\u1EDBn th\u1EAFng)`);
  if (specials.length) steps.push(`S\u1EF1 ki\u1EC7n b\xE0n: ${specials.join(" \xB7 ")}.`);
  const betNotes = [];
  if (settlement?.results.length) {
    for (const r of settlement.results) {
      const lbl = BET_LABELS[r.bet];
      if (r.outcome === "push") {
        const why = r.bet === "dragonPlayer" || r.bet === "dragonBanker" ? "h\xF2a Natural n\xEAn ho\xE0n ti\u1EC1n" : "v\xE1n H\xF2a n\xEAn ho\xE0n ti\u1EC1n";
        betNotes.push(`${lbl}: ${why}.`);
      } else if (r.outcome === "win") {
        const extra = r.bet === "banker" && tableType === "noCommission" && c.bankerTotal === 6 ? " (C\xE1i th\u1EAFng 6 \u0111i\u1EC3m b\xE0n kh\xF4ng hoa h\u1ED3ng tr\u1EA3 0,5:1)" : r.bet === "banker" && tableType === "commission" ? " (tr\u1EEB 5% hoa h\u1ED3ng c\xF2n 0,95:1)" : "";
        betNotes.push(`${lbl}: th\u1EAFng theo t\u1EC9 l\u1EC7 ${String(r.odds).replace(".", ",")}:1${extra}.`);
      } else {
        betNotes.push(`${lbl}: thua.`);
      }
    }
  }
  const headline = c.winner === "P" ? `Con th\u1EAFng ${c.playerTotal}\u2013${c.bankerTotal}` : c.winner === "B" ? `C\xE1i th\u1EAFng ${c.bankerTotal}\u2013${c.playerTotal}` : `H\xF2a ${c.playerTotal}\u2013${c.bankerTotal}`;
  return {
    headline: c.natural ? `${headline}, b\xE0i t\u1EF1 nhi\xEAn` : headline,
    shortLine: `${shortParts.join(" \xB7 ")} \u2192 ${headline}`,
    steps,
    betNotes,
    highlightCell
  };
}

// src/coach/hint.ts
init_ai();
init_explain();
init_combos();
function toHint(d) {
  const alts = (d.alternatives ?? [{ move: d.move, winRate: d.winRate ?? NaN }]).slice(0, 3).map((a) => ({
    move: a.move,
    label: describeMove(a.move, a.move.type === "play" ? parseCombo(a.move.cards) : null),
    winRate: Number.isFinite(a.winRate) ? a.winRate : void 0
  }));
  return {
    move: d.move,
    reasons: d.reasons,
    plan: d.plan,
    winRate: d.winRate,
    alternatives: alts
  };
}
function computeHintSync(view, names, opts = {}) {
  const d = decide(view, { level: "expert", personality: "balanced" }, { names, seed: opts.seed, samples: opts.samples, budgetMs: opts.budgetMs ?? 500 });
  return toHint(d);
}

// src/coach/puzzles/puzzles.json
var puzzles_default = [
  {
    id: "P01",
    title: "Gi\xE0nh quy\u1EC1n b\u1EB1ng heo r\u1ED3i x\u1EA3 \u0111\xF4i",
    theme: "tinh-duong-ve",
    difficulty: 1,
    hands: {
      me: [
        "8S",
        "8C",
        "2H"
      ],
      left: [
        "3S",
        "9H"
      ],
      top: [
        "3C",
        "4D"
      ],
      right: [
        "AC"
      ]
    },
    turn: "me",
    currentTrick: {
      by: "left",
      cards: [
        "KS"
      ]
    },
    passed: [
      "top"
    ],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "N\u1EBFu b\u1ECF l\u01B0\u1EE3t, ng\u01B0\u1EDDi b\xEAn ph\u1EA3i \u0111\xE1nh A\u2663 l\xE0 v\u1EC1 ngay. H\xE3y d\xF9ng 2\u2665 \u0111\xE8 K\u2660 \u0111\u1EC3 gi\xE0nh v\xF2ng, r\u1ED3i \u0111\xE1nh \u0111\xF4i 8 v\u1EC1 Nh\u1EA5t."
  },
  {
    id: "P02",
    title: "Ch\u1EB7n ng\u01B0\u1EDDi b\xE1o 1 l\xE1",
    theme: "giu-heo-chan-bao",
    difficulty: 1,
    hands: {
      me: [
        "4S",
        "7D",
        "7H"
      ],
      left: [
        "6H",
        "9C"
      ],
      top: [
        "3C",
        "5D"
      ],
      right: [
        "KS"
      ]
    },
    turn: "me",
    currentTrick: null,
    passed: [],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "Ng\u01B0\u1EDDi b\xEAn ph\u1EA3i \u0111ang b\xE1o 1 l\xE1 (K\u2660). \u0110\xE1nh 4\u2660 s\u1EBD b\u1ECB K\u2660 \u0111\xE8 v\xE0 v\u1EC1 ngay; h\xE3y \u0111\xE1nh \u0111\xF4i 7\u26667\u2665 tr\u01B0\u1EDBc \u0111\u1EC3 kh\xF4ng ai \u0111\xE8 \u0111\u01B0\u1EE3c r\u1ED3i v\u1EC1 b\u1EB1ng 4\u2660."
  },
  {
    id: "P03",
    title: "Ch\u1EB7t heo \u0111\xFAng l\xFAc",
    theme: "chat-dung-luc",
    difficulty: 1,
    hands: {
      me: [
        "5S",
        "5C",
        "6D",
        "6H",
        "7S",
        "7C"
      ],
      left: [
        "4S",
        "QD"
      ],
      top: [
        "8H",
        "9H"
      ],
      right: [
        "3D"
      ]
    },
    turn: "me",
    currentTrick: {
      by: "left",
      cards: [
        "2S"
      ]
    },
    passed: [
      "top"
    ],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "Ng\u01B0\u1EDDi b\xEAn ph\u1EA3i ch\u1EC9 c\xF2n 3\u2666; n\u1EBFu b\u1EA1n b\u1ECF l\u01B0\u1EE3t, \u0111\u1ED1i th\u1EE7 th\u1EAFng v\xF2ng v\xE0 ng\u01B0\u1EDDi b\xEAn ph\u1EA3i c\xF3 th\u1EC3 tho\xE1t. H\xE3y d\xF9ng 3 \u0111\xF4i th\xF4ng 5-6-7 ch\u1EB7t 2\u2660 \u0111\u1EC3 v\u1EC1 ngay trong m\u1ED9t n\u01B0\u1EDBc!"
  },
  {
    id: "P04",
    title: "\u0110\xE1nh r\xE1c l\u1EDBn khi \u0111\u1ED1i th\u1EE7 b\xE1o",
    theme: "giu-heo-chan-bao",
    difficulty: 1,
    hands: {
      me: [
        "4D",
        "AD"
      ],
      left: [
        "6S",
        "8D"
      ],
      top: [
        "3S",
        "5C"
      ],
      right: [
        "QH"
      ]
    },
    turn: "me",
    currentTrick: null,
    passed: [],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "B\xEAn ph\u1EA3i b\xE1o Q\u2665. \u0110\xE1nh 4\u2666 tr\u01B0\u1EDBc l\xE0 thua ngay; ph\u1EA3i \u0111\xE1nh l\xE1 l\u1EDBn A\u2666 \u0111\u1EC3 ch\u1EB7n \u0111\u01B0\u1EDDng v\u1EC1 c\u1EE7a b\xEAn ph\u1EA3i, r\u1ED3i v\u1EC1 b\u1EB1ng 4\u2666."
  },
  {
    id: "P05",
    title: "\u0110i \u0111\xFAng th\u1EE9 t\u1EF1 b\u1ED9 \u0111\u1EC3 gi\u1EEF quy\u1EC1n",
    theme: "tinh-duong-ve",
    difficulty: 1,
    hands: {
      me: [
        "3D",
        "4H",
        "5S",
        "AC",
        "2D"
      ],
      left: [
        "JS",
        "KH"
      ],
      top: [
        "9S",
        "10C"
      ],
      right: [
        "6C",
        "8D"
      ]
    },
    turn: "me",
    currentTrick: null,
    passed: [],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "Kh\xF4ng n\xEAn x\u1EA3 l\u1EBB nh\u1ECF (3\u2666, 4\u2665, 5\u2660) v\xEC \u0111\u1ED1i th\u1EE7 \u0111\xE8 \u0111\u01B0\u1EE3c h\u1EBFt. H\xE3y gi\u1EEF nguy\xEAn s\u1EA3nh 3-4-5 ho\u1EB7c d\xF9ng A\u2663 / 2\u2666 ki\u1EC3m so\xE1t v\xF2ng \u0111\u1EC3 v\u1EC1."
  },
  {
    id: "P06",
    title: "Gi\u1EEF s\u1EA3nh hay ph\xE1 \u0111\xF4i?",
    theme: "pha-sanh-hay-giu",
    difficulty: 2,
    hands: {
      me: [
        "6S",
        "7C",
        "8D",
        "KD",
        "KH"
      ],
      left: [
        "4D",
        "AS"
      ],
      top: [
        "JC",
        "QC"
      ],
      right: [
        "9H",
        "10S"
      ]
    },
    turn: "me",
    currentTrick: null,
    passed: [],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "Kh\xF4ng ai c\xF3 \u0111\xF4i cao h\u01A1n \u0111\xF4i K v\xE0 c\u0169ng kh\xF4ng ai c\xF3 s\u1EA3nh 3 l\xE1. Tuy\u1EC7t \u0111\u1ED1i kh\xF4ng x\xE9 \u0111\xF4i K hay s\u1EA3nh 6-7-8 th\xE0nh l\xE1 l\u1EBB \u2014 h\xE3y \u0111i nguy\xEAn \u0111\xF4i K v\xE0 s\u1EA3nh 6-7-8."
  },
  {
    id: "P07",
    title: "B\u1ECF l\u01B0\u1EE3t gi\u1EEF t\u1EE9 qu\xFD r\xECnh ch\u1EB7t heo",
    theme: "nhuong-vong",
    difficulty: 2,
    hands: {
      me: [
        "5S",
        "5C",
        "5D",
        "5H",
        "2H"
      ],
      left: [
        "3C",
        "2C",
        "2D"
      ],
      top: [
        "KS",
        "AC"
      ],
      right: [
        "8D",
        "8H"
      ]
    },
    turn: "me",
    currentTrick: {
      by: "left",
      cards: [
        "4D",
        "4H"
      ]
    },
    passed: [
      "right",
      "top"
    ],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "T\u1EE9 qu\xFD 5 kh\xF4ng ch\u1EB7t \u0111\u01B0\u1EE3c \u0111\xF4i 4; n\u1EBFu b\u1EA1n x\xE9 \u0111\xF4i 5 ra \u0111\xE8, b\xEAn tr\xE1i s\u1EBD \u0111\xE8 \u0111\xF4i 2 v\xE0 b\u1EA1n k\u1EB9t \u0111\xF4i 5 c\xF2n l\u1EA1i tr\u01B0\u1EDBc \u0111\xF4i 8 b\xEAn ph\u1EA3i. H\xE3y b\u1ECF l\u01B0\u1EE3t \u0111\u1EC3 gi\u1EEF nguy\xEAn t\u1EE9 qu\xFD 5: khi b\xEAn tr\xE1i xu\u1ED1ng 2 (l\u1EBB ho\u1EB7c \u0111\xF4i) b\u1EA1n ch\u1EB7t ngay r\u1ED3i v\u1EC1 b\u1EB1ng 2\u2665, c\xF2n n\u1EBFu b\xEAn tr\xE1i \u0111\xE1nh 3\u2663 b\u1EA1n \u0111\xE8 2\u2665 r\u1ED3i v\u1EC1 b\u1EB1ng t\u1EE9 qu\xFD 5!"
  },
  {
    id: "P08",
    title: "Ch\u1EB7n s\u1EA3nh b\u1EB1ng b\u1ED9 l\u1EDBn h\u01A1n",
    theme: "tinh-duong-ve",
    difficulty: 2,
    hands: {
      me: [
        "5S",
        "6D",
        "7C",
        "QD",
        "QH"
      ],
      left: [
        "KC",
        "AD"
      ],
      top: [
        "9S",
        "10H"
      ],
      right: [
        "3H",
        "4C",
        "5D"
      ]
    },
    turn: "me",
    currentTrick: {
      by: "right",
      cards: [
        "3S",
        "4D",
        "5H"
      ]
    },
    passed: [
      "top"
    ],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "\u0110\u1EEBng b\u1ECF l\u01B0\u1EE3t tr\u01B0\u1EDBc s\u1EA3nh 3-4-5! \u0110\xE8 b\u1EB1ng s\u1EA3nh 5-6-7 r\u1ED3i v\u1EC1 lu\xF4n b\u1EB1ng \u0111\xF4i Q (kh\xF4ng ai c\xF2n \u0111\xF4i l\u1EDBn h\u01A1n)."
  },
  {
    id: "P09",
    title: "Nh\u1EADn di\u1EC7n qu\xE2n c\xE1i khi heo \u0111\xE3 ra",
    theme: "quan-cai",
    difficulty: 2,
    hands: {
      me: [
        "3C",
        "7S",
        "AC",
        "AH"
      ],
      left: [
        "4H",
        "JS"
      ],
      top: [
        "9C",
        "QC"
      ],
      right: [
        "8D",
        "KD"
      ]
    },
    turn: "me",
    currentTrick: null,
    passed: [],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "Ngo\xE0i b\xE0n \u0111\xE3 h\u1EBFt heo v\xE0 kh\xF4ng ai c\xF3 \u0111\xF4i. Tuy\u1EC7t \u0111\u1ED1i kh\xF4ng \u0111\xE1nh \u0111\xF4i A m\u1ED9t l\xFAc (v\xEC s\u1EBD k\u1EB9t l\u1EA1i 3\u2663 v\xE0 7\u2660 tr\u01B0\u1EDBc h\xE0ng lo\u1EA1t l\xE1 l\u1EDBn 8, 9, J, Q, K c\u1EE7a \u0111\u1ED1i th\u1EE7). H\xE3y t\xE1ch \u0111\xF4i A th\xE0nh qu\xE2n c\xE1i \u0111\u1EC3 ki\u1EC3m so\xE1t hai v\xF2ng!"
  },
  {
    id: "P10",
    title: "\u0110\xE8 b\u1EB1ng \u0111\xF4i J \u0111\xFAng th\u1EDDi \u0111i\u1EC3m",
    theme: "nhuong-vong",
    difficulty: 2,
    hands: {
      me: [
        "6S",
        "6C",
        "JD",
        "JH",
        "2S"
      ],
      left: [
        "4D",
        "QC"
      ],
      top: [
        "10C",
        "10S"
      ],
      right: [
        "8S",
        "9D"
      ]
    },
    turn: "me",
    currentTrick: {
      by: "left",
      cards: [
        "7D",
        "7H"
      ]
    },
    passed: [
      "right"
    ],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "Ng\u01B0\u1EDDi ng\u1ED3i tr\xEAn c\u1EA7m \u0111\xF4i 10. N\u1EBFu b\u1EA1n b\u1ECF l\u01B0\u1EE3t, ng\u01B0\u1EDDi ng\u1ED3i tr\xEAn s\u1EBD \u0111\xE8 \u0111\xF4i 7 b\u1EB1ng \u0111\xF4i 10 r\u1ED3i th\u1EAFng lu\xF4n b\u1EB1ng b\xE0i l\u1EBB. H\xE3y \u0111\xE8 \u0111\xF4i J ngay \u0111\u1EC3 ki\u1EC3m so\xE1t b\xE0n r\u1ED3i d\xF9ng 2\u2660 v\xE0 \u0111\xF4i 6 v\u1EC1 Nh\u1EA5t."
  },
  {
    id: "P11",
    title: "T\u1EE9 qu\xFD ch\u1EB7t \u0111\xF4i heo v\u1EC1 th\u1EB3ng",
    theme: "chat-dung-luc",
    difficulty: 2,
    hands: {
      me: [
        "4S",
        "9S",
        "9C",
        "9D",
        "9H"
      ],
      left: [
        "2D",
        "2H"
      ],
      top: [
        "KD",
        "AD"
      ],
      right: [
        "6H",
        "8C"
      ]
    },
    turn: "me",
    currentTrick: {
      by: "left",
      cards: [
        "2C",
        "2S"
      ]
    },
    passed: [],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "N\u1EBFu b\u1ECF l\u01B0\u1EE3t, b\xEAn tr\xE1i \u0111i n\u1ED1t \u0111\xF4i 2 c\xF2n l\u1EA1i l\xE0 v\u1EC1. H\xE3y ch\u1EB7t \u0111\xF4i heo b\u1EB1ng t\u1EE9 qu\xFD 9 \u0111\u1EC3 gi\xE0nh quy\u1EC1n d\u1EABn v\xF2ng, r\u1ED3i \u0111\xE1nh l\xE1 cu\u1ED1i 4\u2660 v\u1EC1 Nh\u1EA5t!"
  },
  {
    id: "P12",
    title: "X\xE9 s\xE1m c\xF4 th\xE0nh s\u1EA3nh v\xE0 \u0111\xF4i",
    theme: "pha-sanh-hay-giu",
    difficulty: 2,
    hands: {
      me: [
        "3D",
        "4S",
        "5C",
        "5D",
        "5H"
      ],
      left: [
        "7C",
        "JC"
      ],
      top: [
        "8S",
        "10C"
      ],
      right: [
        "6H",
        "9D"
      ]
    },
    turn: "me",
    currentTrick: null,
    passed: [],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "\u0110\u1EEBng \u0111\xE1nh s\xE1m c\xF4 5 v\xEC s\u1EBD k\u1EB9t l\u1EA1i 3\u2666 v\xE0 4\u2660 r\u1EDDi r\u1EA1c. H\xE3y x\xE9 m\u1ED9t l\xE1 5 gh\xE9p th\xE0nh s\u1EA3nh 3-4-5, c\xF2n l\u1EA1i \u0111\xF4i 5 l\xE0 \u0111\xF4i duy nh\u1EA5t tr\xEAn b\xE0n \u0111\u1EC3 v\u1EC1."
  },
  {
    id: "P13",
    title: "Ch\u1EB7n ng\u01B0\u1EDDi b\xE1o b\u1EB1ng \u0111\xF4i ho\u1EB7c heo",
    theme: "giu-heo-chan-bao",
    difficulty: 3,
    hands: {
      me: [
        "3S",
        "10D",
        "10H",
        "2D"
      ],
      left: [
        "8C",
        "QC"
      ],
      top: [
        "5S",
        "7H"
      ],
      right: [
        "KS"
      ]
    },
    turn: "me",
    currentTrick: null,
    passed: [],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "B\xEAn ph\u1EA3i \u0111ang b\xE1o K\u2660. \u0110\xE1nh 3\u2660 tr\u01B0\u1EDBc l\xE0 thua ngay; h\xE3y \u0111\xE1nh \u0111\xF4i 10 (kh\xF4ng ai c\xF3 \u0111\xF4i) ho\u1EB7c 2\u2666 \u0111\u1EC3 kh\xF3a b\xE0i r\u1ED3i d\u1EE9t \u0111i\u1EC3m."
  },
  {
    id: "P14",
    title: "D\xF9ng heo gi\xE0nh v\xF2ng cho s\u1EA3nh 4 l\xE1",
    theme: "nhuong-vong",
    difficulty: 3,
    hands: {
      me: [
        "7S",
        "8D",
        "9C",
        "10S",
        "2H"
      ],
      left: [
        "6C",
        "KC"
      ],
      top: [
        "4H",
        "QC"
      ],
      right: [
        "3D",
        "JD"
      ]
    },
    turn: "me",
    currentTrick: {
      by: "left",
      cards: [
        "JS"
      ]
    },
    passed: [
      "top"
    ],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "\u0110\u1EEBng b\u1ECF l\u01B0\u1EE3t \u0111\u1EC3 ng\u01B0\u1EDDi kh\xE1c d\u1EABn ti\u1EBFp. H\xE3y d\xF9ng 2\u2665 \u0111\xE8 J\u2660 \u0111\u1EC3 l\u1EA5y v\xF2ng, sau \u0111\xF3 x\u1EA3 s\u1EA3nh 7-8-9-10 kh\xF4ng ai \u0111\u1EE1 n\u1ED5i."
  },
  {
    id: "P15",
    title: "D\u1EABn v\xF2ng b\u1EB1ng 3 \u0111\xF4i th\xF4ng",
    theme: "pha-sanh-hay-giu",
    difficulty: 3,
    hands: {
      me: [
        "4S",
        "4C",
        "5D",
        "5H",
        "6S",
        "6C"
      ],
      left: [
        "2C"
      ],
      top: [
        "9S",
        "10C",
        "JD"
      ],
      right: [
        "7D",
        "7H"
      ]
    },
    turn: "me",
    currentTrick: null,
    passed: [],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "B\xEAn tr\xE1i b\xE1o 2\u2663, b\xEAn ph\u1EA3i c\xF3 \u0111\xF4i 7, ng\u01B0\u1EDDi tr\xEAn c\xF3 s\u1EA3nh 9-10-J \u2014 \u0111\xE1nh l\u1EBB, \u0111\xF4i hay s\u1EA3nh \u0111\u1EC1u thua! \u0110\u1EEBng qu\xEAn 3 \u0111\xF4i th\xF4ng c\xF3 th\u1EC3 \u0111\xE1nh d\u1EABn v\xF2ng m\u1ED9t m\u1EA1ch c\u1EA3 6 l\xE1 \u0111\u1EC3 v\u1EC1 Nh\u1EA5t ngay."
  },
  {
    id: "P16",
    title: "\xC9p A\u2660 \u0111\u1ED1i th\u1EE7 tr\u01B0\u1EDBc khi xu\u1ED1ng heo",
    theme: "tinh-duong-ve",
    difficulty: 3,
    hands: {
      me: [
        "4C",
        "QD",
        "KC",
        "KH",
        "2S"
      ],
      left: [
        "8C",
        "AS"
      ],
      top: [
        "9H",
        "9D"
      ],
      right: [
        "10S"
      ]
    },
    turn: "me",
    currentTrick: null,
    passed: [],
    goal: "V\u1EC1 Nh\u1EA5t",
    explanation: "B\xEAn ph\u1EA3i b\xE1o 10\u2660, b\xEAn tr\xE1i c\xF3 A\u2660 v\xE0 8\u2663. Tuy\u1EC7t \u0111\u1ED1i kh\xF4ng \u0111\xE1nh 4\u2663 hay 2\u2660 tr\u01B0\u1EDBc (s\u1EBD k\u1EB9t l\u1EA1i l\xE1 nh\u1ECF tr\u01B0\u1EDBc A\u2660 v\xE0 10\u2660). H\xE3y \u0111\xE1nh \u0111\xF4i K ho\u1EB7c Q\u2666 \u0111\u1EC3 d\u1EE5 A\u2660 ra tr\u01B0\u1EDBc r\u1ED3i d\xF9ng 2\u2660 gi\xE0nh v\xF2ng v\u1EC1 Nh\u1EA5t!"
  }
];

// src/coach/puzzles/solver.ts
init_cards();
init_game();
init_rules_config();
init_view();
var SEAT_ID = { me: 0, left: 1, top: 2, right: 3 };
function puzzleToState(p) {
  const hands = ["me", "left", "top", "right"].map((k) => parseCards(p.hands[k] ?? []));
  return createCustomState({
    rules: { ...DEFAULT_RULES, numPlayers: 4, endMode: "ranking" },
    hands,
    turn: SEAT_ID[p.turn],
    current: p.currentTrick ? { by: SEAT_ID[p.currentTrick.by], cards: parseCards(p.currentTrick.cards) } : null,
    passed: (p.passed ?? []).map((s) => SEAT_ID[s])
  });
}
function stateKey(s) {
  const top = currentTop(s);
  const topStr = top ? `${top.player}:${top.combo.cards.join(",")}` : "-";
  const passStr = s.trick.passed.map((x) => x ? "1" : "0").join("");
  const handsStr = s.hands.map((h) => h.join(",")).join("|");
  return `${s.turn}|${s.trick.leader}|${topStr}|${passStr}|${handsStr}`;
}
function stateLegalMoves(s, p) {
  const top = currentTop(s);
  const plays = legalPlays(s.hands[p], top ? top.combo : null, s.requiredCard);
  const moves = plays.map((c) => ({ type: "play", cards: c.cards }));
  if (top) moves.push({ type: "pass" });
  return moves;
}
function orderMoves(p, moves) {
  return [...moves].sort((a, b) => {
    if (a.type === "pass" && b.type !== "pass") return 1;
    if (b.type === "pass" && a.type !== "pass") return -1;
    if (a.type === "play" && b.type === "play") {
      void p;
      return b.cards.length - a.cards.length || a.cards[a.cards.length - 1] - b.cards[b.cards.length - 1];
    }
    return 0;
  });
}
function solveFromState(start, maxNodes = 25e4) {
  const memo = /* @__PURE__ */ new Map();
  let visited = 0;
  const search = (s, depth) => {
    if (s.hands[0].length === 0) return { win: true, bestMove: null };
    for (let p2 = 1; p2 < s.n; p2++) {
      if (s.hands[p2].length === 0 && s.initialHands[p2].length > 0) return { win: false, bestMove: null };
    }
    if (s.phase === "ended") {
      return { win: s.result?.ranking[0] === 0, bestMove: null };
    }
    const key = stateKey(s);
    const cached = memo.get(key);
    if (cached) return cached;
    if (visited >= maxNodes || depth > 40) return { win: false, bestMove: null };
    visited++;
    const p = s.turn;
    const moves = orderMoves(p, stateLegalMoves(s, p));
    if (p === 0) {
      for (const m of moves) {
        const next = applyMove(s, p, m);
        if (next.hands[0].length === 0 || search(next, depth + 1).win) {
          const res3 = { win: true, bestMove: m };
          memo.set(key, res3);
          return res3;
        }
      }
      const res2 = { win: false, bestMove: null };
      memo.set(key, res2);
      return res2;
    }
    for (const m of moves) {
      const next = applyMove(s, p, m);
      if (next.hands[p].length === 0 || !search(next, depth + 1).win) {
        const res2 = { win: false, bestMove: m };
        memo.set(key, res2);
        return res2;
      }
    }
    const res = { win: true, bestMove: moves[0] ?? null };
    memo.set(key, res);
    return res;
  };
  const root = search(start, 0);
  const line = [];
  if (root.win) {
    let cur = start;
    let guard = 0;
    while (cur.phase === "playing" && cur.hands[0].length > 0 && guard++ < 25) {
      const r = cur.turn === 0 ? search(cur, 0) : { win: true, bestMove: stateLegalMoves(cur, cur.turn)[0] ?? null };
      const move = cur.turn === 0 ? r.bestMove : orderMoves(cur.turn, stateLegalMoves(cur, cur.turn))[0];
      if (!move) break;
      line.push({ player: cur.turn, move });
      cur = applyMove(cur, cur.turn, move);
    }
  }
  return { ...root, line, visited };
}

// server/app.ts
init_game();

// src/shared/vip.ts
var DAILY_GRANT_CAP = 5e6;
var DAILY_BET_LIMIT = 2e7;
var MIN_GAMES_FOR_SKILL_RANK = 5;
var VIP_FORMULA_TEXT = "\u0110i\u1EC3m VIP = (S\u1ED1 v\xE1n th\u1EAFng \xD7 60) + (T\u1ED5ng v\xE1n ch\u01A1i \xD7 15) + (B\xE0i h\u1ECDc xong \xD7 120) + (Th\u1EBF b\xE0i \u0111\xE3 gi\u1EA3i \xD7 150) + (L\xE3i r\xF2ng Ti\u1EBFn L\xEAn / 2.000).";
var VIP_TIERS = [
  {
    level: 1,
    name: "VIP 1 \xB7 \u0110\u1ED3ng",
    shortName: "\u0110\u1ED3ng",
    minPoints: 0,
    badgeBg: "bg-amber-900/60 border-amber-600/60",
    badgeText: "text-amber-200",
    ringColor: "#b45309",
    dailyBonusMultiplier: 1,
    perk: "Khung \u0110\u1ED3ng \xB7 \u0110i\u1EC3m danh nh\u1EADn t\u1EDBi 500K/ng\xE0y"
  },
  {
    level: 2,
    name: "VIP 2 \xB7 B\u1EA1c",
    shortName: "B\u1EA1c",
    minPoints: 500,
    badgeBg: "bg-slate-600/50 border-slate-300/60",
    badgeText: "text-slate-100",
    ringColor: "#cbd5e1",
    dailyBonusMultiplier: 1.15,
    perk: "Khung B\u1EA1c \xB7 Th\u01B0\u1EDFng \u01B0u \u0111\xE3i +15%"
  },
  {
    level: 3,
    name: "VIP 3 \xB7 V\xE0ng",
    shortName: "V\xE0ng",
    minPoints: 1500,
    badgeBg: "bg-amber-500/30 border-amber-300",
    badgeText: "text-amber-200",
    ringColor: "#f5c542",
    dailyBonusMultiplier: 1.3,
    perk: "Khung V\xE0ng \xE1nh kim \xB7 Th\u01B0\u1EDFng \u01B0u \u0111\xE3i +30%"
  },
  {
    level: 4,
    name: "VIP 4 \xB7 B\u1EA1ch Kim",
    shortName: "B\u1EA1ch Kim",
    minPoints: 3500,
    badgeBg: "bg-cyan-500/25 border-cyan-300",
    badgeText: "text-cyan-100",
    ringColor: "#22d3ee",
    dailyBonusMultiplier: 1.5,
    perk: "Khung B\u1EA1ch Kim \xB7 M\u1EDF kho\xE1 b\xE0n Cao Th\u1EE7"
  },
  {
    level: 5,
    name: "VIP 5 \xB7 Kim C\u01B0\u01A1ng",
    shortName: "Kim C\u01B0\u01A1ng",
    minPoints: 7e3,
    badgeBg: "bg-sky-500/30 border-sky-300",
    badgeText: "text-sky-100",
    ringColor: "#38bdf8",
    dailyBonusMultiplier: 1.75,
    perk: "Khung Kim C\u01B0\u01A1ng \xB7 Th\u01B0\u1EDFng \u01B0u \u0111\xE3i +75%"
  },
  {
    level: 6,
    name: "VIP 6 \xB7 Cao Th\u1EE7",
    shortName: "Cao Th\u1EE7",
    minPoints: 12e3,
    badgeBg: "bg-purple-600/35 border-purple-300",
    badgeText: "text-purple-100",
    ringColor: "#c084fc",
    dailyBonusMultiplier: 2,
    perk: "Khung Cao Th\u1EE7 \xB7 Huy hi\u1EC7u n\u1ED5i b\u1EADt tr\xEAn BXH"
  },
  {
    level: 7,
    name: "VIP 7 \xB7 Huy\u1EC1n Tho\u1EA1i",
    shortName: "Huy\u1EC1n Tho\u1EA1i",
    minPoints: 2e4,
    badgeBg: "bg-gradient-to-r from-amber-500/40 to-rose-500/40 border-amber-300",
    badgeText: "text-amber-100",
    ringColor: "#fbbf24",
    dailyBonusMultiplier: 2.5,
    perk: "Khung Ho\xE0ng Kim \xB7 Vinh danh Top Huy\u1EC1n Tho\u1EA1i"
  }
];
function computeVipPoints(input) {
  const winPts = Math.max(0, input.wins) * 60;
  const playPts = Math.max(0, input.games) * 15;
  const profitPts = input.netProfit > 0 ? Math.floor(input.netProfit / 2e3) : 0;
  const studyPts = Math.max(0, input.lessonsDone) * 120 + Math.max(0, input.puzzlesSolved) * 150;
  return Math.max(0, winPts + playPts + profitPts + studyPts);
}
function getVipTier(points) {
  let current = VIP_TIERS[0];
  let idx = 0;
  for (let i = 0; i < VIP_TIERS.length; i++) {
    if (points >= VIP_TIERS[i].minPoints) {
      current = VIP_TIERS[i];
      idx = i;
    }
  }
  const next = VIP_TIERS[idx + 1] ?? null;
  if (!next) return { current, next: null, progress: 1 };
  const span = Math.max(1, next.minPoints - current.minPoints);
  const progress = Math.min(1, Math.max(0, (points - current.minPoints) / span));
  return { current, next, progress };
}
function todayKey(now2 = Date.now()) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date(now2));
  } catch {
    const vn = new Date(now2 + 7 * 3600 * 1e3);
    return vn.toISOString().slice(0, 10);
  }
}

// src/taixiu/engine/taixiu.config.ts
var TAIXIU_CONFIG = {
  /** Chu kỳ bàn Live: 15s đặt cược → 3s lắc xúc xắc → 20s mở bát (tự mở khi hết giờ). */
  bettingSec: 15,
  shakingSec: 3,
  revealSec: 20,
  /** Mỗi 50 ván tạo cầu/bàn mới. */
  roundsPerShoe: 50,
  /** Số chip tối đa bấm đặt trong 1 ván. */
  maxChipsPerRound: 40,
  limits: {
    minBet: 5e3,
    maxBet: 5e6,
    dailyBetCap: 2e7
  },
  payouts: {
    tai: 1,
    xiu: 1,
    even: 1,
    odd: 1,
    anyTriple: 30,
    total4: 60,
    total5: 30,
    total6: 18,
    total7: 12,
    total8: 8,
    total9: 6,
    total10: 6,
    total11: 6,
    total12: 6,
    total13: 8,
    total14: 12,
    total15: 18,
    total16: 30,
    total17: 60
  }
};

// src/taixiu/engine/taixiu.ts
function evaluateDice(dice) {
  const [a, b, c] = dice;
  const total = a + b + c;
  const isTriple = a === b && b === c;
  const outcome = isTriple ? "triple" : total >= 11 ? "tai" : "xiu";
  return { dice, total, isTriple, outcome, isEven: total % 2 === 0 };
}
function rollDiceFromInts(nextInt) {
  const d = [nextInt(6) + 1, nextInt(6) + 1, nextInt(6) + 1];
  return evaluateDice(d);
}
function taiXiuTotalStake(bets) {
  let sum = 0;
  for (const v of Object.values(bets)) {
    if (typeof v === "number" && v > 0) sum += v;
  }
  return sum;
}
function validateTaiXiuBets(bets, tableGold, maxBet = TAIXIU_CONFIG.limits.maxBet) {
  if ((bets.tai ?? 0) > 0 && (bets.xiu ?? 0) > 0) {
    return "Kh\xF4ng th\u1EC3 \u0111\u1EB7t \u0111\u1ED3ng th\u1EDDi c\u1EA3 c\u1EEDa T\xE0i v\xE0 c\u1EEDa X\u1EC9u.";
  }
  if ((bets.even ?? 0) > 0 && (bets.odd ?? 0) > 0) {
    return "Kh\xF4ng th\u1EC3 \u0111\u1EB7t \u0111\u1ED3ng th\u1EDDi c\u1EA3 c\u1EEDa Ch\u1EB5n v\xE0 c\u1EEDa L\u1EBB.";
  }
  const total = taiXiuTotalStake(bets);
  if (total > tableGold) {
    return "T\u1ED5ng ti\u1EC1n c\u01B0\u1EE3c v\u01B0\u1EE3t qu\xE1 s\u1ED1 v\xE0ng tr\xEAn b\xE0n.";
  }
  for (const v of Object.values(bets)) {
    if (typeof v === "number" && v > 0) {
      if (v < TAIXIU_CONFIG.limits.minBet) return `M\u1ED7i c\u1EEDa t\u1ED1i thi\u1EC3u ${TAIXIU_CONFIG.limits.minBet.toLocaleString("vi-VN")} v\xE0ng.`;
      if (v > maxBet) return `M\u1ED7i c\u1EEDa t\u1ED1i \u0111a ${maxBet.toLocaleString("vi-VN")} v\xE0ng.`;
    }
  }
  return null;
}
function betRatioForRoll(bet, roll) {
  if (bet === "tai") return !roll.isTriple && roll.total >= 11 && roll.total <= 17 ? TAIXIU_CONFIG.payouts.tai : 0;
  if (bet === "xiu") return !roll.isTriple && roll.total >= 4 && roll.total <= 10 ? TAIXIU_CONFIG.payouts.xiu : 0;
  if (bet === "even") return !roll.isTriple && roll.isEven ? TAIXIU_CONFIG.payouts.even : 0;
  if (bet === "odd") return !roll.isTriple && !roll.isEven ? TAIXIU_CONFIG.payouts.odd : 0;
  if (bet === "anyTriple") return roll.isTriple ? TAIXIU_CONFIG.payouts.anyTriple : 0;
  if (bet.startsWith("total")) {
    const target = Number(bet.slice(5));
    return roll.total === target ? TAIXIU_CONFIG.payouts[bet] ?? 0 : 0;
  }
  if (bet.startsWith("single")) {
    const face = Number(bet.slice(6));
    const matches2 = roll.dice.filter((d) => d === face).length;
    return matches2;
  }
  return 0;
}
function settleTaiXiu(bets, roll) {
  const results = [];
  let totalStake2 = 0;
  let totalReturn = 0;
  for (const [k, stake] of Object.entries(bets)) {
    if (!stake || stake <= 0) continue;
    totalStake2 += stake;
    const ratio = betRatioForRoll(k, roll);
    const win = ratio > 0;
    const profit = win ? Math.floor(stake * ratio) : -stake;
    const returnAmount = win ? stake + Math.floor(stake * ratio) : 0;
    totalReturn += returnAmount;
    results.push({ bet: k, stake, win, ratio, profit, returnAmount });
  }
  return {
    totalStake: totalStake2,
    totalReturn,
    net: totalReturn - totalStake2,
    results
  };
}

// src/wallet/wallet.config.ts
var WALLET_CONFIG = {
  /** Số vàng lần đầu mở app. */
  initialBalance: 1e6,
  /** Nhận vàng miễn phí khi ví + bàn dưới ngưỡng. */
  freeGrant: 1e6,
  freeThreshold: 1e4,
  /** Nút chọn nhanh khi mang vàng vào bàn. */
  quickBuyIns: [5e4, 1e5, 2e5, 5e5, 1e6],
  /** Số phiên lưu trong lịch sử ví. */
  historyLimit: 300,
  tienLen: {
    /** Mức cược B (vàng). */
    bets: [1e3, 5e3, 1e4, 2e4, 5e4, 1e5],
    /** Mang vào tối thiểu = hệ số × mức cược. */
    minBuyInMultiplier: 20,
    /** Bắt đầu ván mới cần tối thiểu hệ số × mức cược trên bàn. */
    minToPlayMultiplier: 5,
    /** Vàng ngẫu nhiên của máy. */
    botGoldMin: 2e5,
    botGoldMax: 5e6
  },
  baccarat: {
    /** Mang vào tối thiểu = hệ số × cược tối thiểu. */
    minBuyInMultiplier: 10
  },
  taixiu: {
    /** Mang vào tối thiểu = hệ số × cược tối thiểu (5.000). */
    minBuyInMultiplier: 10
  }
};

// src/wallet/walletLogic.ts
var WalletError = class extends Error {
};
function createWallet(now2 = Date.now()) {
  return {
    version: 1,
    balance: WALLET_CONFIG.initialBalance,
    session: null,
    history: [],
    series: [{ t: now2, balance: WALLET_CONFIG.initialBalance }],
    freeClaims: 0
  };
}
function sanitizeWallet(raw, now2 = Date.now()) {
  if (!raw || typeof raw !== "object") return createWallet(now2);
  const r = raw;
  const num = (x, d) => typeof x === "number" && Number.isFinite(x) ? Math.floor(x) : d;
  const balance = Math.max(0, num(r.balance, WALLET_CONFIG.initialBalance));
  let session = null;
  if (r.session && typeof r.session === "object") {
    const s = r.session;
    if ((s.game === "tienlen" || s.game === "baccarat" || s.game === "taixiu") && typeof s.id === "string") {
      session = {
        id: s.id,
        game: s.game,
        startedAt: num(s.startedAt, now2),
        broughtIn: Math.max(0, num(s.broughtIn, 0)),
        tableGold: num(s.tableGold, 0),
        games: Math.max(0, num(s.games, 0)),
        options: s.options && typeof s.options === "object" ? s.options : {}
      };
    }
  }
  return {
    version: 1,
    balance,
    session,
    history: Array.isArray(r.history) ? r.history.slice(0, WALLET_CONFIG.historyLimit) : [],
    series: Array.isArray(r.series) && r.series.length ? r.series.slice(-500) : [{ t: now2, balance }],
    freeClaims: Math.max(0, num(r.freeClaims, 0))
  };
}
function totalGold(w) {
  return w.balance + Math.max(0, w.session?.tableGold ?? 0);
}
function canClaimFree(w) {
  return totalGold(w) < WALLET_CONFIG.freeThreshold;
}
function withPoint(w, now2) {
  const series = [...w.series, { t: now2, balance: totalGold(w) }].slice(-500);
  return { ...w, series };
}
function newId(now2) {
  return `${now2.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}
function buyIn(w, game, amount, minimum, options = {}, now2 = Date.now()) {
  if (w.session) throw new WalletError("\u0110ang c\xF3 phi\xEAn ch\u01A1i kh\xE1c, h\xE3y r\u1EDDi b\xE0n tr\u01B0\u1EDBc.");
  const a = Math.floor(amount);
  if (!Number.isFinite(a) || a <= 0) throw new WalletError("S\u1ED1 v\xE0ng kh\xF4ng h\u1EE3p l\u1EC7.");
  if (a > w.balance) throw new WalletError("Kh\xF4ng \u0111\u1EE7 v\xE0ng trong v\xED.");
  if (a < minimum) throw new WalletError(`T\u1ED1i thi\u1EC3u ph\u1EA3i mang ${minimum.toLocaleString("vi-VN")} v\xE0ng.`);
  return {
    ...w,
    balance: w.balance - a,
    session: { id: newId(now2), game, startedAt: now2, broughtIn: a, tableGold: a, games: 0, options }
  };
}
function addToTable(w, amount) {
  if (!w.session) throw new WalletError("Ch\u01B0a \u1EDF b\xE0n n\xE0o.");
  const a = Math.floor(amount);
  if (!Number.isFinite(a) || a <= 0) throw new WalletError("S\u1ED1 v\xE0ng kh\xF4ng h\u1EE3p l\u1EC7.");
  if (a > w.balance) throw new WalletError("Kh\xF4ng \u0111\u1EE7 v\xE0ng trong v\xED.");
  return {
    ...w,
    balance: w.balance - a,
    session: { ...w.session, broughtIn: w.session.broughtIn + a, tableGold: w.session.tableGold + a }
  };
}
function setTableGold(w, tableGold, gamesPlayed) {
  if (!w.session) return w;
  const g = Math.round(tableGold);
  if (!Number.isFinite(g)) return w;
  return { ...w, session: { ...w.session, tableGold: g, games: gamesPlayed ?? w.session.games } };
}
function leaveTable(w, now2 = Date.now(), note) {
  const s = w.session;
  if (!s) return { wallet: w, record: null };
  const out = Math.max(0, Math.floor(s.tableGold));
  const record = {
    id: s.id,
    game: s.game,
    startedAt: s.startedAt,
    endedAt: now2,
    broughtIn: s.broughtIn,
    broughtOut: out,
    profit: out - s.broughtIn,
    games: s.games,
    note
  };
  const next = {
    ...w,
    balance: w.balance + out,
    session: null,
    history: [record, ...w.history].slice(0, WALLET_CONFIG.historyLimit)
  };
  return { wallet: withPoint(next, now2), record };
}
function claimFree(w, now2 = Date.now()) {
  if (!canClaimFree(w)) throw new WalletError("Ch\u1EC9 nh\u1EADn \u0111\u01B0\u1EE3c khi v\xED + b\xE0n d\u01B0\u1EDBi 10.000 v\xE0ng.");
  return withPoint({ ...w, balance: w.balance + WALLET_CONFIG.freeGrant, freeClaims: w.freeClaims + 1 }, now2);
}

// server/auth.ts
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
var DAILY_MISSIONS = [
  { id: "play_tl_3", title: "Ho\xE0n th\xE0nh 3 v\xE1n Ti\u1EBFn L\xEAn Mi\u1EC1n Nam", target: 3, reward: 3e5, metric: "tienlen" },
  { id: "play_bac_5", title: "Tr\u1EA3i nghi\u1EC7m 5 v\xE1n Baccarat Live", target: 5, reward: 35e4, metric: "baccarat" },
  { id: "play_tx_5", title: "M\u1EDF b\xE1t 5 phi\xEAn T\xE0i X\u1EC9u X\xFAc X\u1EAFc", target: 5, reward: 35e4, metric: "taixiu" },
  { id: "study_1", title: "Ho\xE0n th\xE0nh 1 b\xE0i h\u1ECDc ho\u1EB7c th\u1EBF b\xE0i", target: 1, reward: 5e5, metric: "study" }
];
var CHECKIN_REWARDS = [3e5, 4e5, 5e5, 6e5, 75e4, 9e5, 12e5];
var SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
var AUTH_SECRET = () => process.env.AUTH_SECRET || "huuluan-card-arena-default-secret";
function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(password, salt, 32).toString("hex");
  return { hash, salt };
}
function verifyPassword(password, salt, storedHash) {
  const computed = scryptSync(password, salt, 32);
  const target = Buffer.from(storedHash, "hex");
  if (computed.length !== target.length) return false;
  return timingSafeEqual(computed, target);
}
function signSessionToken(sid, userId, expiresAt) {
  const payload = Buffer.from(JSON.stringify({ sid, uid: userId, exp: expiresAt })).toString("base64url");
  const sig = createHmac("sha256", AUTH_SECRET()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifySessionToken(token, now2 = Date.now()) {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", AUTH_SECRET()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof parsed.sid !== "string" || typeof parsed.uid !== "string" || typeof parsed.exp !== "number") return null;
    if (parsed.exp <= now2) return null;
    return { sid: parsed.sid, uid: parsed.uid, exp: parsed.exp };
  } catch {
    return null;
  }
}
function createSessionRecord(userId, now2 = Date.now()) {
  const sid = `s_${randomBytes(12).toString("hex")}`;
  const expiresAt = now2 + SESSION_TTL_MS;
  const session = { sid, userId, createdAt: now2, expiresAt, revoked: false };
  return { session, token: signSessionToken(sid, userId, expiresAt) };
}
var RateLimiter = class {
  buckets = /* @__PURE__ */ new Map();
  check(key, maxRequests, windowMs, now2 = Date.now()) {
    const arr = (this.buckets.get(key) ?? []).filter((t) => now2 - t < windowMs);
    if (arr.length >= maxRequests) {
      const oldest = arr[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now2) / 1e3));
      this.buckets.set(key, arr);
      return { allowed: false, retryAfterSec };
    }
    arr.push(now2);
    this.buckets.set(key, arr);
    return { allowed: true, retryAfterSec: 0 };
  }
};
function normalizeDailyCounters(u, now2 = Date.now()) {
  const today = todayKey(now2);
  if (u.dailyGrantDate !== today) {
    u.dailyGrantDate = today;
    u.dailyGrantUsed = 0;
  }
  if (u.claimedMissionsDate !== today) {
    u.claimedMissionsDate = today;
    u.claimedMissions = [];
  }
  if (u.dailyProgressDate !== today) {
    u.dailyProgressDate = today;
    u.dailyProgress = { tienlen: 0, baccarat: 0, taixiu: 0, study: 0 };
  }
  if (u.dailyBetDate !== today) {
    u.dailyBetDate = today;
    u.dailyBetUsed = 0;
  }
}
function sanitizeUserAccount(raw, now2 = Date.now()) {
  const today = todayKey(now2);
  const w = sanitizeWallet(raw.wallet ?? { version: 1, balance: raw.balance ?? 1e6 }, now2);
  const legacyLessons = typeof raw.lessonsDone === "number" ? [] : raw.learning?.lessonsDone ?? [];
  const legacyPuzzles = typeof raw.puzzlesSolved === "number" ? [] : raw.learning?.puzzlesSolved ?? [];
  return {
    id: raw.id,
    email: raw.email.trim().toLowerCase(),
    displayName: raw.displayName.trim().slice(0, 28) || "Ng\u01B0\u1EDDi ch\u01A1i",
    passwordHash: raw.passwordHash,
    salt: raw.salt,
    avatarVariant: typeof raw.avatarVariant === "number" ? Math.max(0, Math.min(11, Math.floor(raw.avatarVariant))) : 0,
    avatarImage: typeof raw.avatarImage === "string" && raw.avatarImage.startsWith("data:image/") ? raw.avatarImage : null,
    createdAt: typeof raw.createdAt === "number" ? raw.createdAt : now2,
    wallet: w,
    ledger: Array.isArray(raw.ledger) ? raw.ledger.slice(0, 500) : [],
    processedKeys: raw.processedKeys && typeof raw.processedKeys === "object" ? raw.processedKeys : {},
    settings: raw.settings && typeof raw.settings === "object" ? raw.settings : null,
    learning: {
      lessonsDone: Array.isArray(legacyLessons) ? legacyLessons : [],
      puzzlesSolved: Array.isArray(legacyPuzzles) ? legacyPuzzles : [],
      baccaratCoupsStudied: raw.learning?.baccaratCoupsStudied ?? 0
    },
    tienLen: {
      stats: raw.tienLen?.stats ?? null,
      records: Array.isArray(raw.tienLen?.records) ? raw.tienLen.records.slice(0, 20) : [],
      onlineWins: raw.tienLen?.onlineWins ?? 0,
      onlineGames: raw.tienLen?.onlineGames ?? 0,
      onlineNetProfit: raw.tienLen?.onlineNetProfit ?? 0
    },
    chanceStats: {
      baccaratGames: raw.chanceStats?.baccaratGames ?? 0,
      baccaratNet: raw.chanceStats?.baccaratNet ?? 0,
      taixiuGames: raw.chanceStats?.taixiuGames ?? 0,
      taixiuNet: raw.chanceStats?.taixiuNet ?? 0
    },
    dailyGrantDate: raw.dailyGrantDate ?? today,
    dailyGrantUsed: Math.max(0, Math.floor(raw.dailyGrantUsed ?? 0)),
    checkinStreak: Math.max(0, Math.floor(raw.checkinStreak ?? 0)),
    lastCheckinDate: raw.lastCheckinDate ?? null,
    luckyBoxDate: raw.luckyBoxDate ?? null,
    claimedMissionsDate: raw.claimedMissionsDate ?? today,
    claimedMissions: Array.isArray(raw.claimedMissions) ? raw.claimedMissions : [],
    dailyProgressDate: raw.dailyProgressDate ?? today,
    dailyProgress: raw.dailyProgress ?? { tienlen: 0, baccarat: 0, taixiu: 0, study: 0 },
    dailyBetDate: raw.dailyBetDate ?? today,
    dailyBetUsed: Math.max(0, Math.floor(raw.dailyBetUsed ?? 0))
  };
}
function createUserAccount(email, displayName, password, now2 = Date.now()) {
  const { hash, salt } = hashPassword(password);
  const id = `u_${randomBytes(6).toString("hex")}`;
  const acc = sanitizeUserAccount(
    {
      id,
      email,
      displayName,
      passwordHash: hash,
      salt,
      avatarVariant: Math.floor(Math.random() * 8),
      createdAt: now2
    },
    now2
  );
  acc.ledger.unshift({
    id: `tx_${randomBytes(6).toString("hex")}`,
    userId: id,
    kind: "initial",
    amount: acc.wallet.balance,
    balanceAfter: acc.wallet.balance,
    refId: "register",
    note: "T\u1EB7ng v\u1ED1n v\xE0ng \u1EA3o kh\u1EDFi t\u1EA1o t\xE0i kho\u1EA3n m\u1EDBi",
    createdAt: now2
  });
  return acc;
}
function recordLedgerTx(u, tx, now2 = Date.now()) {
  const amount = Math.trunc(tx.amount);
  if (tx.idempotencyKey) {
    const existing = u.ledger.find((e) => e.idempotencyKey === tx.idempotencyKey);
    if (existing) return { entry: existing, duplicate: true };
  }
  const nextBalance = u.wallet.balance + amount;
  if (!tx.allowNegative && nextBalance < 0) {
    throw new Error("S\u1ED1 d\u01B0 v\xED kh\xF4ng \u0111\u1EE7 cho giao d\u1ECBch n\xE0y.");
  }
  u.wallet.balance = Math.max(0, nextBalance);
  u.wallet.series = [...u.wallet.series.slice(-499), { t: now2, balance: u.wallet.balance }];
  const entry = {
    id: `tx_${randomBytes(6).toString("hex")}`,
    userId: u.id,
    kind: tx.kind,
    amount,
    balanceAfter: u.wallet.balance,
    refId: tx.refId,
    note: tx.note,
    createdAt: now2,
    idempotencyKey: tx.idempotencyKey
  };
  u.ledger = [entry, ...u.ledger].slice(0, 500);
  return { entry, duplicate: false };
}
function rememberIdempotentResult(u, key, result, now2 = Date.now()) {
  if (!key) return;
  u.processedKeys[key] = { at: now2, result };
  const keys = Object.keys(u.processedKeys);
  if (keys.length > 250) {
    keys.sort((a, b) => u.processedKeys[a].at - u.processedKeys[b].at).slice(0, keys.length - 200).forEach((k) => delete u.processedKeys[k]);
  }
}
function getIdempotentResult(u, key) {
  if (!key || !u.processedKeys[key]) return null;
  return u.processedKeys[key].result;
}
function toPublicProfile(u, now2 = Date.now()) {
  normalizeDailyCounters(u, now2);
  const tlWins = (u.tienLen.stats?.wins ?? 0) + u.tienLen.onlineWins;
  const tlGames = (u.tienLen.stats?.games ?? 0) + u.tienLen.onlineGames;
  const tlNet = u.tienLen.onlineNetProfit;
  const chanceGames = u.chanceStats.baccaratGames + u.chanceStats.taixiuGames;
  const chanceNet = u.chanceStats.baccaratNet + u.chanceStats.taixiuNet;
  const vipPoints = computeVipPoints({
    wins: tlWins,
    games: tlGames + chanceGames,
    netProfit: tlNet,
    lessonsDone: u.learning.lessonsDone.length,
    puzzlesSolved: u.learning.puzzlesSolved.length
  });
  const { current, next, progress } = getVipTier(vipPoints);
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    avatarVariant: u.avatarVariant,
    avatarImage: u.avatarImage,
    balance: u.wallet.balance,
    tableGold: Math.max(0, u.wallet.session?.tableGold ?? 0),
    tienLenWins: tlWins,
    tienLenGames: tlGames,
    tienLenWinRate: tlGames > 0 ? Math.round(tlWins / tlGames * 100) : 0,
    tienLenNetProfit: tlNet,
    chanceGames,
    chanceNetProfit: chanceNet,
    lessonsDone: u.learning.lessonsDone.length,
    puzzlesSolved: u.learning.puzzlesSolved.length,
    vipPoints,
    vipLevel: current.level,
    vipName: current.name,
    vipShort: current.shortName,
    vipRing: current.ringColor,
    vipProgress: progress,
    nextVipName: next ? next.name : null,
    nextVipPoints: next ? next.minPoints : null,
    dailyGrantDate: u.dailyGrantDate,
    dailyGrantUsed: u.dailyGrantUsed,
    dailyGrantRemaining: Math.max(0, DAILY_GRANT_CAP - u.dailyGrantUsed),
    dailyGrantCap: DAILY_GRANT_CAP,
    dailyBetUsed: u.dailyBetUsed
  };
}
function grantDailyPoints(u, requested, meta, now2 = Date.now()) {
  normalizeDailyCounters(u, now2);
  if (meta.idempotencyKey) {
    const existing = u.ledger.find((e) => e.idempotencyKey === meta.idempotencyKey);
    if (existing) {
      return {
        granted: existing.amount,
        remaining: Math.max(0, DAILY_GRANT_CAP - u.dailyGrantUsed),
        entry: existing,
        duplicate: true
      };
    }
  }
  const remainingBefore = Math.max(0, DAILY_GRANT_CAP - u.dailyGrantUsed);
  if (remainingBefore <= 0) return { granted: 0, remaining: 0, entry: null, duplicate: false };
  const granted = Math.min(remainingBefore, Math.max(0, Math.floor(requested)));
  if (granted <= 0) return { granted: 0, remaining: remainingBefore, entry: null, duplicate: false };
  u.dailyGrantUsed += granted;
  const { entry } = recordLedgerTx(
    u,
    {
      kind: meta.kind,
      amount: granted,
      refId: meta.refId,
      note: meta.note,
      idempotencyKey: meta.idempotencyKey
    },
    now2
  );
  return { granted, remaining: Math.max(0, DAILY_GRANT_CAP - u.dailyGrantUsed), entry, duplicate: false };
}
function buildLeaderboard(users, mode = "vip", now2 = Date.now()) {
  const realEntries = Object.values(users).map((u) => {
    const p = toPublicProfile(u, now2);
    return {
      id: p.id,
      displayName: p.displayName,
      avatarVariant: p.avatarVariant,
      avatarImage: p.avatarImage,
      vipPoints: p.vipPoints,
      vipLevel: p.vipLevel,
      vipShort: p.vipShort,
      vipRing: p.vipRing,
      wins: p.tienLenWins,
      games: p.tienLenGames,
      winRate: p.tienLenWinRate,
      netProfit: p.tienLenNetProfit,
      lessonsDone: p.lessonsDone,
      puzzlesSolved: p.puzzlesSolved,
      qualifiedSkill: p.tienLenGames >= MIN_GAMES_FOR_SKILL_RANK,
      isBot: false
    };
  });
  const combined = realEntries;
  if (mode === "skill") {
    const qualified = combined.filter((x) => x.qualifiedSkill).sort((a, b) => b.winRate - a.winRate || b.wins - a.wins || b.vipPoints - a.vipPoints);
    return qualified.slice(0, 30).map((item, idx) => ({ ...item, rank: idx + 1 }));
  }
  const byVip = combined.sort((a, b) => b.vipPoints - a.vipPoints || b.netProfit - a.netProfit);
  return byVip.slice(0, 30).map((item, idx) => ({ ...item, rank: idx + 1 }));
}

// server/db.ts
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
function createEmptyDB(now2 = Date.now()) {
  return {
    version: 2,
    updatedAt: now2,
    wallet: sanitizeWallet(null, now2),
    settings: null,
    tienLen: { stats: null, records: [] },
    learning: { lessonsDone: [], puzzlesSolved: [], baccaratCoupsStudied: 0 },
    baccarat: { coupsTotal: 0, recentCoups: [] },
    taixiu: { coupsTotal: 0, recentCoups: [] },
    users: {},
    sessions: {},
    liveTickets: {},
    roomsSnapshot: []
  };
}
function sanitizeDB(raw, now2 = Date.now()) {
  const base = createEmptyDB(now2);
  if (!raw || typeof raw !== "object") return base;
  const r = raw;
  const lessonsDone = Array.isArray(r.learning?.lessonsDone) ? [...new Set(r.learning.lessonsDone.filter((x) => typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 10))].sort((a, b) => a - b) : [];
  const puzzlesSolved = Array.isArray(r.learning?.puzzlesSolved) ? [...new Set(r.learning.puzzlesSolved.filter((x) => typeof x === "string" && x.length > 0))] : [];
  const baccaratCoupsStudied = typeof r.learning?.baccaratCoupsStudied === "number" && Number.isFinite(r.learning.baccaratCoupsStudied) ? Math.max(0, Math.floor(r.learning.baccaratCoupsStudied)) : 0;
  const users = {};
  if (r.users && typeof r.users === "object") {
    for (const [uid, u] of Object.entries(r.users)) {
      if (u && typeof u === "object" && typeof u.email === "string" && typeof u.passwordHash === "string" && typeof u.salt === "string") {
        users[uid] = sanitizeUserAccount({ ...u, id: u.id || uid }, now2);
      }
    }
  }
  const sessions = {};
  if (r.sessions && typeof r.sessions === "object") {
    for (const [sid, s] of Object.entries(r.sessions)) {
      if (s && typeof s === "object" && typeof s.userId === "string" && typeof s.expiresAt === "number" && s.expiresAt > now2 && !s.revoked) {
        sessions[sid] = s;
      }
    }
  }
  return {
    version: 2,
    updatedAt: typeof r.updatedAt === "number" ? r.updatedAt : now2,
    wallet: sanitizeWallet(r.wallet, now2),
    settings: r.settings && typeof r.settings === "object" ? r.settings : null,
    tienLen: {
      stats: r.tienLen?.stats && typeof r.tienLen.stats === "object" ? r.tienLen.stats : null,
      records: Array.isArray(r.tienLen?.records) ? r.tienLen.records.slice(0, 20) : []
    },
    learning: { lessonsDone, puzzlesSolved, baccaratCoupsStudied },
    baccarat: {
      coupsTotal: typeof r.baccarat?.coupsTotal === "number" ? Math.max(0, Math.floor(r.baccarat.coupsTotal)) : 0,
      recentCoups: Array.isArray(r.baccarat?.recentCoups) ? r.baccarat.recentCoups.slice(0, 100) : []
    },
    taixiu: {
      coupsTotal: typeof r.taixiu?.coupsTotal === "number" ? Math.max(0, Math.floor(r.taixiu.coupsTotal)) : 0,
      recentCoups: Array.isArray(r.taixiu?.recentCoups) ? r.taixiu.recentCoups.slice(0, 100) : []
    },
    users,
    sessions,
    liveTickets: r.liveTickets && typeof r.liveTickets === "object" ? r.liveTickets : {},
    roomsSnapshot: Array.isArray(r.roomsSnapshot) ? r.roomsSnapshot : []
  };
}
var JsonStore = class {
  state;
  chain = Promise.resolve();
  filePath;
  constructor(filePath) {
    this.filePath = filePath;
    this.state = this.load();
  }
  load() {
    try {
      if (!existsSync(this.filePath)) {
        const fresh = createEmptyDB();
        this.write(fresh);
        return fresh;
      }
      const text = readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(text);
      const needsMigration = parsed?.version !== 2;
      if (needsMigration) {
        const backupPath = `${this.filePath}.v${parsed?.version ?? 1}.backup.${Date.now()}.json`;
        try {
          copyFileSync(this.filePath, backupPath);
        } catch {
        }
      }
      const clean = sanitizeDB(parsed);
      if (needsMigration) {
        try {
          this.write(clean);
        } catch {
        }
      }
      return clean;
    } catch {
      const fresh = createEmptyDB();
      this.write(fresh);
      return fresh;
    }
  }
  write(db) {
    const dir = dirname(this.filePath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const serialized = JSON.stringify(db, null, 2);
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
    writeFileSync(tmp, serialized, "utf8");
    try {
      renameSync(tmp, this.filePath);
    } catch {
      writeFileSync(this.filePath, serialized, "utf8");
    }
  }
  get() {
    return this.state;
  }
  /** Cập nhật đồng bộ trong 1 tick + ghi nguyên tử. */
  update(mutator) {
    mutator(this.state);
    this.state.updatedAt = Date.now();
    this.write(this.state);
    return this.state;
  }
  /** Tuần tự hoá các giao dịch tài chính bất đồng bộ để không có hai yêu cầu đồng thời nào đua ghi. */
  withLock(fn) {
    const run = this.chain.then(async () => {
      const result = await fn(this.state);
      this.state.updatedAt = Date.now();
      this.write(this.state);
      return result;
    });
    this.chain = run.catch(() => void 0);
    return run;
  }
};

// server/liveTables.ts
import { createHmac as createHmac2 } from "node:crypto";
var LIVE_TIMING = {
  bettingSec: 15,
  actionSec: 3,
  revealSec: 20,
  totalSec: 38,
  roundsPerShoe: 50,
  /**
   * Chính sách shoe & cầu:
   * - Bàn Live đồng bộ: dùng shoe 8 bộ cố định theo shoeIndex và reset bảng cầu mới sau đúng 50 ván (để mọi người chung cầu).
   * - Bàn Học Tập Baccarat (Solo): giữ nguyên luật lá cắt 14–20 lá cuối của engine gốc (src/baccarat/engine/shoe.ts).
   */
  cutCardPolicy: "live-50-round-sync-vs-solo-cut-card",
  /** Khoá cược ngay khi hết bettingSec (giây 15); thanh toán chỉ xảy ra sau khi kết thúc phase betting. */
  lockAtSec: 15
};
var LIVE_TABLES = [
  {
    id: "bac-hall",
    game: "baccarat",
    name: "Baccarat \u0110\u1EA1i S\u1EA3nh",
    subtitle: "C\xF3 hoa h\u1ED3ng \xB7 C\u1EA7u 50 v\xE1n \u0111\u1ED3ng b\u1ED9",
    tableType: "commission",
    minBet: 5e3,
    maxBet: 5e5,
    minVipLevel: 1,
    offsetSec: 0
  },
  {
    id: "bac-royal",
    game: "baccarat",
    name: "Baccarat Ho\xE0ng Gia",
    subtitle: "Kh\xF4ng hoa h\u1ED3ng \xB7 Super 6 t\u1EDBi 20:1",
    tableType: "noCommission",
    minBet: 1e4,
    maxBet: 1e6,
    minVipLevel: 1,
    offsetSec: 12
  },
  {
    id: "bac-pro",
    game: "baccarat",
    name: "Baccarat Cao Th\u1EE7",
    subtitle: "C\xF3 hoa h\u1ED3ng \xB7 M\u1EE9c c\u01B0\u1EE3c l\u1EDBn",
    tableType: "commission",
    minBet: 2e4,
    maxBet: 2e6,
    minVipLevel: 1,
    offsetSec: 24
  },
  {
    id: "bac-vip",
    game: "baccarat",
    name: "Baccarat VIP Ho\xE0ng Kim",
    subtitle: "Kh\xF4ng hoa h\u1ED3ng \xB7 B\xE0n VIP t\u1ED1i \u0111a 5M",
    tableType: "noCommission",
    minBet: 5e4,
    maxBet: 5e6,
    minVipLevel: 1,
    offsetSec: 6
  },
  {
    id: "tx-classic",
    game: "taixiu",
    name: "T\xE0i X\u1EC9u C\u1ED5 \u0110i\u1EC3n",
    subtitle: "X\xFAc x\u1EAFc 3D \xB7 T\u1EF1 m\u1EDF b\xE1t 20s",
    minBet: 5e3,
    maxBet: 5e5,
    minVipLevel: 1,
    offsetSec: 0
  },
  {
    id: "tx-vip",
    game: "taixiu",
    name: "T\xE0i X\u1EC9u Ho\xE0ng Kim",
    subtitle: "M\u1EE9c c\u01B0\u1EE3c cao \xB7 C\u1EA7u 50 phi\xEAn m\u1EDBi",
    minBet: 2e4,
    maxBet: 2e6,
    minVipLevel: 1,
    offsetSec: 16
  },
  {
    id: "tx-master",
    game: "taixiu",
    name: "T\xE0i X\u1EC9u Cao Th\u1EE7 5M",
    subtitle: "B\xE0n l\u1EDBn \xB7 T\u1EA5t tay t\u1EDBi 5 tri\u1EC7u",
    minBet: 5e4,
    maxBet: 5e6,
    minVipLevel: 1,
    offsetSec: 28
  }
];
var TABLE_SECRET = () => process.env.TABLE_SECRET || "huuluan-live-tables-deterministic-seed";
function makeDeterministicRng(seedKey) {
  let counter = 0;
  return (maxExclusive) => {
    const buf = createHmac2("sha256", TABLE_SECRET()).update(`${seedKey}:${counter++}`).digest();
    const u32 = buf.readUInt32BE(0);
    return u32 % maxExclusive;
  };
}
var PRESENCE_TTL_MS = 2e4;
var LivePresence = class {
  seen = /* @__PURE__ */ new Map();
  touch(tableId, viewerKey, now2 = Date.now()) {
    let m = this.seen.get(tableId);
    if (!m) {
      m = /* @__PURE__ */ new Map();
      this.seen.set(tableId, m);
    }
    m.set(viewerKey, now2);
  }
  count(tableId, now2 = Date.now()) {
    const m = this.seen.get(tableId);
    if (!m) return 0;
    for (const [k, t] of m) if (now2 - t > PRESENCE_TTL_MS) m.delete(k);
    return m.size;
  }
};
function getTableClock(def, nowMs = Date.now()) {
  const shiftedSec = Math.floor(nowMs / 1e3) + def.offsetSec;
  const roundIdx = Math.floor(shiftedSec / LIVE_TIMING.totalSec);
  const inRoundSec = (shiftedSec % LIVE_TIMING.totalSec + LIVE_TIMING.totalSec) % LIVE_TIMING.totalSec;
  const shoeIndex = Math.floor(roundIdx / LIVE_TIMING.roundsPerShoe) + 1;
  const roundInShoe = roundIdx % LIVE_TIMING.roundsPerShoe + 1;
  let phase;
  let phaseElapsedSec;
  let phaseRemainingSec;
  if (inRoundSec < LIVE_TIMING.bettingSec) {
    phase = "betting";
    phaseElapsedSec = inRoundSec;
    phaseRemainingSec = LIVE_TIMING.bettingSec - inRoundSec;
  } else if (inRoundSec < LIVE_TIMING.bettingSec + LIVE_TIMING.actionSec) {
    phase = "action";
    phaseElapsedSec = inRoundSec - LIVE_TIMING.bettingSec;
    phaseRemainingSec = LIVE_TIMING.bettingSec + LIVE_TIMING.actionSec - inRoundSec;
  } else {
    phase = "reveal";
    phaseElapsedSec = inRoundSec - LIVE_TIMING.bettingSec - LIVE_TIMING.actionSec;
    phaseRemainingSec = LIVE_TIMING.totalSec - inRoundSec;
  }
  return {
    now: nowMs,
    roundId: `${def.id}-s${shoeIndex}-r${roundInShoe}`,
    shoeIndex,
    roundInShoe,
    roundsPerShoe: LIVE_TIMING.roundsPerShoe,
    phase,
    phaseElapsedSec,
    phaseRemainingSec,
    bettingSec: LIVE_TIMING.bettingSec,
    actionSec: LIVE_TIMING.actionSec,
    revealSec: LIVE_TIMING.revealSec
  };
}
function generateBaccaratShoeRounds(tableId, shoeIndex, count) {
  const nextInt = makeDeterministicRng(`bac:${tableId}:${shoeIndex}`);
  const deck = freshDeckCards();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = nextInt(i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  let pos = 0;
  const draw = () => deck[pos++ % deck.length];
  const coups = [];
  for (let i = 0; i < count; i++) {
    coups.push(dealCoup(draw));
  }
  return coups;
}
function generateTaiXiuRound(tableId, shoeIndex, roundInShoe) {
  const nextInt = makeDeterministicRng(`tx:${tableId}:${shoeIndex}:${roundInShoe}`);
  return rollDiceFromInts(nextInt);
}
function coupToRoad(c) {
  return {
    winner: c.winner,
    playerPair: c.playerPair,
    bankerPair: c.bankerPair,
    natural: c.natural,
    playerTotal: c.playerTotal,
    bankerTotal: c.bankerTotal
  };
}
function getLiveBaccaratState(tableId, nowMs = Date.now()) {
  const def = LIVE_TABLES.find((t) => t.id === tableId && t.game === "baccarat");
  if (!def) return null;
  const clock = getTableClock(def, nowMs);
  const coups = generateBaccaratShoeRounds(def.id, clock.shoeIndex, clock.roundInShoe);
  const completedCount = clock.phase === "reveal" && clock.phaseRemainingSec <= 1 ? clock.roundInShoe : clock.roundInShoe - 1;
  const history = coups.slice(0, completedCount).map(coupToRoad);
  const currentCoup = clock.phase === "betting" ? null : coups[clock.roundInShoe - 1];
  return {
    def,
    clock,
    playersOnline: 0,
    history,
    currentCoup
  };
}
function getLiveTaiXiuState(tableId, nowMs = Date.now()) {
  const def = LIVE_TABLES.find((t) => t.id === tableId && t.game === "taixiu");
  if (!def) return null;
  const clock = getTableClock(def, nowMs);
  const completedCount = clock.phase === "reveal" && clock.phaseRemainingSec <= 1 ? clock.roundInShoe : clock.roundInShoe - 1;
  const history = [];
  for (let r = 1; r <= completedCount; r++) {
    const roll = generateTaiXiuRound(def.id, clock.shoeIndex, r);
    history.push({ roundInShoe: r, dice: roll.dice, total: roll.total, outcome: roll.outcome });
  }
  const currentRoll = clock.phase === "betting" ? null : generateTaiXiuRound(def.id, clock.shoeIndex, clock.roundInShoe);
  return {
    def,
    clock,
    playersOnline: 0,
    history,
    currentRoll
  };
}
function getLiveRoundResult(tableId, roundId, nowMs = Date.now()) {
  const def = LIVE_TABLES.find((t) => t.id === tableId);
  if (!def) return null;
  const m = /-s(\d+)-r(\d+)$/.exec(roundId);
  if (!m) return null;
  const shoeIndex = Number(m[1]);
  const roundInShoe = Number(m[2]);
  if (!Number.isInteger(shoeIndex) || !Number.isInteger(roundInShoe) || roundInShoe < 1 || roundInShoe > LIVE_TIMING.roundsPerShoe) {
    return null;
  }
  const cur = getTableClock(def, nowMs);
  const isPastRound = shoeIndex < cur.shoeIndex || shoeIndex === cur.shoeIndex && roundInShoe < cur.roundInShoe;
  const isCurrentRevealed = shoeIndex === cur.shoeIndex && roundInShoe === cur.roundInShoe && cur.phase !== "betting";
  if (!isPastRound && !isCurrentRevealed) {
    return { ready: false, game: def.game, tableType: def.tableType };
  }
  if (def.game === "baccarat") {
    const coups = generateBaccaratShoeRounds(def.id, shoeIndex, roundInShoe);
    return { ready: true, game: "baccarat", tableType: def.tableType ?? "commission", coup: coups[roundInShoe - 1] };
  }
  const roll = generateTaiXiuRound(def.id, shoeIndex, roundInShoe);
  return { ready: true, game: "taixiu", roll };
}
function listLiveTablesSummary(nowMs = Date.now()) {
  return LIVE_TABLES.map((def) => {
    const clock = getTableClock(def, nowMs);
    if (def.game === "baccarat") {
      const st2 = getLiveBaccaratState(def.id, nowMs);
      return {
        def,
        clock,
        playersOnline: st2.playersOnline,
        recentBaccarat: st2.history.slice(-18),
        recentTaiXiu: []
      };
    }
    const st = getLiveTaiXiuState(def.id, nowMs);
    return {
      def,
      clock,
      playersOnline: st.playersOnline,
      recentBaccarat: [],
      recentTaiXiu: st.history.slice(-18)
    };
  });
}

// server/tienLenRooms.ts
init_ai();
import { randomBytes as randomBytes2 } from "node:crypto";

// src/engine/index.ts
init_cards();
init_combos();
init_compare();
init_game();
init_instantWin();
init_rng();
init_rules_config();
init_scoring();
init_view();

// server/tienLenRooms.ts
var ONLINE_TURN_MS = 25e3;
var DISCONNECT_GRACE_MS = 3e4;
var PRESET_CODES = /* @__PURE__ */ new Set(["TL1000", "TL5000", "TL20K", "TL100K"]);
var BOT_NAMES = ["C\xF4 T\u01B0", "Ch\xFA S\xE1u", "Anh Ba", "Ch\u1ECB Hai", "\xD4ng B\u1EA3y", "B\xE9 N\u0103m"];
function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes2(6);
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[bytes[i] % chars.length];
  return out;
}
var TienLenRoomManager = class {
  rooms = /* @__PURE__ */ new Map();
  chatSeq = 1;
  onSettle;
  onPersist;
  constructor(opts) {
    this.onSettle = opts?.onSettle;
    this.onPersist = opts?.onPersist;
    if (Array.isArray(opts?.initialSnapshot) && opts.initialSnapshot.length > 0) {
      this.importRooms(opts.initialSnapshot);
    }
    this.ensurePresets();
  }
  ensurePresets() {
    const presets = [
      { code: "TL1000", title: "B\xE0n T\u1EADp S\u1EF1", bet: 1e3, max: 4 },
      { code: "TL5000", title: "B\xE0n Ph\u1ED5 Th\xF4ng", bet: 5e3, max: 4 },
      { code: "TL20K", title: "B\xE0n \u0110\u1EA1i Gia", bet: 2e4, max: 4 },
      { code: "TL100K", title: "B\xE0n VIP Ho\xE0ng Kim", bet: 1e5, max: 4 }
    ];
    for (const p of presets) {
      if (!this.rooms.has(p.code)) {
        this.rooms.set(p.code, {
          code: p.code,
          title: p.title,
          bet: p.bet,
          maxPlayers: p.max,
          hostId: "system",
          isPublic: true,
          botLevel: "medium",
          createdAt: Date.now(),
          updatedAt: Date.now(),
          version: 1,
          roundNumber: 0,
          settledRounds: [],
          processedMoveKeys: [],
          turnDeadline: null,
          seats: [],
          game: null,
          chat: [
            {
              id: this.chatSeq++,
              time: Date.now(),
              sender: "H\u1EC7 th\u1ED1ng",
              text: `Ch\xE0o m\u1EEBng t\u1EDBi ${p.title}. M\u1EDDi b\u1EA1n b\xE8 v\xE0o m\xE3 ${p.code} ho\u1EB7c b\u1EA5m Th\xEAm m\xE1y \u0111\u1EC3 ch\u01A1i ngay!`
            }
          ]
        });
      }
    }
  }
  exportRooms() {
    return [...this.rooms.values()];
  }
  importRooms(raw) {
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const r = item;
      if (typeof r.code !== "string" || !Array.isArray(r.seats)) continue;
      this.rooms.set(r.code, {
        code: r.code,
        title: r.title ?? `Ph\xF2ng ${r.code}`,
        bet: typeof r.bet === "number" ? r.bet : 5e3,
        maxPlayers: r.maxPlayers ?? 4,
        hostId: r.hostId ?? "system",
        isPublic: r.isPublic ?? true,
        botLevel: r.botLevel ?? "medium",
        createdAt: r.createdAt ?? Date.now(),
        updatedAt: r.updatedAt ?? Date.now(),
        version: r.version ?? 1,
        roundNumber: r.roundNumber ?? 0,
        settledRounds: Array.isArray(r.settledRounds) ? r.settledRounds : [],
        processedMoveKeys: Array.isArray(r.processedMoveKeys) ? r.processedMoveKeys.slice(-60) : [],
        turnDeadline: r.turnDeadline ?? null,
        seats: r.seats,
        game: r.game ?? null,
        chat: Array.isArray(r.chat) ? r.chat.slice(-30) : []
      });
    }
  }
  persist() {
    this.onPersist?.();
  }
  finalizeIfEnded(room) {
    if (!room.game || room.game.phase !== "ended" || !room.game.result) return;
    room.turnDeadline = null;
    if (room.settledRounds.includes(room.roundNumber)) return;
    room.settledRounds = [...room.settledRounds.slice(-49), room.roundNumber];
    const r = room.game.result;
    const netBySeat = new Array(room.seats.length).fill(0);
    r.placeDelta.forEach((d, idx) => {
      if (idx < netBySeat.length) netBySeat[idx] += toCoins(d, room.bet);
    });
    for (const ev of r.events) {
      const amt = toCoins(ev.amount, room.bet);
      if (ev.from < netBySeat.length) netBySeat[ev.from] -= amt;
      if (ev.to < netBySeat.length) netBySeat[ev.to] += amt;
    }
    const deltas = room.seats.map((s, idx) => ({
      playerId: s.playerId,
      seatIndex: idx,
      deltaGold: Math.trunc(netBySeat[idx] ?? 0),
      won: r.ranking[0] === idx
    }));
    this.onSettle?.(room, { roundNumber: room.roundNumber, deltas });
  }
  stepBotsAndTimers(room, now2 = Date.now()) {
    let changed = false;
    if (!room.game || room.game.phase !== "playing") return false;
    for (const s of room.seats) {
      if (!s.isBot && !s.disconnected && now2 - s.lastSeenAt > DISCONNECT_GRACE_MS) {
        s.disconnected = true;
        changed = true;
      }
    }
    let guard = 0;
    while (room.game && room.game.phase === "playing" && guard++ < 80) {
      const turn = room.game.turn;
      const seat = room.seats[turn];
      if (!seat) break;
      const isAutoBot = seat.isBot && seat.botProfile;
      const isTimedOut = !seat.isBot && room.turnDeadline !== null && now2 >= room.turnDeadline;
      const isDisconnectedTurn = !seat.isBot && seat.disconnected;
      if (isAutoBot) {
        const view = toPlayerView(room.game, turn);
        const res = decide(view, seat.botProfile, { names: room.seats.map((s) => s.name), budgetMs: 120 });
        room.game = applyMove(room.game, turn, res.move);
        room.version += 1;
        changed = true;
      } else if (isTimedOut || isDisconnectedTurn) {
        const mv = timeoutMove(room.game);
        room.game = applyMove(room.game, turn, mv, { auto: true });
        room.version += 1;
        room.chat = [
          ...room.chat.slice(-29),
          { id: this.chatSeq++, time: now2, sender: "H\u1EC7 th\u1ED1ng", text: `${seat.name} h\u1EBFt gi\u1EDD \u2014 t\u1EF1 \u0111\u1ED9ng ${mv.type === "pass" ? "b\u1ECF l\u01B0\u1EE3t" : "\u0111\xE1nh l\xE1 nh\u1ECF nh\u1EA5t"}.` }
        ];
        changed = true;
      } else {
        break;
      }
    }
    if (room.game.phase === "ended") {
      this.finalizeIfEnded(room);
      changed = true;
    } else if (changed || room.turnDeadline === null) {
      room.turnDeadline = now2 + ONLINE_TURN_MS;
    }
    if (changed) room.updatedAt = now2;
    return changed;
  }
  listPublic() {
    const out = [];
    for (const r of this.rooms.values()) {
      if (!r.isPublic) continue;
      out.push({
        code: r.code,
        title: r.title,
        bet: r.bet,
        maxPlayers: r.maxPlayers,
        seatsCount: r.seats.length,
        humanCount: r.seats.filter((s) => !s.isBot).length,
        status: !r.game ? "waiting" : r.game.phase === "ended" ? "ended" : "playing",
        roundNumber: r.roundNumber,
        isPublic: r.isPublic
      });
    }
    return out;
  }
  createRoom(opts) {
    let code = makeCode();
    let tries = 0;
    while (this.rooms.has(code) && tries++ < 30) code = makeCode();
    const now2 = Date.now();
    const room = {
      code,
      title: opts.title?.trim() || `Ph\xF2ng c\u1EE7a ${opts.hostName}`,
      bet: opts.bet,
      maxPlayers: opts.maxPlayers,
      hostId: opts.hostId,
      isPublic: opts.isPublic ?? true,
      botLevel: opts.botLevel ?? "medium",
      createdAt: now2,
      updatedAt: now2,
      version: 1,
      roundNumber: 0,
      settledRounds: [],
      processedMoveKeys: [],
      turnDeadline: null,
      seats: [
        {
          seatIndex: 0,
          playerId: opts.hostId,
          name: opts.hostName,
          avatarVariant: opts.avatarVariant,
          avatarImage: opts.avatarImage,
          vipLevel: opts.vipLevel,
          isBot: false,
          botProfile: null,
          ready: true,
          lastSeenAt: now2,
          disconnected: false
        }
      ],
      game: null,
      chat: [{ id: this.chatSeq++, time: now2, sender: "H\u1EC7 th\u1ED1ng", text: `${opts.hostName} \u0111\xE3 t\u1EA1o ph\xF2ng ${code}. Chia s\u1EBB m\xE3 n\xE0y \u0111\u1EC3 b\u1EA1n b\xE8 c\xF9ng v\xE0o!` }]
    };
    this.rooms.set(code, room);
    this.persist();
    return room;
  }
  joinRoom(codeInput, player) {
    const code = codeInput.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) throw new Error(`Kh\xF4ng t\xECm th\u1EA5y ph\xF2ng c\xF3 m\xE3 ${code}.`);
    const now2 = Date.now();
    const existing = room.seats.find((s) => s.playerId === player.id);
    if (existing) {
      existing.name = player.name;
      existing.avatarVariant = player.avatarVariant;
      existing.avatarImage = player.avatarImage;
      existing.vipLevel = player.vipLevel;
      existing.lastSeenAt = now2;
      existing.disconnected = false;
      room.updatedAt = now2;
      this.persist();
      return room;
    }
    if (room.game && room.game.phase === "playing") {
      throw new Error("Ph\xF2ng \u0111ang trong v\xE1n \u0111\u1EA5u, vui l\xF2ng \u0111\u1EE3i v\xE1n k\u1EBFt th\xFAc.");
    }
    const botIdx = room.seats.findIndex((s) => s.isBot);
    if (room.seats.length >= room.maxPlayers && botIdx === -1) {
      throw new Error("Ph\xF2ng \u0111\xE3 \u0111\u1EE7 ng\u01B0\u1EDDi.");
    }
    const newSeat = {
      seatIndex: botIdx !== -1 && room.seats.length >= room.maxPlayers ? botIdx : room.seats.length,
      playerId: player.id,
      name: player.name,
      avatarVariant: player.avatarVariant,
      avatarImage: player.avatarImage,
      vipLevel: player.vipLevel,
      isBot: false,
      botProfile: null,
      ready: true,
      lastSeenAt: now2,
      disconnected: false
    };
    if (botIdx !== -1 && room.seats.length >= room.maxPlayers) room.seats[botIdx] = newSeat;
    else room.seats.push(newSeat);
    if (room.hostId === "system" || !room.seats.some((s) => s.playerId === room.hostId && !s.isBot)) {
      room.hostId = player.id;
    }
    room.version += 1;
    room.updatedAt = now2;
    room.chat = [...room.chat.slice(-29), { id: this.chatSeq++, time: now2, sender: "H\u1EC7 th\u1ED1ng", text: `${player.name} \u0111\xE3 v\xE0o ph\xF2ng.` }];
    this.persist();
    return room;
  }
  setReady(codeInput, playerId, ready) {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room) throw new Error("Kh\xF4ng t\xECm th\u1EA5y ph\xF2ng.");
    const seat = room.seats.find((s) => s.playerId === playerId);
    if (!seat) throw new Error("B\u1EA1n kh\xF4ng \u1EDF trong ph\xF2ng n\xE0y.");
    seat.ready = ready;
    seat.lastSeenAt = Date.now();
    seat.disconnected = false;
    room.version += 1;
    room.updatedAt = Date.now();
    this.persist();
    return room;
  }
  fillWithBots(codeInput) {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room) throw new Error("Kh\xF4ng t\xECm th\u1EA5y ph\xF2ng.");
    if (room.game && room.game.phase === "playing") return room;
    const now2 = Date.now();
    while (room.seats.length < room.maxPlayers) {
      const idx = room.seats.length;
      const used = new Set(room.seats.map((s) => s.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) ?? `M\xE1y ${idx + 1}`;
      room.seats.push({
        seatIndex: idx,
        playerId: `bot_${idx}_${room.code}`,
        name,
        avatarVariant: (idx + 2) % 8,
        avatarImage: null,
        vipLevel: 2 + idx % 4,
        isBot: true,
        botProfile: { level: room.botLevel, personality: "balanced" },
        ready: true,
        lastSeenAt: now2,
        disconnected: false
      });
    }
    room.version += 1;
    room.updatedAt = now2;
    this.persist();
    return room;
  }
  startGame(codeInput, requesterId) {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room) throw new Error("Kh\xF4ng t\xECm th\u1EA5y ph\xF2ng.");
    if (room.seats.length < 2) {
      this.fillWithBots(room.code);
    }
    if (room.hostId !== "system" && room.hostId !== requesterId && room.seats.some((s) => s.playerId === room.hostId && !s.isBot)) {
      throw new Error("Ch\u1EC9 ch\u1EE7 ph\xF2ng m\u1EDBi c\xF3 th\u1EC3 b\u1EAFt \u0111\u1EA7u v\xE1n.");
    }
    if (room.seats.some((s) => !s.isBot && !s.ready)) {
      throw new Error("V\u1EABn c\xF2n ng\u01B0\u1EDDi ch\u01A1i ch\u01B0a b\u1EA5m S\u1EB5n s\xE0ng.");
    }
    const now2 = Date.now();
    const n = Math.min(4, Math.max(2, room.seats.length));
    room.seats = room.seats.slice(0, n).map((s, i) => ({ ...s, seatIndex: i, lastSeenAt: now2, disconnected: false }));
    const rules = { ...DEFAULT_RULES, numPlayers: n };
    room.roundNumber += 1;
    room.version += 1;
    room.processedMoveKeys = [];
    room.game = newGame({ seed: randomSeed(), rules, isFirstGame: room.roundNumber === 1 });
    room.turnDeadline = now2 + ONLINE_TURN_MS;
    room.updatedAt = now2;
    this.stepBotsAndTimers(room, now2);
    this.persist();
    return room;
  }
  playMove(codeInput, playerId, move, opts) {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room || !room.game || room.game.phase !== "playing") throw new Error("V\xE1n \u0111\u1EA5u ch\u01B0a b\u1EAFt \u0111\u1EA7u ho\u1EB7c \u0111\xE3 k\u1EBFt th\xFAc.");
    if (opts?.moveKey && room.processedMoveKeys.includes(opts.moveKey)) {
      return room;
    }
    if (typeof opts?.expectedVersion === "number" && opts.expectedVersion !== room.version) {
      const err2 = new Error("Tr\u1EA1ng th\xE1i b\xE0n \u0111\xE3 thay \u0111\u1ED5i, vui l\xF2ng \u0111\u1ED3ng b\u1ED9 l\u1EA1i l\u01B0\u1EE3t m\u1EDBi nh\u1EA5t.");
      err2.statusCode = 409;
      throw err2;
    }
    const seatIdx = room.seats.findIndex((s) => s.playerId === playerId);
    if (seatIdx === -1) throw new Error("B\u1EA1n kh\xF4ng \u1EDF trong ph\xF2ng n\xE0y.");
    const now2 = Date.now();
    room.seats[seatIdx].lastSeenAt = now2;
    room.seats[seatIdx].disconnected = false;
    if (room.game.turn !== seatIdx) throw new Error("Ch\u01B0a t\u1EDBi l\u01B0\u1EE3t c\u1EE7a b\u1EA1n.");
    const err = validateMove(room.game, seatIdx, move);
    if (err) throw new Error(err);
    room.game = applyMove(room.game, seatIdx, move);
    room.version += 1;
    room.turnDeadline = room.game.phase === "playing" ? now2 + ONLINE_TURN_MS : null;
    if (opts?.moveKey) room.processedMoveKeys = [...room.processedMoveKeys.slice(-59), opts.moveKey];
    room.updatedAt = now2;
    this.stepBotsAndTimers(room, now2);
    this.finalizeIfEnded(room);
    this.persist();
    return room;
  }
  sendChat(codeInput, sender, text) {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room) throw new Error("Kh\xF4ng t\xECm th\u1EA5y ph\xF2ng.");
    const clean = text.trim().slice(0, 120);
    if (clean) {
      room.chat = [...room.chat.slice(-29), { id: this.chatSeq++, time: Date.now(), sender, text: clean }];
      room.updatedAt = Date.now();
      this.persist();
    }
    return room;
  }
  leaveRoom(codeInput, playerId) {
    const code = codeInput.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return;
    const idx = room.seats.findIndex((s) => s.playerId === playerId);
    if (idx === -1) return;
    const now2 = Date.now();
    if (room.game && room.game.phase === "playing") {
      const oldName = room.seats[idx].name;
      room.seats[idx] = {
        ...room.seats[idx],
        playerId: `bot_sub_${idx}_${now2}`,
        name: `${oldName} (M\xE1y)`,
        isBot: true,
        botProfile: { level: room.botLevel, personality: "balanced" },
        disconnected: false
      };
      room.chat = [...room.chat.slice(-29), { id: this.chatSeq++, time: now2, sender: "H\u1EC7 th\u1ED1ng", text: `${oldName} r\u1EDDi b\xE0n \u2014 m\xE1y t\u1EA1m ch\u01A1i n\u1ED1t v\xE1n.` }];
      room.version += 1;
      this.stepBotsAndTimers(room, now2);
    } else {
      room.seats.splice(idx, 1);
      room.seats = room.seats.map((s, i) => ({ ...s, seatIndex: i }));
      room.version += 1;
    }
    const nextHuman = room.seats.find((s) => !s.isBot);
    if (nextHuman) {
      room.hostId = nextHuman.playerId;
    } else if (!PRESET_CODES.has(room.code)) {
      this.rooms.delete(code);
    } else {
      room.hostId = "system";
      room.seats = [];
      room.game = null;
      room.turnDeadline = null;
    }
    this.persist();
  }
  getClientView(codeInput, playerId, now2 = Date.now()) {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room) return null;
    const mySeatIndex = room.seats.findIndex((s) => s.playerId === playerId);
    if (mySeatIndex >= 0 && !room.seats[mySeatIndex].isBot) {
      room.seats[mySeatIndex].lastSeenAt = now2;
      room.seats[mySeatIndex].disconnected = false;
    }
    if (this.stepBotsAndTimers(room, now2)) {
      this.persist();
    }
    const status = !room.game ? "waiting" : room.game.phase === "ended" ? "ended" : "playing";
    const view = room.game && mySeatIndex >= 0 ? toPlayerView(room.game, mySeatIndex) : null;
    return {
      code: room.code,
      title: room.title,
      bet: room.bet,
      maxPlayers: room.maxPlayers,
      hostId: room.hostId,
      mySeatIndex,
      version: room.version,
      roundNumber: room.roundNumber,
      turnDeadline: room.turnDeadline,
      serverNow: now2,
      seats: room.seats.map(({ botProfile: _bp, ...rest }) => rest),
      status,
      view,
      result: room.game?.result ?? null,
      revealedHands: room.game?.phase === "ended" ? room.game.hands : null,
      chat: room.chat
    };
  }
};

// server/app.ts
var PUZZLES = puzzles_default;
var MAX_BODY_BYTES = 15e5;
function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Idempotency-Key"
  });
  res.end(body);
}
async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) throw new Error("D\u1EEF li\u1EC7u g\u1EEDi l\xEAn qu\xE1 l\u1EDBn.");
    chunks.push(buf);
  }
  if (!chunks.length) return {};
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}
function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length) return fwd.split(",")[0].trim();
  return req.socket?.remoteAddress ?? "local";
}
function getIdempotencyKey(req, body) {
  const hdr = req.headers["idempotency-key"];
  const raw = (typeof hdr === "string" ? hdr : body?.requestId)?.trim();
  return raw && raw.length <= 120 ? raw : void 0;
}
function settleReadyLiveTicketsForUser(db, userId, now2 = Date.now()) {
  const user = db.users[userId];
  if (!user) return [];
  const settledNow = [];
  for (const ticket of Object.values(db.liveTickets)) {
    if (ticket.userId !== userId || ticket.settled) continue;
    const outcome = getLiveRoundResult(ticket.tableId, ticket.roundId, now2);
    if (!outcome || !outcome.ready) continue;
    let returnAmount = 0;
    let net = -ticket.totalStake;
    if (outcome.game === "baccarat" && outcome.coup) {
      const s = settleBets(ticket.bets, outcome.coup, outcome.tableType ?? "commission");
      returnAmount = Math.trunc(s.totalReturned);
      net = Math.trunc(s.net);
      user.chanceStats.baccaratGames += 1;
      user.chanceStats.baccaratNet += net;
      normalizeDailyCounters(user, now2);
      user.dailyProgress.baccarat += 1;
    } else if (outcome.game === "taixiu" && outcome.roll) {
      const s = settleTaiXiu(ticket.bets, outcome.roll);
      returnAmount = Math.trunc(s.totalReturn);
      net = Math.trunc(s.net);
      user.chanceStats.taixiuGames += 1;
      user.chanceStats.taixiuNet += net;
      normalizeDailyCounters(user, now2);
      user.dailyProgress.taixiu += 1;
    }
    ticket.settled = true;
    ticket.returnAmount = returnAmount;
    ticket.net = net;
    ticket.settledAt = now2;
    if (returnAmount > 0) {
      recordLedgerTx(
        user,
        {
          kind: "live_payout",
          amount: returnAmount,
          refId: ticket.roundId,
          note: `Tr\u1EA3 th\u01B0\u1EDFng ${ticket.game === "baccarat" ? "Baccarat Live" : "T\xE0i X\u1EC9u Live"} (${ticket.roundId})`,
          idempotencyKey: `live_settle:${ticket.ticketId}`
        },
        now2
      );
    }
    settledNow.push(ticket);
  }
  const allIds = Object.keys(db.liveTickets);
  if (allIds.length > 250) {
    allIds.filter((id) => db.liveTickets[id].settled).sort((a, b) => (db.liveTickets[a].settledAt ?? 0) - (db.liveTickets[b].settledAt ?? 0)).slice(0, Math.max(0, allIds.length - 200)).forEach((id) => delete db.liveTickets[id]);
  }
  return settledNow;
}
function createApiHandler(dbPath) {
  const store = new JsonStore(dbPath);
  const startedAt = Date.now();
  const rateLimiter = new RateLimiter();
  const presence = new LivePresence();
  let shoeNum = 1;
  let serverShoe = newShoe(shoeNum, cryptoRandom());
  const roomManager = new TienLenRoomManager({
    initialSnapshot: store.get().roomsSnapshot,
    onSettle: (room, settlement) => {
      const db = store.get();
      const now2 = Date.now();
      for (const d of settlement.deltas) {
        const user = db.users[d.playerId];
        if (!user) continue;
        normalizeDailyCounters(user, now2);
        user.tienLen.onlineGames += 1;
        if (d.won) user.tienLen.onlineWins += 1;
        user.tienLen.onlineNetProfit += d.deltaGold;
        user.dailyProgress.tienlen += 1;
        if (d.deltaGold !== 0) {
          recordLedgerTx(
            user,
            {
              kind: "tienlen_online_settle",
              amount: d.deltaGold,
              refId: `${room.code}#${settlement.roundNumber}`,
              note: `K\u1EBFt to\xE1n Ti\u1EBFn L\xEAn Online ph\xF2ng ${room.code} (v\xE1n ${settlement.roundNumber})`,
              idempotencyKey: `tl_online:${room.code}:${settlement.roundNumber}:${user.id}`,
              allowNegative: true
            },
            now2
          );
        }
      }
    },
    onPersist: () => {
      store.update((d) => {
        d.roomsSnapshot = roomManager.exportRooms();
      });
    }
  });
  const authFromReq = (req) => {
    const hdr = req.headers.authorization;
    const token = hdr?.startsWith("Bearer ") ? hdr.slice(7).trim() : null;
    const parsed = verifySessionToken(token);
    if (!parsed) return null;
    const db = store.get();
    const sess = db.sessions[parsed.sid];
    if (!sess || sess.revoked || sess.expiresAt <= Date.now() || sess.userId !== parsed.uid) return null;
    const user = db.users[parsed.uid];
    if (!user) return null;
    return { user, sid: parsed.sid };
  };
  return async (req, res) => {
    const method = (req.method ?? "GET").toUpperCase();
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;
    if (method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, Idempotency-Key"
      });
      res.end();
      return;
    }
    try {
      if (method === "GET" && path === "/api/health") {
        const db = store.get();
        sendJson(res, 200, {
          ok: true,
          status: "ready",
          schemaVersion: db.version,
          uptimeSec: Math.round((Date.now() - startedAt) / 1e3),
          dbUpdatedAt: db.updatedAt,
          authMode: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS) ? "smtp" : "demo",
          timezone: "Asia/Ho_Chi_Minh",
          liveTiming: LIVE_TIMING,
          engines: ["tien-len", "tien-len-online", "baccarat", "baccarat-live", "taixiu-live", "coach-ai", "wallet-ledger", "learning"]
        });
        return;
      }
      if (method === "GET" && path === "/api/state") {
        const auth = authFromReq(req);
        if (auth) {
          const settled = await store.withLock((d) => settleReadyLiveTicketsForUser(d, auth.user.id));
          const u = store.get().users[auth.user.id];
          sendJson(res, 200, {
            ok: true,
            data: {
              version: 2,
              authenticated: true,
              user: toPublicProfile(u),
              wallet: u.wallet,
              ledger: u.ledger.slice(0, 60),
              settings: u.settings,
              tienLen: { stats: u.tienLen.stats, records: u.tienLen.records },
              learning: u.learning,
              settledTickets: settled
            }
          });
          return;
        }
        const db = store.get();
        sendJson(res, 200, {
          ok: true,
          data: {
            version: 2,
            authenticated: false,
            user: null,
            wallet: db.wallet,
            ledger: [],
            settings: db.settings,
            tienLen: db.tienLen,
            learning: db.learning
          }
        });
        return;
      }
      if (method === "POST" && path === "/api/auth/register") {
        const rl = rateLimiter.check(`reg:${clientIp(req)}`, 8, 5 * 60 * 1e3);
        if (!rl.allowed) {
          sendJson(res, 429, { ok: false, error: `Thao t\xE1c qu\xE1 nhanh. Th\u1EED l\u1EA1i sau ${rl.retryAfterSec} gi\xE2y.` });
          return;
        }
        const body = await readJsonBody(req);
        const email = (body.email ?? "").trim().toLowerCase();
        const displayName = (body.displayName ?? "").trim();
        const password = body.password ?? "";
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          sendJson(res, 400, { ok: false, error: "Email kh\xF4ng \u0111\xFAng \u0111\u1ECBnh d\u1EA1ng." });
          return;
        }
        if (displayName.length < 2 || displayName.length > 28) {
          sendJson(res, 400, { ok: false, error: "T\xEAn hi\u1EC3n th\u1ECB c\u1EA7n t\u1EEB 2 \u0111\u1EBFn 28 k\xFD t\u1EF1." });
          return;
        }
        if (password.length < 6) {
          sendJson(res, 400, { ok: false, error: "M\u1EADt kh\u1EA9u c\u1EA7n \xEDt nh\u1EA5t 6 k\xFD t\u1EF1." });
          return;
        }
        const out = await store.withLock((d) => {
          const exists = Object.values(d.users).some((x) => x.email === email);
          if (exists) return { conflict: true };
          const acc = createUserAccount(email, displayName, password);
          const { session, token } = createSessionRecord(acc.id);
          d.users[acc.id] = acc;
          d.sessions[session.sid] = session;
          return { conflict: false, acc, token, expiresAt: session.expiresAt };
        });
        if (out.conflict) {
          sendJson(res, 409, { ok: false, error: "Email n\xE0y \u0111\xE3 \u0111\u01B0\u1EE3c \u0111\u0103ng k\xFD." });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          data: {
            token: out.token,
            expiresAt: out.expiresAt,
            user: toPublicProfile(out.acc),
            authMode: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS) ? "smtp" : "demo",
            emailVerificationNote: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS) ? "Bi\u1EBFn SMTP \u0111\xE3 c\xF3 s\u1EB5n; t\xE0i kho\u1EA3n \u0111\u01B0\u1EE3c k\xEDch ho\u1EA1t \u0111\u1EC3 th\u1EED nghi\u1EC7m ngay." : "Ch\u1EBF \u0111\u1ED9 Demo c\u1EE5c b\u1ED9 (ch\u01B0a c\u1EA5u h\xECnh g\u1EEDi email x\xE1c th\u1EF1c th\u1EADt)."
          }
        });
        return;
      }
      if (method === "POST" && path === "/api/auth/login") {
        const body = await readJsonBody(req);
        const email = (body.email ?? "").trim().toLowerCase();
        const password = body.password ?? "";
        const rl = rateLimiter.check(`login:${clientIp(req)}:${email}`, 8, 5 * 60 * 1e3);
        if (!rl.allowed) {
          sendJson(res, 429, { ok: false, error: `Th\u1EED \u0111\u0103ng nh\u1EADp qu\xE1 nhi\u1EC1u l\u1EA7n. Vui l\xF2ng \u0111\u1EE3i ${rl.retryAfterSec} gi\xE2y.` });
          return;
        }
        const out = await store.withLock((d) => {
          const acc = Object.values(d.users).find((x) => x.email === email);
          if (!acc || !verifyPassword(password, acc.salt, acc.passwordHash)) return null;
          settleReadyLiveTicketsForUser(d, acc.id);
          const { session, token } = createSessionRecord(acc.id);
          d.sessions[session.sid] = session;
          return { acc, token, expiresAt: session.expiresAt };
        });
        if (!out) {
          sendJson(res, 401, { ok: false, error: "Email ho\u1EB7c m\u1EADt kh\u1EA9u kh\xF4ng \u0111\xFAng." });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          data: { token: out.token, expiresAt: out.expiresAt, user: toPublicProfile(out.acc) }
        });
        return;
      }
      if (method === "POST" && path === "/api/auth/logout") {
        const auth = authFromReq(req);
        if (auth) {
          await store.withLock((d) => {
            if (d.sessions[auth.sid]) d.sessions[auth.sid].revoked = true;
          });
        }
        sendJson(res, 200, { ok: true, data: { loggedOut: true } });
        return;
      }
      if (method === "POST" && path === "/api/auth/logout-all") {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: "Ch\u01B0a \u0111\u0103ng nh\u1EADp." });
          return;
        }
        await store.withLock((d) => {
          for (const s of Object.values(d.sessions)) {
            if (s.userId === auth.user.id) s.revoked = true;
          }
        });
        sendJson(res, 200, { ok: true, data: { loggedOutAll: true } });
        return;
      }
      if (method === "GET" && path === "/api/auth/me") {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 200, { ok: true, data: { user: null } });
          return;
        }
        sendJson(res, 200, { ok: true, data: { user: toPublicProfile(auth.user) } });
        return;
      }
      if (method === "PUT" && path === "/api/profile") {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 ch\u1EC9nh s\u1EEDa h\u1ED3 s\u01A1." });
          return;
        }
        const body = await readJsonBody(req);
        if (body.avatarImage !== void 0 && body.avatarImage !== null) {
          if (typeof body.avatarImage !== "string" || !/^data:image\/(png|jpeg|jpg|webp);base64,/.test(body.avatarImage)) {
            sendJson(res, 400, { ok: false, error: "Ch\u1EC9 ch\u1EA5p nh\u1EADn \u1EA3nh PNG, JPEG ho\u1EB7c WebP." });
            return;
          }
          if (body.avatarImage.length > 22e4) {
            sendJson(res, 400, { ok: false, error: "\u1EA2nh \u0111\u1EA1i di\u1EC7n qu\xE1 l\u1EDBn (t\u1ED1i \u0111a ~160KB sau n\xE9n)." });
            return;
          }
        }
        const updated = await store.withLock((d) => {
          const acc = d.users[auth.user.id];
          if (typeof body.displayName === "string" && body.displayName.trim().length >= 2) {
            acc.displayName = body.displayName.trim().slice(0, 28);
          }
          if (typeof body.avatarVariant === "number" && Number.isInteger(body.avatarVariant)) {
            acc.avatarVariant = Math.max(0, Math.min(11, body.avatarVariant));
          }
          if (body.avatarImage !== void 0) acc.avatarImage = body.avatarImage;
          return acc;
        });
        sendJson(res, 200, { ok: true, data: { user: toPublicProfile(updated) } });
        return;
      }
      if (method === "GET" && path === "/api/wallet/ledger") {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: "\u0110\u0103ng nh\u1EADp \u0111\u1EC3 xem s\u1ED5 giao d\u1ECBch t\xE0i kho\u1EA3n." });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          data: {
            balance: auth.user.wallet.balance,
            tableGold: Math.max(0, auth.user.wallet.session?.tableGold ?? 0),
            ledger: auth.user.ledger.slice(0, 100)
          }
        });
        return;
      }
      if (method === "PUT" && path === "/api/wallet") {
        const auth = authFromReq(req);
        if (auth) {
          sendJson(res, 403, { ok: false, error: "T\xE0i kho\u1EA3n \u0111\xE3 \u0111\u0103ng nh\u1EADp ch\u1EC9 thay \u0111\u1ED5i v\xED qua h\xE0nh \u0111\u1ED9ng \u0111\u01B0\u1EE3c server x\xE1c th\u1EF1c." });
          return;
        }
        const body = await readJsonBody(req);
        const sanitized = sanitizeWallet(body.wallet ?? body);
        const db = await store.withLock((d) => {
          d.wallet = sanitized;
          return d;
        });
        sendJson(res, 200, { ok: true, data: db.wallet });
        return;
      }
      if (method === "POST" && path === "/api/wallet/buy-in") {
        const body = await readJsonBody(req);
        const idemp = getIdempotencyKey(req, body);
        const auth = authFromReq(req);
        const wallet = await store.withLock((d) => {
          if (auth) {
            const acc = d.users[auth.user.id];
            const prev = getIdempotentResult(acc, idemp);
            if (prev) return prev;
            const before = acc.wallet.balance;
            acc.wallet = buyIn(acc.wallet, body.game, Math.trunc(body.amount), Math.trunc(body.minimum), body.options);
            const diff = acc.wallet.balance - before;
            acc.ledger = [
              {
                id: `tx_${randomBytes3(6).toString("hex")}`,
                userId: acc.id,
                kind: "buy_in",
                amount: diff,
                balanceAfter: acc.wallet.balance,
                refId: acc.wallet.session?.id ?? body.game,
                note: `Mang v\xE0ng v\xE0o b\xE0n ${body.game}`,
                createdAt: Date.now(),
                idempotencyKey: idemp
              },
              ...acc.ledger
            ].slice(0, 500);
            rememberIdempotentResult(acc, idemp, acc.wallet);
            return acc.wallet;
          }
          d.wallet = buyIn(d.wallet, body.game, Math.trunc(body.amount), Math.trunc(body.minimum), body.options);
          return d.wallet;
        });
        sendJson(res, 200, { ok: true, data: wallet });
        return;
      }
      if (method === "POST" && path === "/api/wallet/add-gold") {
        const body = await readJsonBody(req);
        const idemp = getIdempotencyKey(req, body);
        const auth = authFromReq(req);
        const wallet = await store.withLock((d) => {
          if (auth) {
            const acc = d.users[auth.user.id];
            const prev = getIdempotentResult(acc, idemp);
            if (prev) return prev;
            const before = acc.wallet.balance;
            acc.wallet = addToTable(acc.wallet, Math.trunc(body.amount));
            acc.ledger = [
              {
                id: `tx_${randomBytes3(6).toString("hex")}`,
                userId: acc.id,
                kind: "add_gold",
                amount: acc.wallet.balance - before,
                balanceAfter: acc.wallet.balance,
                refId: acc.wallet.session?.id ?? "table",
                note: "Th\xEAm v\xE0ng t\u1EEB v\xED v\xE0o b\xE0n",
                createdAt: Date.now(),
                idempotencyKey: idemp
              },
              ...acc.ledger
            ].slice(0, 500);
            rememberIdempotentResult(acc, idemp, acc.wallet);
            return acc.wallet;
          }
          d.wallet = addToTable(d.wallet, Math.trunc(body.amount));
          return d.wallet;
        });
        sendJson(res, 200, { ok: true, data: wallet });
        return;
      }
      if (method === "POST" && path === "/api/wallet/set-table-gold") {
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const wallet = await store.withLock((d) => {
          if (auth) {
            const acc = d.users[auth.user.id];
            acc.wallet = setTableGold(acc.wallet, Math.trunc(body.gold), body.games);
            return acc.wallet;
          }
          d.wallet = setTableGold(d.wallet, Math.trunc(body.gold), body.games);
          return d.wallet;
        });
        sendJson(res, 200, { ok: true, data: wallet });
        return;
      }
      if (method === "POST" && path === "/api/wallet/leave") {
        const body = await readJsonBody(req);
        const idemp = getIdempotencyKey(req, body);
        const auth = authFromReq(req);
        const out = await store.withLock((d) => {
          if (auth) {
            const acc = d.users[auth.user.id];
            const prev = getIdempotentResult(acc, idemp);
            if (prev) return prev;
            const before = acc.wallet.balance;
            const left2 = leaveTable(acc.wallet, Date.now(), body.note);
            acc.wallet = left2.wallet;
            const returned = acc.wallet.balance - before;
            if (returned !== 0 || left2.record) {
              acc.ledger = [
                {
                  id: `tx_${randomBytes3(6).toString("hex")}`,
                  userId: acc.id,
                  kind: "cash_out",
                  amount: returned,
                  balanceAfter: acc.wallet.balance,
                  refId: left2.record?.id ?? "leave",
                  note: `R\u1EDDi b\xE0n ${left2.record?.game ?? ""}`,
                  createdAt: Date.now(),
                  idempotencyKey: idemp
                },
                ...acc.ledger
              ].slice(0, 500);
            }
            rememberIdempotentResult(acc, idemp, left2);
            return left2;
          }
          const left = leaveTable(d.wallet, Date.now(), body.note);
          d.wallet = left.wallet;
          return left;
        });
        sendJson(res, 200, { ok: true, data: out });
        return;
      }
      if (method === "POST" && path === "/api/wallet/claim-free") {
        const auth = authFromReq(req);
        if (auth) {
          const idemp = getIdempotencyKey(req);
          const out = await store.withLock((d) => {
            const acc = d.users[auth.user.id];
            const resGrant = grantDailyPoints(acc, 1e6, {
              kind: "reward_refill",
              refId: `refill_${todayKey()}`,
              note: "Nh\u1EADn v\xE0ng \u1EA3o h\u1ED7 tr\u1EE3 mi\u1EC5n ph\xED",
              idempotencyKey: idemp
            });
            return { wallet: acc.wallet, granted: resGrant.granted, remaining: resGrant.remaining };
          });
          if (out.granted <= 0) {
            sendJson(res, 400, { ok: false, error: `\u0110\xE3 ch\u1EA1m h\u1EA1n m\u1EE9c nh\u1EADn ${DAILY_GRANT_CAP.toLocaleString("vi-VN")} \u0111i\u1EC3m \u1EA3o h\xF4m nay.` });
            return;
          }
          sendJson(res, 200, { ok: true, data: out.wallet });
          return;
        }
        const wallet = await store.withLock((d) => {
          d.wallet = claimFree(d.wallet);
          return d.wallet;
        });
        sendJson(res, 200, { ok: true, data: wallet });
        return;
      }
      if (method === "PUT" && path === "/api/settings") {
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const settings = await store.withLock((d) => {
          if (auth) {
            d.users[auth.user.id].settings = { ...d.users[auth.user.id].settings ?? {}, ...body };
            return d.users[auth.user.id].settings;
          }
          d.settings = { ...d.settings ?? {}, ...body };
          return d.settings;
        });
        sendJson(res, 200, { ok: true, data: settings });
        return;
      }
      if (method === "GET" && path === "/api/tienlen/records") {
        const auth = authFromReq(req);
        const data = auth ? { stats: auth.user.tienLen.stats, records: auth.user.tienLen.records } : store.get().tienLen;
        sendJson(res, 200, { ok: true, data });
        return;
      }
      if (method === "PUT" && path === "/api/tienlen/state") {
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const data = await store.withLock((d) => {
          if (auth) {
            const acc = d.users[auth.user.id];
            const prevGames = acc.tienLen.stats?.games ?? 0;
            if (body.stats !== void 0) acc.tienLen.stats = body.stats;
            if (Array.isArray(body.records)) acc.tienLen.records = body.records.slice(0, 20);
            const nextGames = acc.tienLen.stats?.games ?? 0;
            if (nextGames > prevGames) {
              normalizeDailyCounters(acc);
              acc.dailyProgress.tienlen += Math.min(5, nextGames - prevGames);
            }
            return { stats: acc.tienLen.stats, records: acc.tienLen.records };
          }
          if (body.stats !== void 0) d.tienLen.stats = body.stats;
          if (Array.isArray(body.records)) d.tienLen.records = body.records.slice(0, 20);
          return d.tienLen;
        });
        sendJson(res, 200, { ok: true, data });
        return;
      }
      if (method === "GET" && path === "/api/learning") {
        const auth = authFromReq(req);
        sendJson(res, 200, { ok: true, data: auth ? auth.user.learning : store.get().learning });
        return;
      }
      if (method === "POST" && path === "/api/learning/lesson") {
        const body = await readJsonBody(req);
        if (typeof body.id !== "number" || !Number.isInteger(body.id) || body.id < 1 || body.id > 10) {
          sendJson(res, 400, { ok: false, error: "M\xE3 b\xE0i h\u1ECDc kh\xF4ng h\u1EE3p l\u1EC7 (1\u201310)." });
          return;
        }
        const auth = authFromReq(req);
        const learning = await store.withLock((d) => {
          const target = auth ? d.users[auth.user.id].learning : d.learning;
          if (!target.lessonsDone.includes(body.id)) {
            target.lessonsDone = [...target.lessonsDone, body.id].sort((a, b) => a - b);
            if (auth) {
              normalizeDailyCounters(d.users[auth.user.id]);
              d.users[auth.user.id].dailyProgress.study += 1;
            }
          }
          return target;
        });
        sendJson(res, 200, { ok: true, data: learning });
        return;
      }
      if (method === "POST" && path === "/api/learning/puzzle") {
        const body = await readJsonBody(req);
        if (!body.id || !PUZZLES.some((p) => p.id === body.id)) {
          sendJson(res, 400, { ok: false, error: "M\xE3 th\u1EBF b\xE0i kh\xF4ng t\u1ED3n t\u1EA1i." });
          return;
        }
        const auth = authFromReq(req);
        const learning = await store.withLock((d) => {
          const target = auth ? d.users[auth.user.id].learning : d.learning;
          if (!target.puzzlesSolved.includes(body.id)) {
            target.puzzlesSolved = [...target.puzzlesSolved, body.id];
            if (auth) {
              normalizeDailyCounters(d.users[auth.user.id]);
              d.users[auth.user.id].dailyProgress.study += 1;
            }
          }
          return target;
        });
        sendJson(res, 200, { ok: true, data: learning });
        return;
      }
      if (method === "POST" && path === "/api/learning/baccarat-study") {
        const auth = authFromReq(req);
        const learning = await store.withLock((d) => {
          const target = auth ? d.users[auth.user.id].learning : d.learning;
          target.baccaratCoupsStudied += 1;
          return target;
        });
        sendJson(res, 200, { ok: true, data: learning });
        return;
      }
      if (method === "GET" && path === "/api/rewards") {
        const auth = authFromReq(req);
        const today = todayKey();
        if (!auth) {
          sendJson(res, 200, {
            ok: true,
            data: {
              authenticated: false,
              date: today,
              timezone: "Asia/Ho_Chi_Minh",
              dailyGrantCap: DAILY_GRANT_CAP,
              dailyGrantUsed: 0,
              dailyGrantRemaining: DAILY_GRANT_CAP,
              checkinStreak: 0,
              checkedInToday: false,
              luckyBoxClaimed: false,
              checkinRewards: CHECKIN_REWARDS,
              missions: DAILY_MISSIONS.map((m) => ({ ...m, progress: 0, claimed: false }))
            }
          });
          return;
        }
        const u = auth.user;
        normalizeDailyCounters(u);
        sendJson(res, 200, {
          ok: true,
          data: {
            authenticated: true,
            date: today,
            timezone: "Asia/Ho_Chi_Minh",
            dailyGrantCap: DAILY_GRANT_CAP,
            dailyGrantUsed: u.dailyGrantUsed,
            dailyGrantRemaining: Math.max(0, DAILY_GRANT_CAP - u.dailyGrantUsed),
            checkinStreak: u.checkinStreak,
            checkedInToday: u.lastCheckinDate === today,
            luckyBoxClaimed: u.luckyBoxDate === today,
            checkinRewards: CHECKIN_REWARDS,
            missions: DAILY_MISSIONS.map((m) => ({
              ...m,
              progress: u.dailyProgress[m.metric],
              claimed: u.claimedMissions.includes(m.id)
            }))
          }
        });
        return;
      }
      if (method === "POST" && path === "/api/rewards/claim") {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: "H\xE3y \u0111\u0103ng nh\u1EADp \u0111\u1EC3 nh\u1EADn \u01B0u \u0111\xE3i h\u1EB1ng ng\xE0y." });
          return;
        }
        const body = await readJsonBody(req);
        const idemp = getIdempotencyKey(req, body);
        const today = todayKey();
        const resClaim = await store.withLock((d) => {
          const acc = d.users[auth.user.id];
          normalizeDailyCounters(acc);
          const prev = getIdempotentResult(
            acc,
            idemp
          );
          if (prev) return { ok: true, data: { ...prev, duplicate: true } };
          const rem = Math.max(0, DAILY_GRANT_CAP - acc.dailyGrantUsed);
          if (rem <= 0) {
            return {
              ok: false,
              error: `B\u1EA1n \u0111\xE3 nh\u1EADn \u0111\u1EE7 h\u1EA1n m\u1EE9c t\u1ED1i \u0111a ${DAILY_GRANT_CAP.toLocaleString("vi-VN")} \u0111i\u1EC3m \u1EA3o h\xF4m nay (${today}).`
            };
          }
          let granted = 0;
          let remaining = rem;
          let message = "";
          if (body.kind === "checkin") {
            if (acc.lastCheckinDate === today) return { ok: false, error: "H\xF4m nay b\u1EA1n \u0111\xE3 \u0111i\u1EC3m danh r\u1ED3i." };
            const dayIdx = acc.checkinStreak % CHECKIN_REWARDS.length;
            const g = grantDailyPoints(acc, CHECKIN_REWARDS[dayIdx], {
              kind: "reward_checkin",
              refId: `checkin_${today}`,
              note: `\u0110i\u1EC3m danh ng\xE0y ${dayIdx + 1} (${today})`,
              idempotencyKey: idemp ?? `checkin_${today}`
            });
            acc.lastCheckinDate = today;
            acc.checkinStreak = dayIdx + 1;
            granted = g.granted;
            remaining = g.remaining;
            message = `\u0110i\u1EC3m danh ng\xE0y ${acc.checkinStreak}: +${granted.toLocaleString("vi-VN")} \u0111i\u1EC3m \u1EA3o!`;
          } else if (body.kind === "luckyBox") {
            if (acc.luckyBoxDate === today) return { ok: false, error: "H\xF4m nay b\u1EA1n \u0111\xE3 m\u1EDF H\u1ED9p qu\xE0 may m\u1EAFn r\u1ED3i." };
            const pool = [2e5, 35e4, 5e5, 75e4, 1e6];
            const pick = pool[Math.floor(Math.random() * pool.length)];
            const g = grantDailyPoints(acc, pick, {
              kind: "reward_luckybox",
              refId: `lucky_${today}`,
              note: `H\u1ED9p qu\xE0 may m\u1EAFn (${today})`,
              idempotencyKey: idemp ?? `lucky_${today}`
            });
            acc.luckyBoxDate = today;
            granted = g.granted;
            remaining = g.remaining;
            message = `M\u1EDF H\u1ED9p qu\xE0 may m\u1EAFn: +${granted.toLocaleString("vi-VN")} \u0111i\u1EC3m \u1EA3o!`;
          } else if (body.kind === "mission") {
            const m = DAILY_MISSIONS.find((x) => x.id === body.missionId);
            if (!m) return { ok: false, error: "Kh\xF4ng t\xECm th\u1EA5y nhi\u1EC7m v\u1EE5." };
            if (acc.claimedMissions.includes(m.id)) return { ok: false, error: "Nhi\u1EC7m v\u1EE5 n\xE0y \u0111\xE3 nh\u1EADn th\u01B0\u1EDFng h\xF4m nay." };
            if (acc.dailyProgress[m.metric] < m.target) {
              return { ok: false, error: `C\u1EA7n ho\xE0n th\xE0nh ${m.target} l\u01B0\u1EE3t (hi\u1EC7n c\xF3 ${acc.dailyProgress[m.metric]}).` };
            }
            const g = grantDailyPoints(acc, m.reward, {
              kind: "reward_mission",
              refId: `mission_${m.id}_${today}`,
              note: `Th\u01B0\u1EDFng nhi\u1EC7m v\u1EE5: ${m.title}`,
              idempotencyKey: idemp ?? `mission_${m.id}_${today}`
            });
            acc.claimedMissions = [...acc.claimedMissions, m.id];
            granted = g.granted;
            remaining = g.remaining;
            message = `Ho\xE0n th\xE0nh \u201C${m.title}\u201D: +${granted.toLocaleString("vi-VN")} \u0111i\u1EC3m \u1EA3o!`;
          } else if (body.kind === "refill") {
            const g = grantDailyPoints(acc, 1e6, {
              kind: "reward_refill",
              refId: `refill_${today}_${acc.dailyGrantUsed}`,
              note: `H\u1ED7 tr\u1EE3 \u0111i\u1EC3m \u1EA3o mi\u1EC5n ph\xED (${today})`,
              idempotencyKey: idemp
            });
            granted = g.granted;
            remaining = g.remaining;
            message = `Nh\u1EADn h\u1ED7 tr\u1EE3: +${granted.toLocaleString("vi-VN")} \u0111i\u1EC3m \u1EA3o!`;
          } else {
            return { ok: false, error: "Lo\u1EA1i \u01B0u \u0111\xE3i kh\xF4ng h\u1EE3p l\u1EC7." };
          }
          const payload = { granted, remaining, message, user: toPublicProfile(acc), duplicate: false };
          rememberIdempotentResult(acc, idemp, payload);
          return { ok: true, data: payload };
        });
        if (!resClaim.ok) {
          sendJson(res, 400, { ok: false, error: resClaim.error });
          return;
        }
        sendJson(res, 200, { ok: true, data: resClaim.data });
        return;
      }
      if (method === "GET" && path === "/api/leaderboard") {
        const mode = url.searchParams.get("mode") === "skill" ? "skill" : "vip";
        sendJson(res, 200, {
          ok: true,
          data: buildLeaderboard(store.get().users, mode),
          meta: { mode, formula: VIP_FORMULA_TEXT, minGamesForSkill: 5 }
        });
        return;
      }
      if (method === "POST" && path === "/api/baccarat/deal") {
        const body = await readJsonBody(req);
        const tableType = body.tableType === "noCommission" ? "noCommission" : "commission";
        const bets = body.bets ?? {};
        const tableGold = typeof body.tableGold === "number" ? body.tableGold : BACCARAT_CONFIG.limits.mainMax;
        const err = validateBets(bets, tableGold);
        if (err) {
          sendJson(res, 400, { ok: false, error: err });
          return;
        }
        if (isShoeFinished(serverShoe) || serverShoe.cards.length - serverShoe.pos < 10) {
          shoeNum += 1;
          serverShoe = newShoe(shoeNum, cryptoRandom());
        }
        const drawer = coupDrawer(serverShoe);
        const coup = dealCoup(drawer.draw);
        serverShoe = drawer.finish();
        const settlement = settleBets(bets, coup, tableType);
        const explanation = explainCoup(coup, tableType, settlement);
        const coupsTotal = await store.withLock((d) => {
          d.baccarat.coupsTotal += 1;
          d.baccarat.recentCoups = [
            {
              id: d.baccarat.coupsTotal,
              time: Date.now(),
              winner: coup.winner,
              playerTotal: coup.playerTotal,
              bankerTotal: coup.bankerTotal,
              natural: coup.natural,
              net: settlement.net,
              tableType
            },
            ...d.baccarat.recentCoups
          ].slice(0, 100);
          return d.baccarat.coupsTotal;
        });
        sendJson(res, 200, { ok: true, data: { coup, settlement, explanation, coupsTotal } });
        return;
      }
      if (method === "POST" && path === "/api/baccarat/log") {
        const body = await readJsonBody(req);
        const tblType = body.tableType === "noCommission" ? "noCommission" : "commission";
        const data = await store.withLock((d) => {
          d.baccarat.coupsTotal += 1;
          d.baccarat.recentCoups = [
            {
              id: d.baccarat.coupsTotal,
              time: Date.now(),
              winner: body.winner,
              playerTotal: body.playerTotal,
              bankerTotal: body.bankerTotal,
              natural: !!body.natural,
              net: body.net ?? 0,
              tableType: tblType
            },
            ...d.baccarat.recentCoups
          ].slice(0, 100);
          return d.baccarat;
        });
        sendJson(res, 200, { ok: true, data });
        return;
      }
      if (method === "POST" && path === "/api/taixiu/log") {
        const body = await readJsonBody(req);
        const data = await store.withLock((d) => {
          d.taixiu.coupsTotal += 1;
          d.taixiu.recentCoups = [
            {
              id: d.taixiu.coupsTotal,
              time: Date.now(),
              dice: body.dice,
              total: body.total,
              outcome: body.outcome,
              net: body.net ?? 0,
              tableId: body.tableId ?? "tx-classic"
            },
            ...d.taixiu.recentCoups
          ].slice(0, 100);
          return d.taixiu;
        });
        sendJson(res, 200, { ok: true, data });
        return;
      }
      if (method === "GET" && path === "/api/live/tables") {
        const now2 = Date.now();
        const data = listLiveTablesSummary(now2).map((t) => ({ ...t, playersOnline: presence.count(t.def.id, now2) }));
        sendJson(res, 200, { ok: true, data });
        return;
      }
      if (method === "GET" && path === "/api/live/table") {
        const id = url.searchParams.get("id") ?? "";
        const auth = authFromReq(req);
        let myTickets = [];
        let userProfile = null;
        if (auth) {
          await store.withLock((d) => {
            settleReadyLiveTicketsForUser(d, auth.user.id);
          });
          const db = store.get();
          myTickets = Object.values(db.liveTickets).filter((t) => t.userId === auth.user.id && t.tableId === id).sort((a, b) => b.placedAt - a.placedAt).slice(0, 10);
          userProfile = toPublicProfile(db.users[auth.user.id]);
        }
        const now2 = Date.now();
        if (LIVE_TABLES.some((t) => t.id === id)) presence.touch(id, auth ? `u:${auth.user.id}` : `ip:${clientIp(req)}|${req.headers["user-agent"] ?? ""}`, now2);
        const bac = getLiveBaccaratState(id, now2);
        if (bac) {
          sendJson(res, 200, { ok: true, data: { ...bac, playersOnline: presence.count(id, now2), myTickets, user: userProfile } });
          return;
        }
        const tx = getLiveTaiXiuState(id, now2);
        if (tx) {
          sendJson(res, 200, { ok: true, data: { ...tx, playersOnline: presence.count(id, now2), myTickets, user: userProfile } });
          return;
        }
        sendJson(res, 404, { ok: false, error: "Kh\xF4ng t\xECm th\u1EA5y b\xE0n Live." });
        return;
      }
      if (method === "GET" && path === "/api/live/result") {
        const tableId = url.searchParams.get("tableId") ?? "";
        const roundId = url.searchParams.get("roundId") ?? "";
        const outcome = getLiveRoundResult(tableId, roundId, Date.now());
        if (!outcome) {
          sendJson(res, 404, { ok: false, error: "Kh\xF4ng t\xECm th\u1EA5y phi\xEAn c\u01B0\u1EE3c." });
          return;
        }
        if (!outcome.ready) {
          sendJson(res, 200, { ok: true, data: { ready: false, game: outcome.game, tableType: outcome.tableType } });
          return;
        }
        sendJson(res, 200, { ok: true, data: outcome });
        return;
      }
      if (method === "POST" && path === "/api/live/bet") {
        const auth = authFromReq(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 \u0111\u1EB7t c\u01B0\u1EE3c b\xE0n Live \u0111\u1ED3ng b\u1ED9 server." });
          return;
        }
        const body = await readJsonBody(req);
        const def = LIVE_TABLES.find((t) => t.id === body.tableId);
        if (!def) {
          sendJson(res, 404, { ok: false, error: "B\xE0n Live kh\xF4ng t\u1ED3n t\u1EA1i." });
          return;
        }
        const idemp = getIdempotencyKey(req, body);
        const now2 = Date.now();
        const clock = getTableClock(def, now2);
        const bets = body.bets ?? {};
        const result = await store.withLock((d) => {
          const acc = d.users[auth.user.id];
          settleReadyLiveTicketsForUser(d, acc.id, now2);
          const prev = getIdempotentResult(acc, idemp);
          if (prev) return { ok: true, data: prev };
          if (clock.phase !== "betting" || body.roundId && body.roundId !== clock.roundId) {
            return { ok: false, error: "\u0110\xE3 h\u1EBFt th\u1EDDi gian nh\u1EADn c\u01B0\u1EE3c cho phi\xEAn n\xE0y, vui l\xF2ng \u0111\u1EE3i phi\xEAn ti\u1EBFp theo." };
          }
          const stake = def.game === "baccarat" ? totalStake(bets) : taiXiuTotalStake(bets);
          if (stake <= 0) return { ok: false, error: "Ch\u01B0a ch\u1ECDn c\u1EEDa c\u01B0\u1EE3c." };
          if (stake > def.maxBet) return { ok: false, error: `T\u1ED5ng c\u01B0\u1EE3c t\u1ED1i \u0111a c\u1EE7a b\xE0n l\xE0 ${def.maxBet.toLocaleString("vi-VN")} v\xE0ng.` };
          const err = def.game === "baccarat" ? validateBets(bets, acc.wallet.balance) : validateTaiXiuBets(bets, acc.wallet.balance, def.maxBet);
          if (err) return { ok: false, error: err };
          normalizeDailyCounters(acc, now2);
          if (acc.dailyBetUsed + stake > DAILY_BET_LIMIT) {
            return {
              ok: false,
              error: `V\u01B0\u1EE3t h\u1EA1n m\u1EE9c \u0111\u1EB7t c\u01B0\u1EE3c gi\u1EA3i tr\xED ${DAILY_BET_LIMIT.toLocaleString("vi-VN")} \u0111i\u1EC3m/ng\xE0y.`
            };
          }
          const ticketId = `lt_${randomBytes3(6).toString("hex")}`;
          recordLedgerTx(
            acc,
            {
              kind: "live_bet",
              amount: -stake,
              refId: clock.roundId,
              note: `\u0110\u1EB7t c\u01B0\u1EE3c ${def.name} (${clock.roundId})`,
              idempotencyKey: idemp ?? `live_bet:${ticketId}`
            },
            now2
          );
          acc.dailyBetUsed += stake;
          const ticket = {
            ticketId,
            userId: acc.id,
            tableId: def.id,
            game: def.game,
            roundId: clock.roundId,
            bets,
            totalStake: stake,
            placedAt: now2,
            settled: false,
            net: 0,
            returnAmount: 0,
            settledAt: null,
            idempotencyKey: idemp
          };
          d.liveTickets[ticketId] = ticket;
          const data = { ticket, user: toPublicProfile(acc, now2) };
          rememberIdempotentResult(acc, idemp, data, now2);
          return { ok: true, data };
        });
        if (!result.ok) {
          sendJson(res, 400, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 200, { ok: true, data: result.data });
        return;
      }
      if (method === "POST" && path === "/api/coach/hint") {
        const body = await readJsonBody(req);
        if (!body.view || !Array.isArray(body.view.hand)) {
          sendJson(res, 400, { ok: false, error: "Thi\u1EBFu d\u1EEF li\u1EC7u tay b\xE0i (PlayerView)." });
          return;
        }
        const hint = computeHintSync(body.view, body.names ?? ["B\u1EA1n", "M\xE1y 1", "M\xE1y 2", "M\xE1y 3"], {
          budgetMs: Math.min(800, Math.max(100, body.budgetMs ?? 450))
        });
        sendJson(res, 200, { ok: true, data: hint });
        return;
      }
      if (method === "POST" && path === "/api/coach/puzzle-check") {
        const body = await readJsonBody(req);
        const puzzle = PUZZLES.find((p) => p.id === body.puzzleId);
        if (!puzzle || !body.move) {
          sendJson(res, 400, { ok: false, error: "Thi\u1EBFu m\xE3 th\u1EBF b\xE0i ho\u1EB7c n\u01B0\u1EDBc \u0111i." });
          return;
        }
        const st = puzzleToState(puzzle);
        const err = validateMove(st, 0, body.move);
        if (err) {
          sendJson(res, 400, { ok: false, error: err });
          return;
        }
        const next = applyMove(st, 0, body.move);
        const resSolve = solveFromState(next, 12e4);
        sendJson(res, 200, { ok: true, data: { winning: resSolve.win, explanation: puzzle.explanation } });
        return;
      }
      if (method === "GET" && path === "/api/rooms") {
        sendJson(res, 200, { ok: true, data: roomManager.listPublic() });
        return;
      }
      if (method === "POST" && path === "/api/rooms/create") {
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? `guest_${Date.now()}`;
        const pname = auth?.user.displayName ?? body.playerName ?? "B\u1EA1n";
        const room = roomManager.createRoom({
          hostId: pid,
          hostName: pname,
          avatarVariant: auth?.user.avatarVariant ?? body.avatarVariant ?? 0,
          avatarImage: auth?.user.avatarImage ?? body.avatarImage ?? null,
          vipLevel: auth ? toPublicProfile(auth.user).vipLevel : body.vipLevel ?? 1,
          title: body.title,
          bet: body.bet ?? 5e3,
          maxPlayers: body.maxPlayers ?? 4,
          isPublic: body.isPublic ?? true,
          botLevel: body.botLevel ?? "medium"
        });
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }
      if (method === "POST" && path === "/api/rooms/join") {
        const rl = rateLimiter.check(`join:${clientIp(req)}`, 20, 60 * 1e3);
        if (!rl.allowed) {
          sendJson(res, 429, { ok: false, error: `Th\u1EED m\xE3 ph\xF2ng qu\xE1 nhanh. \u0110\u1EE3i ${rl.retryAfterSec} gi\xE2y.` });
          return;
        }
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? `guest_${Date.now()}`;
        const pname = auth?.user.displayName ?? body.playerName ?? "B\u1EA1n";
        const room = roomManager.joinRoom(body.code ?? "", {
          id: pid,
          name: pname,
          avatarVariant: auth?.user.avatarVariant ?? body.avatarVariant ?? 0,
          avatarImage: auth?.user.avatarImage ?? body.avatarImage ?? null,
          vipLevel: auth ? toPublicProfile(auth.user).vipLevel : body.vipLevel ?? 1
        });
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }
      if (method === "POST" && path === "/api/rooms/ready") {
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? "";
        const room = roomManager.setReady(body.code ?? "", pid, Boolean(body.ready));
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }
      if (method === "POST" && path === "/api/rooms/fill-bots") {
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? "";
        const room = roomManager.fillWithBots(body.code ?? "");
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }
      if (method === "POST" && path === "/api/rooms/start") {
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? "";
        const room = roomManager.startGame(body.code ?? "", pid);
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }
      if (method === "POST" && path === "/api/rooms/move") {
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? "";
        if (!body.move) {
          sendJson(res, 400, { ok: false, error: "Thi\u1EBFu n\u01B0\u1EDBc \u0111i." });
          return;
        }
        const moveKey = getIdempotencyKey(req, { requestId: body.moveKey });
        const room = roomManager.playMove(body.code ?? "", pid, body.move, {
          expectedVersion: body.expectedVersion,
          moveKey
        });
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }
      if (method === "POST" && path === "/api/rooms/chat") {
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? "";
        const room = roomManager.sendChat(body.code ?? "", auth?.user.displayName ?? body.sender ?? "B\u1EA1n", body.text ?? "");
        sendJson(res, 200, { ok: true, data: roomManager.getClientView(room.code, pid) });
        return;
      }
      if (method === "POST" && path === "/api/rooms/leave") {
        const body = await readJsonBody(req);
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? body.playerId ?? "";
        roomManager.leaveRoom(body.code ?? "", pid);
        sendJson(res, 200, { ok: true, data: { left: true } });
        return;
      }
      if (method === "GET" && path === "/api/rooms/state") {
        const code = url.searchParams.get("code") ?? "";
        const auth = authFromReq(req);
        const pid = auth?.user.id ?? url.searchParams.get("playerId") ?? "";
        const cv = roomManager.getClientView(code, pid);
        if (!cv) {
          sendJson(res, 404, { ok: false, error: "Ph\xF2ng kh\xF4ng t\u1ED3n t\u1EA1i ho\u1EB7c \u0111\xE3 \u0111\xF3ng." });
          return;
        }
        sendJson(res, 200, { ok: true, data: cv });
        return;
      }
      sendJson(res, 404, { ok: false, error: `Kh\xF4ng t\xECm th\u1EA5y \u0111\u01B0\u1EDDng d\u1EABn ${method} ${path}` });
    } catch (err) {
      if (err instanceof WalletError) {
        sendJson(res, 400, { ok: false, error: err.message });
        return;
      }
      const code = err.statusCode;
      if (code === 409 || code === 400 || code === 403 || code === 401) {
        sendJson(res, code, { ok: false, error: err instanceof Error ? err.message : "Y\xEAu c\u1EA7u kh\xF4ng h\u1EE3p l\u1EC7." });
        return;
      }
      sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : "L\u1ED7i m\xE1y ch\u1EE7." });
    }
  };
}

// server/vercelEntry.ts
var DB_PATH = process.env.DB_PATH ?? "/tmp/huuluan-baivui-db.json";
var handler = createApiHandler(DB_PATH);
async function vercelHandler(req, res) {
  await handler(req, res);
}
export {
  vercelHandler as default
};
