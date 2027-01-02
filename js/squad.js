// 우리 팀: 선수단(최대 15명), 선발 7자리(미들 두 명은 번갈아 뛴다), 저장. 화면 코드 없음
(function (G) {
  const KIND = ['S', 'OH', 'OH2', 'MB', 'OP', 'L'], SLOT = [...KIND, 'MB2'], KEY = 'wonseok.save', MAX = 15, P = G.PLAYERS;
  const Q = typeof location === 'undefined' ? new Map() : new URLSearchParams(location.search), test = Q.has('seed'); // 시드로 시험할 때는 저장을 읽지도 쓰지도 않는다
  let S;
  // 창단 선수 여섯 명 뽑기: 사연이 있는 선수(STARS.OLD)는 한 사람마다 열에 셋, 나머지 자리는 새로 만든다. 실력은 누가 나와도 비슷하게 맞춘다
  // S 이상은 없는 때가 90%, 한 명 9%, 두 명 1%이고 세 명부터는 없다. 그 자리는 문지오 35%, 윤채아 8%, 나머지는 새 선수(S 78%, S+ 17%, SS 5%)
  // S 이상이 아닌 선수는 C+에서 A+까지의 카드를 나눠 가진다(A 이상이 적어도 한 명)
  const CARD = [62, 67, 67, 72, 77, 82], LOW = 84;
  function draft(R, rivals) {
    const r0 = R(), n = r0 < .01 ? 2 : r0 < .1 ? 1 : 0, out = [], big = [], copy = ({ want, ask, place, ...p }) => ({ ...p, look: { ...p.look } });
    for (let i = 0; i < n; i++) { const r = R(), v = G.STARS.get(r < .35 ? 'h2' : G.STARS.RARE); if (r < .43 && !out.some(p => p.id === v.id)) out.push(copy(v)); else { const q = R(); big.push(q < .05 ? 97 : q < .22 ? 92 : 87); } }
    for (const p of G.STARS.OLD) if (p.pot <= LOW && R() < .3 && !out.some(q => q.pos === p.pos) && KIND.length - out.length > big.length) out.push(copy(p));
    const cards = CARD.slice(); for (const p of out) { const i = cards.indexOf(p.pot); if (i >= 0) cards.splice(i, 1); } while (cards.length > KIND.length - out.length - big.length) cards.splice(Math.floor(R() * (cards.length - 1)), 1); // 가장 좋은 카드는 남긴다
    const hand = [...big, ...cards].sort(() => R() - .5);
    for (const pos of KIND) {
      if (out.some(p => p.pos === pos)) continue; const from = ['school', 'school', 'work', 'work', 'pro'][Math.floor(R() * 5)], p = P.make(R, [...out, ...rivals], { pos, from, id: 'n' + pos }), c = hand.pop(), r = R(), stay = G.STARS.STAY[from].filter(x => !out.some(q => q.hello === x));
      p.pot = c > LOW ? c + Math.floor(R() * 5) - 2 : Math.min(LOW, c + (r < .2 && c < 77 ? -5 : r > .8 ? 5 : 0) + Math.floor(R() * 5) - 2);
      const d = Math.round(P.rate(G.DATA.home.players.find(q => q.pos === pos), pos) + (R() - .5) * 4 - P.rate(p, pos)); for (const k of P.KEYS) p[k] = Math.max(12, p[k] + d);
      p.hello = stay[Math.floor(R() * stay.length)]; out.push(p);
    }
    return KIND.map(k => out.find(p => p.pos === k));
  }
  // lot: 창단 선수를 뽑는다. 아니면 정해진 여섯 명(시험과 옛 저장)
  function fresh(seed, lot) {
    const R = G.ENGINE.rng(seed), rivals = G.DATA.away.players, six = lot ? draft(G.ENGINE.rng(seed + 15487469), rivals) : G.DATA.home.players.map(p => ({ ...p })), all = six.slice();
    for (const pos of KIND) all.push(P.make(R, [...all, ...rivals], { pos, from: R() < .6 ? 'school' : 'work', id: 'b' + pos })); // 처음 주어지는 6명. 그중 미들은 두 번째 미들로 바로 선발이 된다
    if (lot) { for (const p of all.slice(6)) p.pot = Math.min(LOW, p.pot); const m = all.find(p => p.id === 'bMB'), d = Math.round(P.rate(G.DATA.home.players.find(q => q.pos === 'MB')) - 2 - P.rate(m)); for (const k of P.KEYS) m[k] = Math.max(12, m[k] + d); m.pot = Math.max(57, m.pot); m.hello = '저도 여기 남을래요.'; }
    return { v: 1, seed, ...(lot && { lot: 1, found: six.filter(p => p.star).map(p => p.id) }), season: G.SEASON.fresh(1), players: all, lineup: { ...Object.fromEntries(six.map(p => [p.pos, p.id])), MB2: 'bMB' } };
  }
  // 선발이 여섯 명이던 옛 저장: 후보 가운데 가장 좋은 미들을 두 번째 미들로 세운다. 미들 후보가 없으면 한 명을 새로 준다
  function seven(s) {
    if (!s?.lineup || !Array.isArray(s.players) || s.lineup.MB2 || !KIND.every(k => s.lineup[k])) return s; const on = Object.values(s.lineup);
    let m = s.players.filter(p => p.pos === 'MB' && !on.includes(p.id)).sort((a, b) => P.rate(b) - P.rate(a))[0];
    if (!m) { m = P.make(G.ENGINE.rng((s.seed || 1) + 314159), [...s.players, ...G.DATA.away.players], { pos: 'MB', from: 'work', id: 'mb2' }); m.pot = Math.max(55, Math.min(74, m.pot)); s.players.push(m); } s.lineup.MB2 = m.id; return s;
  }
  const good = s => s && s.v === 1 && Array.isArray(s.players) && SLOT.every(k => s.players.some(p => p.id === s.lineup?.[k])) && new Set(SLOT.map(k => s.lineup[k])).size === SLOT.length;
  function load() { let s; if (!test) try { s = seven(JSON.parse(localStorage.getItem(KEY))); } catch {} S = good(s) && (s.lot || s.coach || s.week > 1) ? s : fresh(test ? +Q.get('seed') : Math.floor(Math.random() * 2 ** 31), !test || Q.has('draft')); /* 시작만 하고 이름을 안 적은 옛 저장은 새로 뽑는다. &draft=1 시험에서도 뽑기 */ if (!(S.season?.lv >= 0)) { S.news = !!S.season; S.season = G.SEASON.fresh(1); } /* 리그가 없던 옛 저장은 선수를 그대로 둔 채 동네 리그부터 */ if (test && Q.has('lv')) S.season = G.SEASON.fresh(1, Math.min(G.SEASON.LAST, +Q.get('lv'))); if (test && Q.has('day')) { const l = G.SEASON.league(S.season); S.week = +Q.get('day'); S.season.g = Math.min(l.games, S.week - 1); if (S.week > l.games) S.season.final = l.teams[5]; } if (test && Q.has('bloom')) for (const p of S.players) p.bloom = true; if (test && Q.has('zero')) for (const p of S.players) if (p.pos === 'OP') { p.pot = Math.max(p.pot, 82); p.sp = Math.max(p.sp, 74); } for (const p of [...S.players, ...(S.album || [])]) { const t = G.STARS.get(p.id); if (t) p.look = { ...t.look }; } /* 이야기 선수의 생김새를 고치면 저장된 선수도 따라온다 */ G.SKILLS.deal(S.players); G.CLUB.set(test && Q.has('club') ? { ...S.club, color: Q.get('club')[0], pat: Q.get('club')[1] } : S.club); /* &club=41 색과 무늬. 시험용: ?seed=5&bloom=1 모두 개화, &day=4 넷째 날 상대, &lv=3 프로 리그 */ save(); return S; }
  // 삭제: 저장을 지우고, 다시 접속할 때까지 아무것도 다시 저장하지 않는다(소리 같은 설정은 남긴다)
  let gone = false; const wipe = () => { gone = true; if (!test) try { localStorage.removeItem(KEY); return localStorage.getItem(KEY) === null; } catch { return false; } return true; };
  function save() { if (!test && !gone) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
  const get = id => S.players.find(p => p.id === id), slotOf = id => SLOT.find(k => S.lineup[k] === id);
  const starters = () => SLOT.map(k => [k, get(S.lineup[k])]), bench = () => S.players.filter(p => !slotOf(p.id));
  // 두 사람의 자리를 바꾼다. 둘 다 후보면 바꿀 것이 없다
  function swap(a, b) { const i = slotOf(a), j = slotOf(b); if (a === b || (!i && !j)) return false; if (i) S.lineup[i] = b; if (j) S.lineup[j] = a; save(); return true; }
  // 인연이 이어진 선발: 짝이 둘 다 선발인 선수 id들
  const B = G.STARS, linked = (line = S.lineup) => B.PAIRS.filter(x => SLOT.some(k => line[k] === x[0]) && SLOT.some(k => line[k] === x[1])).flatMap(x => x.slice(0, 2));
  const plus = p => { const q = { ...p }; for (const k of P.KEYS) q[k] = Math.min(99, p[k] + B.PLUS); return q; };
  const raw = (line = S.lineup) => SLOT.reduce((n, k) => n + P.rate(get(line[k]), k), 0) / SLOT.length, power = (line = S.lineup) => raw(line) + linked(line).length * B.PLUS / SLOT.length;
  // 추천 편성: 일곱 자리에 누구를 세울지 모든 조합 가운데 전력이 가장 높은 것을 찾는다(자리 묶음별 최고 점수를 선수마다 갱신)
  // 인연이 있으면 그 짝을 꼭 넣은 편성도 따로 찾아 견준다
  // 고유 스킬이 열린 선수는 그만큼 쳐 준다(안 그러면 1점 차이로 에이스를 후보로 내린다)
  const SKILL = 4, worth = p => G.SKILLS.of(p).open ? SKILL : 0, total = l => power(l) + SLOT.reduce((n, k) => n + worth(get(l[k])), 0) / SLOT.length;
  function best() {
    const was = JSON.stringify(S.lineup);
    let sets = [[]]; for (const x of B.PAIRS) if (get(x[0]) && get(x[1])) sets = sets.concat(sets.filter(s => s.length < 6).map(s => [...s, x[0], x[1]]));
    for (const s of sets) { const l = fit(s); if (l && total(l) > total(S.lineup) + 1e-9) S.lineup = l; } save(); return JSON.stringify(S.lineup) !== was;
  }
  function fit(must) {
    const ALL = 1 << SLOT.length; let top = Array(ALL).fill(null); top[0] = { n: 0, l: {} };
    for (const p of S.players) { const next = must.includes(p.id) ? Array(ALL).fill(null) : top.slice(); for (let m = 0; m < ALL; m++) if (top[m]) SLOT.forEach((k, i) => { const t = m | 1 << i; if (t === m) return; const n = top[m].n + P.rate(p, k) + worth(p); if (!next[t] || n > next[t].n) next[t] = { n, l: { ...top[m].l, [k]: p.id } }; }); top = next; }
    return top[ALL - 1]?.l;
  }
  // players: 코트에 서는 여섯 명, mid: 번갈아 뛰는 두 번째 미들
  const ready = ([k, p]) => { const q = G.SKILLS.give(P.play(p, k)); return linked().includes(p.id) ? plus(q) : q; };
  const team = () => ({ ...G.DATA.home, form: form(), players: starters().filter(([k]) => k !== 'MB2').map(ready), mid: ready(['MB2', get(S.lineup.MB2)]),
    // 경기 중 교체 후보: 자리마다 잘하는 순서
    bench: Object.fromEntries(KIND.map(k => [k, bench().sort((a, b) => P.rate(b, k) - P.rate(a, k)).map(p => G.SKILLS.give(P.play(p, k)))])) });
  function add(p) { if (S.players.length >= MAX) return false; S.players.push(p); G.SKILLS.deal(S.players); save(); return true; }
  // 오늘의 상대. 세기는 훈련 뒤의 우리 팀을 보고 정한다
  const season = () => S.season, title = () => G.SEASON.title(S.season.lv, cups()[3] > 0);
  const rival = () => G.CLUB.away(G.RIVALS.make(G.SEASON.foe(S.season), { day: S.week || 1, lap: G.SEASON.hard(S.season), us: raw(), skills: starters().filter(([, p]) => G.SKILLS.of(p).open).length - 1, slump: S.slump, final: !!S.season.final })); // 스킬이 처음부터 열린 한 명은 뺀다. 인연으로 오른 몫은 상대가 따라오지 않는다
  const crowd = () => G.SEASON.crowd(S.season, S.fan || 0), nextSeason = () => { if (S.season.over) { S.season = G.SEASON.next(S.season); save(); } };
  // news: 옛 저장에서 넘어와 리그를 아직 소개하지 않았는지. cups: 리그마다 우승한 횟수
  const news = () => !!S.news, told = () => { delete S.news; save(); }, cups = () => G.SEASON.LEAGUES.map((_, i) => S.cups?.[i] || 0);
  // ---------- 스카우트 ----------
  // 리그에서 우승할 때마다 한 곳씩 더 열리지만(MORE) 하루에 보이는 곳은 늘 셋이다. 가장 새로 열린 곳은 늘 있고 나머지 둘은 날마다 바뀐다
  // 하루(한 경기)마다 세 곳에 후보가 세 명씩 나온다. 감독의 눈은 하루 3번, 영입은 하루 1명(전날 이겼으면 2명)
  const PLACE = ['school', 'work', 'pro'], EYES = 3, SIGNS = 1, MORE = ['uni', 'free', 'abroad'];
  const opened = () => MORE.slice(0, Math.max(S.season.lv, cups().slice(0, 3).filter(Boolean).length));
  function today(R) { const m = opened(); if (!m.length) return PLACE; const top = m[m.length - 1], rest = [...PLACE, ...m.slice(0, -1)]; while (rest.length > 2) rest.splice(Math.floor(R() * rest.length), 1); return [top, ...rest]; }
  const gem = p => p.seen && P.GRADE.indexOf(P.grade(p.pot)) >= P.GRADE.indexOf('A');
  function scout() {
    if (S.scout?.week === (S.week ??= 1)) return S.scout;
    const R = G.ENGINE.rng(S.seed + S.week * 7919), list = {}, open = today(G.ENGINE.rng(S.seed + S.week * 67867967));
    // 감독의 눈으로 찾은 A 이상은 데려올 때까지 기다린다. 거절했어도 다음 날 다시 설득할 수 있다
    // 그 선수가 있던 곳이 오늘 없으면 첫 번째 곳에서 기다린다
    const wait = Object.fromEntries(open.map(k => [k, []])); for (const [k, l] of Object.entries(S.scout?.list || {})) for (const { no1, ...p } of l.filter(gem)) wait[open.includes(k) ? k : open[0]].push({ ...p, kept: true });
    const seen = [...S.players, ...G.DATA.away.players, ...Object.values(wait).flat()];
    for (const from of open) {
      // 세 곳 모두 서로 다른 자리의 후보가 나온다
      const pos = KIND.slice().sort(() => R() - .5).slice(0, 3);
      list[from] = pos.map((k, i) => { const p = P.make(R, seen, { pos: k, from, id: `w${S.week}${from[0]}${i}` }); seen.push(p); const t = p.pot < 55 ? 0 : p.pot < 75 ? 1 : 2; p.hunch = R() < .65 ? t : Math.floor(R() * 3); if (from === 'abroad') p.hard = true; return p; });
      list[from].unshift(...wait[from]);
    }
    // 이야기 선수: 첫날은 꼭, 그 뒤로는 열 번에 일곱 번꼴로 한 명이 마지막 자리에 나타난다
    const R2 = G.ENGINE.rng(S.seed + S.week * 15485863), names = seen.map(p => p.name), pool = [...G.STARS.ALL, ...(S.lot ? G.STARS.OLD : [])].filter(p => p.id !== G.STARS.RARE && open.includes(p.place) && !(S.found || []).includes(p.id) && !seen.some(q => q.id === p.id) && !names.includes(p.name));
    if (pool.length && (S.week === 1 || R2() < .72)) { const p = G.STARS.pick(R2, pool); list[p.place][list[p.place].length - 1] = { ...p, look: { ...p.look } }; }
    // 윤채아(s25)는 너무 드문 등급이라 확률을 따로 둔다: 첫날부터 하루 3%
    const v = G.STARS.get(G.STARS.RARE); if (open.includes(v.place) && !(S.found || []).includes(v.id) && !seen.some(q => q.id === v.id || q.name === v.name) && G.ENGINE.rng(S.seed + S.week * 86028157)() < .03) list[v.place][list[v.place].length - 2] = { ...v, look: { ...v.look } };
    S.scout = { week: S.week, eye: EYES, sign: SIGNS + (S.bonus || 0), bonus: S.bonus || 0, list }; save(); return S.scout;
  }
  // 저장된 후보 목록이 잘못돼 화면을 못 그릴 때: 목록만 버리고 다시 뽑는다(선수단은 그대로)
  const mend = () => { delete S.scout; save(); };
  const candidate = id => Object.values(scout().list).flat().find(p => p.id === id);
  function peek(id) { const c = scout(), p = candidate(id); if (!p || p.seen || c.eye < 1) return false; c.eye--; p.seen = true; save(); return true; }
  function sign(id) { // 데려온 뒤에는 등급이 보인다
    const c = scout(), p = candidate(id); if (!p || c.sign < 1 || S.players.length >= MAX) return null;
    for (const k in c.list) c.list[k] = c.list[k].filter(q => q !== p); c.sign--; const { seen, hunch, no1, kept, hard, want, ask, place, ...q } = p; if (S.players.some(x => x.no === q.no)) { q.no = 1; while (S.players.some(x => x.no === q.no)) q.no++; }
    if (q.star) S.found = [...new Set([...(S.found || []), q.id])]; S.players.push(q); G.SKILLS.deal(S.players); S.season.sign++; save(); return q;
  }
  // ---------- 도감 ---------- 창단 멤버 6명과 이야기 선수 29명(정해진 35명), 그리고 직접 발굴한 선수(내보내도 남는다)
  const first = id => G.DATA.home.players.find(p => p.id === id);
  // 창단 선수를 뽑아 시작했으면 못 만난 창단 멤버도 이야기 선수처럼 모은다
  const book = () => ({ first: S.lot ? [] : G.DATA.home.players.map(p => get(p.id) || p), stars: [...(S.lot ? G.STARS.OLD : []), ...G.STARS.ALL].map(p => ({ p: get(p.id) || p, own: (S.found || []).includes(p.id) })), more: [...S.players.filter(p => !p.star && !first(p.id)), ...(S.album || [])] });
  const count = () => [(S.lot ? 0 : G.DATA.home.players.length) + (S.found || []).length, G.DATA.home.players.length + G.STARS.ALL.length];
  const known = id => get(id) || first(id) || G.STARS.get(id) || (S.album || []).find(p => p.id === id);
  // ---------- 설득 ---------- 한 번 묻고 한 번 답한다. 거절한 선수(no1)는 그날 다시 못 만난다
  function talk(id) { const c = scout(), p = candidate(id); return !p || p.no1 || c.sign < 1 || S.players.length >= MAX ? null : G.TALK.open(S.seed + c.week, p); }
  function say(id, pick) { const t = talk(id); if (!t) return null; const r = G.TALK.answer(t, pick); if (r.yes) sign(id); else { candidate(id).no1 = true; save(); } return r; }
  const release = id => { if (slotOf(id)) return false; const n = S.players.length, p = get(id); if (p && !p.star && !first(id)) S.album = [...(S.album || []), p].slice(-40); // 도감에는 남는다
    S.players = S.players.filter(p => p.id !== id); save(); return S.players.length < n; };
  // ---------- 훈련과 하루 ----------
  // 대기실에서 하루에 한 번 train으로 훈련하고, 경기가 끝나면 finish로 하루가 지난다
  const TRAIN = { attack: ['sp', 'sv', 'st'], defense: ['rc', 'bl'], gem: null, rest: null };
  // star: 최다 득점자 id, win: 이기면 다음 날 영입 기회 +1, played: 교체로 뛴 선수 id들. 날짜는 저장 호환을 위해 S.week에 둔다
  // diff: 점수 차, points: { 선수 id: 득점 }
  function finish({ star, win, played, diff = 2, points = {} } = {}) {
    // 선수마다 통산 기록: 출전, 득점, 우승(rec). 기록을 세기 전의 득점은 이번 시즌 것만 안다
    for (const p of S.players) { const r = p.rec ||= { g: 0, pts: S.season.pts[p.id] || 0, cup: 0 }; if (slotOf(p.id) || played?.includes(p.id)) r.g++; r.pts += points[p.id] || 0; }
    const foeName = G.SEASON.foe(S.season).name, t = S.season, c = crowd(); S.seen = [S.seen?.[1] || 0, c.n]; t.top = Math.max(t.top, c.n); for (const id in points) t.pts[id] = (t.pts[id] || 0) + points[id];
    S.streak = win ? (S.streak || 0) + 1 : 0; S.fan = G.SEASON.fans(S.fan || 0, win, diff, S.streak); if (!t.over) G.SEASON.play(t, G.ENGINE.rng(S.seed + (S.week || 1) * 49979687), win, diff);
    if (t.over === 1) { S.cups = cups(); S.cups[t.lv]++; for (const p of S.players) p.rec.cup++; }
    if (t.over) keepPast(diff);
    S.week = (S.week || 1) + 1; S.bonus = win ? 1 : 0; S.slump = win ? 0 : (S.slump || 0) + 1; S.last = { star, played, win: !!win, foe: foeName, diff, lv: t.lv }; S.trained = null; S.rested = false; save(); }
  // 사흘 내리 훈련하면 지치고(−2), 쉬면 그날 경기에 몸이 가볍다(+2)
  const form = () => S.rested ? 2 : (S.tired || 0) >= 3 ? -2 : 0, body = () => ({ 2: '가벼움', 0: '좋음', '-2': '지침' })[form()], tiring = () => (S.tired || 0) >= 2;
  // 집중 지도할 원석: 개화 직전인 선수(선발 먼저), 없으면 가장 빨리 크는데 아직 자랄 여지가 남은 선수
  const buds = () => S.players.filter(P.bud).sort((a, b) => !!slotOf(b.id) - !!slotOf(a.id) || b.pot - a.pot);
  const gemOf = () => buds()[0] || S.players.slice().sort((a, b) => room(b) - room(a))[0], room = p => P.speed(p) * Math.max(0, Math.min(1, (P.limit(p) - P.rate(p)) / 12)) * (slotOf(p.id) ? 1.3 : 1);
  function raise(R, kind, { star, played = [] }, list = S.players, much = 1) {
    const g = kind === 'gem' && gemOf().id; return list.map(p => { const first = !!slotOf(p.id) || played.includes(p.id), base = p.id === star ? 1.5 : first ? 1 : .5; return { p, first, up: P.grow(R, p, much * base * (kind === 'rest' ? .4 : g ? p.id === g ? 2.5 : .65 : 1), TRAIN[kind]) }; });
  }
  // 추천: 개화 직전인 선수가 있으면 집중 지도, 지칠 것 같으면 휴식, 아니면 선발 전력이 가장 많이 오를 훈련
  function advise() {
    if (buds().length) return 'gem'; if (tiring()) return 'rest'; const gain = kind => { const l = S.players.map(p => ({ ...p, x: {} })); raise(() => .5, kind, {}, l, 6); return SLOT.reduce((n, k) => n + P.rate(l.find(p => p.id === S.lineup[k]), k), 0); };
    return ['attack', 'defense', 'gem'].map(k => [gain(k), k]).sort((a, b) => b[0] - a[0])[0][1];
  }
  // 그 훈련을 하면 많이 클 선수 셋
  function forecast(kind) {
    if (kind === 'rest') return []; const sum = o => Object.values(o).reduce((a, b) => a + b, 0), l = raise(() => .5, kind, {}, S.players.map(p => ({ ...p, x: {} })), 6).map(g => [get(g.p.id), sum(g.up)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const g = kind === 'gem' && gemOf(); return (g ? [g] : l).slice(0, 3);
  }
  // 대기실에 놓일 어제의 신문이나 쪽지
  function paper() {
    const l = S.last; if (!l?.foe) return null; const R = G.ENGINE.rng(S.seed + S.week * 32416190071 % 2147483647), six = starters().map(x => x[1]), from = six[Math.floor(R() * six.length)], star = l.star && known(l.star);
    return { ...G.PAPER.make(R, { ...l, streak: S.streak || 0, star: star?.name, crowd: S.seen?.[1] || 0, team: G.DATA.home.name, coach: S.coach || '', title: title(), from: from.name }), p: l.win ? star || from : from, day: S.week - 1 };
  }
  // 돌려주는 값은 [{ p, up: { 능력치: 오른 값 }, first: 어제 경기에 뛰었는지 }]. 오늘 이미 했으면 null
  function train(kind, info = S.last || {}) {
    if (S.trained) return null; const b = buds()[0], R = G.ENGINE.rng(S.seed + (S.week || 1) * 32452843), out = raise(G.ENGINE.rng(S.seed + (S.week || 1) * 104729), kind, info);
    // 개화는 하루에 한 명. 집중 지도면 반드시, 다른 훈련이면 열에 한 번. 쉬는 날에는 없다
    if (b && kind !== 'rest' && (kind === 'gem' || R() < .1)) { const g = out.find(g => g.p === b), r = P.bloom(R, b); for (const k in r.up) g.up[k] = (g.up[k] || 0) + r.up[k]; g.bloom = r; S.season.bloom++; S.fan = Math.min(1, (S.fan || 0) + .03); }
    if (kind !== 'rest') for (const g of out) g.p.heat = (g.p.heat || 0) + (g.p.id === info.star ? 1.5 : g.first ? 1 : .4);
    S.trained = kind || 'none'; S.rested = kind === 'rest'; S.tired = S.rested || !kind ? 0 : (S.tired || 0) + 1; save(); return out;
  }
  // ---------- 찾아온 선수 ---------- 하루에 많아야 한 명. 긴 이야기가 먼저이고, 없으면 이틀에 한 번꼴로 짧은 대화
  function visit() {
    const day = S.week || 1, T = G.TALES; if (day < 2 || S.season.over) return null;
    if (S.visit?.day !== day) {
      const R = G.ENGINE.rng(S.seed + day * 86028121), on = linked(), ctx = p => ({ p, win: !!S.bonus, lose: !S.bonus, streak: S.streak || 0, slump: S.slump || 0, star: S.last?.star === p.id, first: !!slotOf(p.id), tired: (S.tired || 0) >= 2, mate: on.includes(p.id), bud: P.bud(p), final: !!S.season.final });
      const t = S.players.find(p => T.due(p, day, ctx(p))); S.visit = { day };
      if (t) Object.assign(S.visit, { id: t.id, key: 'tale' });
      else if (R() < .55) {
        // 상황에 꼭 맞는 대화가 평범한 대화보다 자주 나오고, 최근에 들은 대화는 피한다
        const all = S.players.flatMap(p => { const c = ctx(p); return T.SMALL.filter(s => s.when(c) && !(S.said || []).includes(s.id)).map(s => [p.id, s.id, String(s.when) === '() => true' ? 1 : c.star || c.final || c.mate ? 5 : 2]); });
        let w = R() * all.reduce((n, x) => n + x[2], 0); const x = all.find(x => (w -= x[2]) <= 0); if (x) { Object.assign(S.visit, { id: x[0], key: x[1] }); S.said = [...(S.said || []), x[1]].slice(-9); }
      }
      save();
    }
    const v = S.visit, p = v.id && !v.done && get(v.id); if (!p) return null; const b = G.STARS.bond(p.id), s = T.scene(p, v.key, b && known(b.mate).name); return s && { p, ...s };
  }
  // 답하면 바로 얻는다. end는 긴 이야기가 끝났을 때의 새 대사와 도감 글
  function reply(i) {
    const v = visit(), o = v?.o[i]; if (!o) return null; const p = v.p, [k, n] = Object.entries(G.TALES.real(p, o.fx))[0];
    if (k === 'heat') p.heat = (p.heat || 0) + n; else if (k === 'fan') S.fan = Math.min(1, (S.fan || 0) + n); else if (k === 'rest') S.tired = 0; else p[k] = Math.min(99, p[k] + n);
    if (v.of) p.tale = { k: [...(p.tale?.k || []), i], day: S.week || 1 }; const end = v.of ? G.TALES.ending(p) : null; if (end) p.line = end.line; S.visit.done = true; save(); return { p, line: o.reply, got: o.got, end, title: v.title, part: v.part, of: v.of };
  }
  // 시험용: 훈련과 경기를 한꺼번에 넘긴다
  function nextDay(info = {}) { const out = train(info.kind, info) || []; finish(info); return out; }
  load(); if (S.season.over && !S.past?.[S.season.lv]) { keepPast(0); save(); } if (S.pend) { const p = S.pend; delete S.pend; finish(p); } // 경기 뒤에 훈련을 묻던 옛 저장
  // 감독 이름. 꺾쇠 같은 기호는 빼고 8자까지. 시드로 시험할 때는 묻지 않는다
  const coach = () => S.coach || (test ? '시험' : ''), setCoach = n => { n = String(n).replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8); if (!n) return false; S.coach = n; save(); return true; };
  // 지난 리그 결과: 리그마다 하나. 우승한 기록은 그 뒤에 우승하지 못해도 지우지 않는다
  function keepPast(diff) {
    const t = S.season, old = S.past?.[t.lv]; if (old?.over === 1 && t.over !== 1) return; const top = Object.entries(t.pts).sort((a, b) => b[1] - a[1]).map(([id, n]) => [known(id)?.name, n]).find(x => x[0]) || null;
    (S.past ||= {})[t.lv] = { lv: t.lv, at: t.at, over: t.over, t: copy(t.t), final: t.final, diff: t.final ? diff : 0, top, crowd: t.top, bloom: t.bloom, sign: t.sign };
  }
  const copy = o => JSON.parse(JSON.stringify(o)), past = lv => S.past?.[lv] || null;
  // 저장 파일: 내보내기와 불러오기. 남이 만든 파일일 수 있으므로 화면에 섞여 들어갈 기호는 모두 뺀다
  const dump = () => JSON.stringify({ app: 'wonseok-volley', save: S });
  const wash = v => typeof v === 'string' ? v.replace(/[<>&"'`\\]/g, '') : Array.isArray(v) ? v.map(wash) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [wash(k), wash(x)])) : v;
  const num = p => P.KEYS.every(k => Number.isFinite(p[k])) && Number.isFinite(p.pot) && Number.isFinite(p.no) && Number.isFinite(p.h) && typeof p.name === 'string' && typeof p.id === 'string' && SLOT.includes(p.pos) && p.look && typeof p.look === 'object';
  function read(text) { try { const d = JSON.parse(text), s = seven(wash(d.save)); return d.app === 'wonseok-volley' && good(s) && s.players.length <= MAX && s.players.every(num) && Number.isFinite(s.seed) ? s : null; } catch { return null; } }
  const restore = text => { const s = read(text); if (!s) return false; S = s; save(); return true; };
  // 팀 이름과 유니폼
  const setClub = c => { S.club = G.CLUB.set(c); save(); };
  G.SQUAD = { title, wipe, forecast, paper, past, setClub, dump, read, restore, total: (l = S.lineup) => total(l), visit, reply, linked, rival, season, crowd, nextSeason, news, told, cups, seen: () => S.seen || [0, 0], coach, setCoach, SLOT, KIND, MAX, load, save, get, slotOf, starters, bench, swap, power, best, team, add, PLACE, MORE, opened, found: () => S.found || [], scout, mend, gem, candidate, peek, sign, talk, say, release, nextDay, TRAIN, finish, trained: () => S.trained || null, book, count, known, form, body, tiring, buds, gemOf, advise, train, day: () => S.week || 1, canAuto: () => S.season.lv > 0 || cups()[0] > 0, reset: lot => { S = fresh(Math.floor(Math.random() * 2 ** 31), lot); G.CLUB.set(S.club); G.SKILLS.deal(S.players); save(); }, all: () => S.players };
})(globalThis);
