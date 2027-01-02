// 리그 네 단계와 시즌: 여섯 팀과 겨뤄 2위 안에 들면 결승 한 경기, 우승하면 다음 리그가 열린다. 강등은 없다. 순위, 인기와 관중, 결말. 저장되는 값 s만 다루고 화면 코드는 없다
(function (G) {
  // teams: 만나는 순서, games: 정규 경기 수, up: 상대가 강해지는 정도, cap: 가장 많이 들어오는 관중, base: 인기가 없을 때 찬 정도, loud: 함성 크기. open: 리그가 열릴 때 글, win: 우승했을 때 글
  const LEAGUES = [
    { name: '동네 리그', short: '동네', teams: ['t0', 'a1', 'a2', 'a3', 'a4', 't1'], games: 6, up: -.3, cap: 160, base: .22, loud: .4,
      open: '체육관이 곧 문을 닫는다. 동네 리그 우승컵을 가져오면 구청도 생각을 바꾸겠다고 했다.', win: '구청 직원이 우승컵을 한참 들여다보더니 철거 서류를 도로 가방에 넣었다. 체육관 불은 내년에도 켜진다.' },
    { name: '실업 리그', short: '실업', teams: ['b1', 't3', 'b2', 'b3', 'b4', 't2'], games: 6, up: .8, cap: 420, base: .24, loud: .55,
      open: '실업 리그에서 초대장이 왔다. 이제 상대는 배구로 월급을 받는 사람들이다.', win: '이름도 없던 동네 팀이 실업 리그 맨 위에 섰다. 기자가 처음으로 선수들 이름을 하나하나 받아 적었다.' },
    { name: '도전컵', short: '도전컵', teams: ['c1', 'c2', 'b4', 'c3', 't2', 'c4'], games: 6, up: 1.8, cap: 760, base: .3, loud: .75,
      open: '프로 2군과 실업 강호가 모이는 도전컵. 여기서 우승하면 프로 연맹이 우리를 받아 줄지 투표한다.', win: '연맹 회의실에서 손이 하나둘 올라갔다. 돈이 아니라 실력으로 프로의 문을 연 첫 팀이 되었다.' },
    { name: '프로 리그', short: '프로', teams: ['d1', 'd2', 'd3', 't4', 'd4', 't5'], games: 12, up: 2.2, cap: 1180, base: .34, loud: 1,
      open: '드디어 프로 리그. 문 닫을 뻔한 체육관의 이름이 전광판에 뜬다. 남은 우승컵은 하나다.', win: '문 닫을 뻔한 동네 체육관에서 시작한 팀이 가장 높은 곳에 섰다. 아무도 부르지 않던 이름들이 오늘은 체육관에 울려 퍼진다.' }
  ];
  const LAST = LEAGUES.length - 1, league = s => LEAGUES[s.lv], teams = s => league(s).teams.map(team), team = id => G.RIVALS.LIST.find(t => t.id === id);
  const PAIRS = []; for (let r = 0; r < 5; r++) PAIRS.push([5, r], [(r + 1) % 5, (r + 4) % 5], [(r + 2) % 5, (r + 3) % 5]); // 모든 팀의 경기 수가 고르게 늘어나는 순서
  // lv: 리그, at: 이 리그에 몇 번째로 나왔는지, soft: 우승하지 못하고 다시 나온 횟수, t: 팀마다 [승, 패, 득실], pts: 우리 선수별 득점
  const fresh = (no, lv = 0, at = 1, soft = 0) => ({ no, lv, at, soft, g: 0, t: Object.fromEntries(['us', ...LEAGUES[lv].teams].map(k => [k, [0, 0, 0]])), final: null, over: null, pts: {}, bloom: 0, sign: 0, top: 0 });
  const next = s => s.over === 1 && s.lv < LAST ? fresh(s.no + 1, s.lv + 1) : fresh(s.no + 1, s.lv, s.at + 1, s.over === 1 ? 0 : s.soft + 1);
  // 상대가 얼마나 강해지는지: 리그마다 다르고, 프로 리그는 두 번째 바퀴에 조금 더 강하다. 다시 도전하면 조금 약해진다
  const hard = s => league(s).up + Math.min(1, Math.floor(s.g / 6)) * (s.lv === LAST ? .4 : 0) - Math.min(s.soft, 6) * .4;
  const add = (s, win, lose, d) => { const a = s.t[win], b = s.t[lose]; a[0]++; a[2] += d; b[1]++; b[2] -= d; };
  const foe = s => s.final ? team(s.final) : teams(s)[s.g % 6];
  const table = s => Object.entries(s.t).map(([id, [w, l, d]]) => { const t = team(id) || G.DATA.home; return { id, name: t.name, color: t.color, w, l, d }; }).sort((a, b) => b.w - a.w || b.d - a.d || (b.id === 'us') - (a.id === 'us'));
  const rank = s => table(s).findIndex(t => t.id === 'us') + 1;
  // 우리 경기 결과를 넣으면 다른 팀들의 그날 경기도 함께 진행된다(한 바퀴 여섯 날에 열다섯 경기)
  function play(s, R, win, diff = 2) {
    const t = foe(s).id, L = teams(s); if (s.final) { s.over = win ? 1 : 2; return; }
    add(s, win ? 'us' : t, win ? t : 'us', diff); const d = s.g % 6, from = Math.floor(d * 2.5), to = Math.floor((d + 1) * 2.5);
    for (const [i, j] of PAIRS.slice(from, to)) { const a = L[i], b = L[j], x = R() < .5 + (a.edge - b.edge) * .08; add(s, x ? a.id : b.id, x ? b.id : a.id, 2 + Math.floor(R() * 4)); }
    if (++s.g >= league(s).games) { const r = rank(s); if (r <= 2) s.final = table(s).find(x => x.id !== 'us').id; else s.over = r; }
  }
  // 인기(0~1): 이기면 오르고 지면 조금 내린다. 연승과 접전 승리는 더 오른다
  const fans = (fan, win, diff, streak) => Math.max(0, Math.min(1, fan + (win ? .055 + (streak >= 2 ? .02 : 0) + (diff <= 2 ? .015 : 0) : -.02)));
  const crowd = (s, fan) => { const l = league(s), b = s.final ? .9 : l.base, fill = b + (.92 - b) * fan * (s.final ? 1 : .75); return { fill, fan, loud: fill * l.loud, n: Math.round(fill * l.cap + (s.g * 37 + s.no * 11) % 9) }; };
  const END = { 2: ['준우승', '마지막 한 걸음이 모자랐다. 그래도 관중은 자리를 뜨지 않고 끝까지 이름을 불러 주었다.'], 3: ['아쉬운 시즌', '결승 문턱에서 멈췄다. 이제 상대 팀들이 우리 경기를 녹화해 간다.'], 5: ['첫걸음', '순위표 아래쪽이지만 떠난 사람은 없다. 내일도 체육관 불은 켜진다.'] };
  const ending = s => s.over === 1 ? [`${league(s).name} 우승`, league(s).win] : END[s.over >= 5 ? 5 : s.over === 4 ? 3 : s.over];
  // 감독 직함: 리그를 따라 오르고, 프로 리그에서 우승하면 챔피언
  const title = (lv, champ) => `${champ ? '챔피언' : ['동네', '실업', '도전자', '프로'][lv]} 감독`;
  // 몇 점을 먼저 내면 이기는지: 짧은 경기는 6점(결승만 8점), 정식 경기는 늘 15점
  const goal = (s, long) => long ? 15 : s.final ? 8 : 6;
  G.SEASON = { goal, title, LEAGUES, LAST, league, next, hard, fresh, foe, table, rank, play, fans, crowd, ending };
})(globalThis);
