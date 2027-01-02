// 자동 진행: 힌트를 읽고 고르지만 가끔만 엉뚱한 선택을 한다. 직접 하는 것보다 아주 조금 덜 이긴다(tests/auto.test.js). 화면 코드 없음
(function (G) {
  const LANE = { 왼쪽: 'left', 가운데: 'mid', 오른쪽: 'right', 후위: 'mid' }, SHARP = .85; // SHARP: 힌트대로 고르는 비율
  function pick(c, R = Math.random) {
    const on = c.options.filter(o => !o.off), ids = on.map(o => o.id), any = () => ids[Math.floor(R() * ids.length)], h = c.hint || '', lane = LANE[Object.keys(LANE).find(k => h.includes(k))], by = f => on.slice().sort(f)[0].id;
    if (ids.includes('skill')) return 'skill'; // 고유 스킬은 아끼지 않는다
    if (c.kind === 'serve') return R() < .8 ? 'safe' : any();
    if (c.kind === 'sub') return h.includes('살아') ? 'trust' : ids.find(x => x !== 'trust') || 'trust';
    if (R() > SHARP) return any();
    if (c.kind === 'zone') return by((a, b) => a.num - b.num);
    if (c.kind === 'block') return h.includes('손끝') && ids.includes('pull') ? 'pull' : lane || any();
    if (c.kind === 'toss' && ids.includes('zero') && lane !== 'right') return 'zero';
    if (c.kind === 'toss') { const o = on.filter(x => !x.small && x.id !== lane && x.id !== 'back'); return o.length ? o[Math.floor(R() * o.length)].id : any(); }
    if (c.kind === 'shot') return h.includes('대각선') ? 'line' : 'cross';
    return any();
  }
  G.COACH = { pick };
})(globalThis);
