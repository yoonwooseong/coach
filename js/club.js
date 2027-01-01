// 우리 팀의 이름, 색, 유니폼 무늬. 고르면 DATA.home과 화면 색이 함께 바뀐다. 화면 코드 없음
(function (G) {
  // main 유니폼, bar 점수판과 화면 바탕(흰 글씨가 읽히게 조금 어둡다), dark 바지와 줄
  const COLORS = [
    { name: '빨강', main: '#ff3d61', bar: '#e5264b', dark: '#9b1a3a' }, { name: '주황', main: '#ff8124', bar: '#cf5a0c', dark: '#8a3606' }, { name: '분홍', main: '#ff6fb0', bar: '#cc3a80', dark: '#8c1f55' }, { name: '보라', main: '#9a5cf0', bar: '#7540c4', dark: '#472283' },
    { name: '파랑', main: '#3f8ef5', bar: '#2468cf', dark: '#153f86' }, { name: '하늘', main: '#36bfe0', bar: '#11809c', dark: '#084f62' }, { name: '초록', main: '#2fb467', bar: '#1a7f45', dark: '#0c4c28' }, { name: '검정', main: '#3b424d', bar: '#2c323b', dark: '#14181d' }
  ];
  const PATTERNS = ['민무늬', '세로줄', '사선', '반반'], FIRST = { name: '원석 배구단', color: 0, pat: 0 };
  let now = { ...FIRST };
  const clean = (s, n) => String(s ?? '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  function set(c) { now = { name: clean(c?.name, 7) || FIRST.name, color: COLORS[c?.color] ? +c.color : 0, pat: PATTERNS[c?.pat] ? +c.pat : 0 }; const k = COLORS[now.color]; Object.assign(G.DATA.home, { name: now.name, color: k.bar, dark: k.dark }); return now; }
  // 리베로는 눈에 띄게 다른 색을 입는다
  const kit = libero => { const k = COLORS[now.color]; return libero ? now.color === 1 ? { main: '#f4f6fa', dark: k.dark, line: k.dark } : { main: '#ffd23f', dark: k.dark, line: k.dark } : { main: k.main, dark: k.dark, line: '#ffffff', pat: now.pat }; };
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), far = (a, b) => { const [p, q] = [rgb(a), rgb(b)], m = (p[0] + q[0]) / 2; return Math.sqrt((2 + m / 256) * (p[0] - q[0]) ** 2 + 4 * (p[1] - q[1]) ** 2 + (2 + (255 - m) / 256) * (p[2] - q[2]) ** 2); };
  // 색이 비슷한 상대는 흰 원정 유니폼을 입고 나온다
  const clash = c => Math.min(far(c, COLORS[now.color].main), far(c, COLORS[now.color].bar)) < 130;
  function away(t) { if (!clash(t.color)) return t; const dark = [t.dark, '#4b5563', '#a8480f', '#0c6e50'].find(c => !clash(c)); return { ...t, color: dark, dark, players: t.players.map(p => ({ ...p, kit: p.pos === 'L' ? { main: dark, dark, line: '#ffffff' } : { main: '#f4f6fa', dark, line: dark } })) }; }
  G.CLUB = { COLORS, PATTERNS, FIRST, set, get: () => ({ ...now }), kit, clash, away, clean, sig: () => now.color || now.pat ? `c${now.color}${now.pat}` : '' };
})(globalThis);
