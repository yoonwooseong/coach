// 선수 뽑기: 이름·키·능력치·잠재력·출신. 화면 코드 없음. 생김새는 looks.js
(function (G) {
  const KEYS = ['sv', 'rc', 'st', 'sp', 'bl'], STAT = { sv: '서브', rc: '리시브', st: '토스', sp: '공격', bl: '블로킹' };
  // 잠재력 등급과 나올 확률(%). 높을수록 드물다. pot 숫자는 등급마다 5점 폭(E 35~39 … SS 95~99)
  const GRADE = ['E', 'E+', 'D', 'D+', 'C', 'C+', 'B', 'B+', 'A', 'A+', 'S', 'S+', 'SS'];
  const ODDS = [20, 17.8, 15.7, 13.6, 11.8, 9.6, 6.8, 3, 1.1, .4, .14, .06, 0]; // SS는 이야기 선수에게만 있다
  const grade = pot => GRADE[Math.max(0, Math.min(12, Math.floor((pot - 35) / 5)))];
  // 학교에는 원석이 조금 더 많고, 프로에서 나온 선수는 이미 다 자란 편이다. 어디서든 높을수록 드물다
  // 우승하면 열리는 곳: uni 대학 리그, free 프로 방출, abroad 해외(등급이 가장 높지만 설득이 어렵다)
  const LUCK = { school: 1.08, work: 1, pro: .9, uni: 1.05, free: .86, abroad: 1.2 }, odds = from => { const w = ODDS.map((x, i) => x * (LUCK[from] || 1) ** i), s = w.reduce((a, b) => a + b); return w.map(x => x / s * 100); };
  function rollPot(R, from) { const o = odds(from); let t = R() * 100, i = 0; while (i < 11 && (t -= o[i]) > 0) i++; return 35 + i * 5 + Math.floor(R() * 5); }
  // 자리마다 중요한 능력치. 전력 점수와 추천 편성에 쓴다
  const NEED = { S: { st: .6, rc: .1, sv: .15, bl: .15 }, OH: { sp: .5, rc: .3, sv: .2 }, OH2: { rc: .45, sp: .35, sv: .2 }, MB: { bl: .5, sp: .4, sv: .1 }, OP: { sp: .6, bl: .2, sv: .2 }, L: { rc: .85, st: .15 } };
  const BASE = { S: [52, 49, 63, 38, 45], OH: [55, 52, 41, 60, 48], OH2: [56, 57, 43, 56, 46], MB: [42, 33, 34, 59, 63], OP: [60, 41, 37, 62, 55], L: [40, 64, 45, 20, 20] };
  // 출신: 능력치 총합에 더할 값과 나이대 문구
  const FROM = { school: { add: -18, text: ['고교 무명', '육상부 출신', '농구부 출신', '동네 배구교실', '배구부 후보'] }, work: { add: -6, text: ['실업팀', '시청팀 후보', '해체된 실업팀', '회사원'] }, pro: { add: 6, text: ['프로 방출', '지명 탈락', '부상 뒤 복귀'] },
    uni: { add: 14, text: ['대학 주전', '대학 후보', '체육교육과', '대학 동아리'] }, free: { add: 86, text: ['프로 주전 출신', '프로 계약 만료', '은퇴 번복'] }, abroad: { add: 8, text: ['해외 동포', '해외 유학', '해외 리그 출신'] } };
  const SUR = [...'강고권남노도류문민박배백서설손송신심안양엄여오우원유윤은임장전정조주진차채천최표하한함허현홍'];
  const GIVEN = '가온 나래 다솜 라온 마루 보담 아라 여울 이슬 해솔 한별 시내 은별 초롱 푸름 하늬 도담 로운 미르 소담 윤슬 해나 나루 다온 두나 바름 보미 비채 나린 새벽 소울 아름 예솔 이든 지음 찬솔 태린 하람 해든 휘린'.split(' ');
  const LINE = ['한 번만 더!', '나도 할 수 있어', '여기 있어요!', '지켜봐 주세요', '안 물러서', '이 공은 내 거야', '증명할게요', '끝까지 간다', '기다린 순간이야', '겁 안 나요', '다시 시작이다', '맡겨 주세요', '높이 간다!', '숨지 않을래'];
  const any = (R, a) => a[Math.floor(R() * a.length)];
  const kind = pos => pos === 'MB2' ? 'MB' : pos; // 두 번째 미들(MB2)은 편성의 자리 이름일 뿐, 선수의 포지션은 미들이다
  const same = (a, b) => kind(a) === kind(b) || (/^OH/.test(a) && /^OH/.test(b)); // 아웃사이드 둘은 같은 자리로 본다

  // taken: 이미 있는 선수들(이름·번호·생김새가 겹치지 않게). opt: { pos, from, id, h }
  function make(R, taken = [], opt = {}) {
    const pos = kind(opt.pos) || any(R, ['S', 'OH', 'OH2', 'MB', 'OP', 'L']), from = opt.from || any(R, ['school', 'school', 'work', 'pro']), h = opt.h || G.LOOKS.height(R, pos), [lo, hi] = G.LOOKS.HEIGHT[pos], tall = (h - (lo + hi) / 2) / ((hi - lo) / 2);
    const b = BASE[pos], total = b.reduce((x, y) => x + y) + FROM[from].add * (pos === 'L' ? .5 : 1) + Math.round((R() - .5) * 6);
    let v = b.map(x => x + (R() - .5) * 12);
    // 크면 블로킹·공격이 오르고 리시브·토스가 내린다. 합은 그대로. 리베로는 키의 영향이 없다
    if (pos !== 'L') v = v.map((x, i) => x + [0, -2.5, -1, 1.5, 2][i] * tall);
    const d = (total - v.reduce((x, y) => x + y)) / 5; v = v.map(x => Math.round(Math.max(12, x + d))); const rest = total - v.reduce((x, y) => x + y); v[pos === 'L' ? 1 : pos === 'S' ? 2 : 3] += rest;
    // 이야기 선수의 이름은 비워 둔다
    let name; do name = any(R, SUR) + any(R, GIVEN); while (taken.some(p => p.name === name) || G.STARS?.ALL.some(p => p.name === name) || G.DATA.home.players.some(p => p.name === name) || G.RIVALS?.names.has(name)); let no; do no = 1 + Math.floor(R() * (taken.length < 15 ? 20 : taken.length < 80 ? 99 : 999)); while (taken.some(p => p.no === no));
    const p = { id: opt.id || 'r' + Math.floor(R() * 1e9).toString(36), name, pos, no, from: any(R, FROM[from].text) }; KEYS.forEach((k, i) => { p[k] = v[i]; });
    const pot = rollPot(R, from); if (FROM[from].add > 6) for (const k of KEYS) p[k] = Math.min(p[k], limit({ pot }) + (from === 'free' ? 9 : 0)); // 제 한계는 넘지 못한다. 프로에서 뛰던 선수만 한계를 조금 넘어선 채로 온다
    return Object.assign(p, { pot, h, look: G.LOOKS.make(R, taken.map(q => q.look)), line: any(R, LINE) });
  }
  // 그 자리에 세웠을 때의 모습. 낯선 자리면 능력치가 12% 내려간다
  const OFF = .88;
  const play = (p, pos) => { pos = kind(pos); const q = { ...p, pos, main: p.main || p.pos }; if (!same(q.main, pos)) for (const k of KEYS) q[k] = Math.round(p[k] * OFF); return q; };
  const rate = (p, pos = p.pos) => { const q = play(p, pos); return Object.entries(NEED[kind(pos)]).reduce((s, [k, w]) => s + q[k] * w, 0); };
  // ---------- 성장 ----------
  // 한 경기에 오르는 능력치 합. 등급이 하나 오를 때마다 22% 빨라진다(SS는 E의 약 11배)
  const speed = p => .5 * 1.22 ** ((p.pot - 37) / 5);
  // 능력치 하나가 오를 수 있는 한계. E 약 63, B 약 81, S 약 93, SS 약 99
  const limit = p => Math.min(99, Math.round(62 + (p.pot - 35) * .6));
  const PACE = ['아주 느림', '느림', '보통', '빠름', '아주 빠름', '폭발적'], pace = p => PACE[p.pot < 45 ? 0 : p.pot < 55 ? 1 : p.pot < 65 ? 2 : p.pot < 75 ? 3 : p.pot < 85 ? 4 : 5];
  // ---------- 개화 ---------- 뛰고 훈련한 날(heat)이 쌓이면 개화 직전(bud)이 되고, 피어나면 고유 스킬이 열린다. 한 사람에 한 번. 스킬이 이미 열린 S+와 SS는 없다
  const bud = p => !p.bloom && p.pot < 90 && (p.heat || 0) >= 9 + p.no * 7 % 10 * 2;
  // 등급의 글자는 바뀌지 않고 +만 붙는다(A → A+). 이미 +면 등급은 그대로다. 자리에 가장 중요한 두 능력치는 바로 +3, +2
  function bloom(R, p) {
    const from = grade(p.pot), up = {}; if (!from.endsWith('+') && from !== 'SS') p.pot += 5; p.bloom = true;
    Object.entries(NEED[p.main || p.pos]).sort((a, b) => b[1] - a[1]).slice(0, 2).forEach(([k], i) => { const n = Math.min(3 - i, 99 - p[k]); if (n > 0) { p[k] += n; up[k] = n; } });
    return { from, to: grade(p.pot), up };
  }
  // play: 선발 1, 후보 .5, 최다 득점 1.5. 자리에 중요한 능력치가 주로 오르고, 한계에 가까우면 느려진다. 1이 안 되는 몫은 x에 모아 둔다
  // focus: 훈련으로 집중하는 능력치 목록. 그쪽은 1.5배, 나머지는 .6배
  function grow(R, p, play = 1, focus) {
    const top = limit(p), need = NEED[p.main || p.pos], up = {}; p.x ||= {};
    for (const k of KEYS) {
      const v = (p.x[k] || 0) + speed(p) * play * (focus ? focus.includes(k) ? 1.5 : .6 : 1) * ((need[k] || 0) * .8 + .04) * (.6 + R() * .8) * Math.max(0, Math.min(1, (top - p[k]) / 12)), n = Math.min(Math.floor(v), Math.max(0, top - p[k]));
      p.x[k] = +(v - n).toFixed(3); if (n) { p[k] += n; up[k] = n; }
    }
    return up;
  }
  G.PLAYERS = { kind, bud, bloom, KEYS, STAT, GRADE, ODDS, odds, NEED, FROM, grade, rollPot, make, play, rate, same, speed, limit, pace, grow };
})(globalThis);
