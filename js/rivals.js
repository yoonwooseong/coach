// 상대 팀 스물두 곳. 어느 리그에 나오는지는 season.js의 LEAGUES가 정한다(t0~t5는 처음부터 있던 팀). 팀마다 버릇이 하나씩 있고, 세기는 날짜와 우리 팀에 맞춰 정한다. 모두 지어낸 팀이다. 화면 코드 없음
(function (G) {
  const P = G.PLAYERS, KEYS = P.KEYS, SLOT = ['S', 'OH', 'OH2', 'MB', 'OP', 'L'];
  // habit: 대기실과 경기 시작 때 보이는 한 줄. style: engine.js가 읽는 버릇(lane 공격 방향 가중치, aim 손끝 노림, tip 페인트, power 강한 서브 확률). edge: 우리 팀보다 얼마나 강한지
  const LIST = [
    { id: 't0', tier: '고교', name: '청림여고', color: '#2f7de1', dark: '#174a94', ace: 'OH', habit: '왼쪽 공격이 많다', style: { lane: { left: 2.2 } }, edge: .5 },
    { id: 't1', tier: '고교', name: '솔빛여고', color: '#16864f', dark: '#0b4d2d', ace: 'MB', habit: '가운데 속공이 빠르다', style: { lane: { mid: 2.4 } }, edge: 1.2, line: '눈 깜짝할 새야' },
    { id: 't2', tier: '실업', name: '한울제지', color: '#7a4fd0', dark: '#452a80', ace: 'OP', habit: '손끝을 자주 노린다', style: { aim: .36, lane: { right: 1.4 } }, edge: 3.4, line: '손, 조심해' },
    { id: 't3', tier: '실업', name: '두레식품', color: '#b4560f', dark: '#6e3208', ace: 'OH2', habit: '페인트를 자주 넣는다', style: { tip: 3.2 }, edge: 1.5, line: '거기 비었네' },
    { id: 't4', tier: '프로', name: '새벽은행', color: '#24418f', dark: '#142656', ace: 'S', habit: '서브가 강하고 거칠다', style: { power: .8 }, edge: 3, line: '받을 수 있으면 받아 봐' },
    { id: 't5', tier: '프로', name: '천둥전자', color: '#3d4650', dark: '#1e242b', ace: 'OP', habit: '오른쪽에 몰아준다', style: { lane: { right: 2.6 } }, edge: 3.4, line: '내가 끝낸다' },
    // 동네 리그
    { id: 'a1', tier: '동네', name: '은행나무클럽', color: '#b98a00', dark: '#6b5000', ace: 'S', habit: '페인트를 자주 넣는다', style: { tip: 2.6 }, edge: .3, line: '살살 놓으면 되지' },
    { id: 'a2', tier: '동네', name: '수요배구회', color: '#0f8a8a', dark: '#075252', ace: 'OP', habit: '오른쪽에 몰아준다', style: { lane: { right: 2.2 } }, edge: .7, line: '수요일마다 연습했어' },
    { id: 'a3', tier: '동네', name: '새벽시장팀', color: '#4a6fb5', dark: '#2a4274', ace: 'OH2', habit: '서브가 강하고 거칠다', style: { power: .7 }, edge: 1, line: '상자 나르던 팔이야' },
    { id: 'a4', tier: '동네', name: '느티나무회', color: '#5f7d2b', dark: '#37490f', ace: 'OH', habit: '손끝을 자주 노린다', style: { aim: .3 }, edge: 1.2, line: '요령이지, 요령' },
    // 실업 리그
    { id: 'b1', tier: '실업', name: '여울군청', color: '#2b8fb0', dark: '#155468', ace: 'MB', habit: '가운데 속공이 빠르다', style: { lane: { mid: 2.2 } }, edge: 1.2, line: '민원 처리하듯 빠르게' },
    { id: 'b2', tier: '실업', name: '다솜타월', color: '#8a5a9e', dark: '#50305f', ace: 'OP', habit: '오른쪽에 몰아준다', style: { lane: { right: 2.3 } }, edge: 1.9, line: '땀은 우리가 닦아 줄게' },
    { id: 'b3', tier: '실업', name: '마중물상사', color: '#3b7a57', dark: '#1f4632', ace: 'S', habit: '서브가 강하고 거칠다', style: { power: .75 }, edge: 2.3, line: '첫 공부터 간다' },
    { id: 'b4', tier: '실업', name: '해밀시청', color: '#1f5fbf', dark: '#103a7a', ace: 'OH', habit: '왼쪽 공격이 많다', style: { lane: { left: 2.3 } }, edge: 2.8, line: '비 온 뒤가 진짜지' },
    // 프로 리그
    { id: 'd1', tier: '프로', name: '구름항공', color: '#3f9bd8', dark: '#1c5a86', ace: 'MB', habit: '가운데 속공이 빠르다', style: { lane: { mid: 2.4 } }, edge: 1.4, line: '이륙한다' },
    { id: 'd2', tier: '프로', name: '너울해운', color: '#0e7c86', dark: '#06484e', ace: 'OH', habit: '왼쪽 공격이 많다', style: { lane: { left: 2.4 } }, edge: 2, line: '큰 파도가 온다' },
    { id: 'd3', tier: '프로', name: '달무리화장품', color: '#a0468c', dark: '#5f2453', ace: 'OH2', habit: '손끝을 자주 노린다', style: { aim: .36 }, edge: 2.4, line: '곱게 끝내 줄게' },
    { id: 'd4', tier: '프로', name: '한여름음료', color: '#3a9a4a', dark: '#1e5a29', ace: 'S', habit: '페인트를 자주 넣는다', style: { tip: 3 }, edge: 2.7, line: '시원하게 속았지' }
  ];
  // 도전컵에 나오는 프로 2군: 이름, 색, 버릇은 1군과 같고 선수는 다르다
  for (const [id, of, edge, line] of [['c1', 'd1', 1, '1군이 보고 있어'], ['c2', 'd2', 1.5, '올라갈 사람은 나야'], ['c3', 't4', 2.4, '여기서 지면 끝이야'], ['c4', 't5', 2.9, '다음 시즌엔 1군이다']]) { const t = LIST.find(t => t.id === of); LIST.push({ ...t, id, tier: '2군', name: t.name + ' 2군', edge, line }); }
  const names = new Set();
  LIST.forEach((t, i) => {
    const kit = { main: t.color, dark: t.dark, line: '#ffffff' }, lib = { main: '#f4f6fa', dark: t.dark, line: t.dark };
    if (!i) t.base = G.DATA.away.players; else {
      const R = G.ENGINE.rng(5000 + i * 131); t.base = [];
      for (const pos of SLOT) { let p; do p = P.make(R, [...G.DATA.home.players, ...t.base], { pos, from: { 고교: 'school', 동네: 'school', 실업: 'work', '2군': 'work', 프로: 'pro' }[t.tier], id: t.id + pos }); while (names.has(p.name)); if (pos === t.ace) p.line = t.line; t.base.push(p); }
    }
    for (const p of t.base) names.add(p.name); t.kit = p => p.pos === 'L' ? lib : kit;
  });
  // 두 번째 미들. 먼저 만든 선수들이 바뀌지 않게 따로 뽑아 맨 끝에 둔다
  LIST.forEach((t, i) => { const R = G.ENGINE.rng(90000 + i * 131); let p; do p = P.make(R, [...G.DATA.home.players, ...t.base], { pos: 'MB', from: { 고교: 'school', 동네: 'school', 실업: 'work', '2군': 'work', 프로: 'pro' }[t.tier], id: t.id + 'MB2' }); while (names.has(p.name)); names.add(p.name); t.base = [...t.base, p]; });
  // 자리에서의 실력이 level이 되게 능력치를 통째로 올리거나 내린다. 에이스는 조금 더 강하다
  const build = (t, level) => { const all = t.base.map((p, i) => { const d = level + (p.pos === t.ace && i < 6 ? 3 : -.6) - P.rate(p), q = { ...p, kit: t.kit(p) }; for (const k of KEYS) q[k] = Math.round(Math.max(12, Math.min(97, p[k] + d))); return q; }); return { ...t, level, players: all.slice(0, 6), mid: all[6] }; }; // mid: 번갈아 뛰는 미들
  // 위 리그로 갈수록 더 강해진다. 우리가 자란 만큼의 60%쯤 따라오므로 키운 보람은 남는다
  // day: 날짜, lap: 리그가 주는 어려움(SEASON.hard), us: 선발 평균 실력, skills: 스킬이 열린 선발 수, slump: 연달아 진 횟수(질수록 조금 약해진다), final: 결승
  const START = 58.8;
  const level = (t, { day = 1, lap = 0, us = START, skills = 0, slump = 0, final = false } = {}) => Math.max(50, (START + Math.min(day - 1, 30) * .9) * .4 + (us + skills * 2.5) * .6 + t.edge + lap * 3.2 + (final ? -1 : 0) - Math.min(slump, 3) * 1.3);
  // 능력치는 97에서 막히므로, 올리지 못한 만큼은 팀 전체의 힘(form)으로 준다. 안 그러면 뒤로 갈수록 상대가 더 강해지지 않는다
  const make = (t, o) => { const q = build(t, level(t, o)); q.form = Math.max(0, q.level - q.players.reduce((n, p) => n + P.rate(p), 0) / 6); return q; };
  G.RIVALS = { LIST, names, level, build, make };
})(globalThis);
