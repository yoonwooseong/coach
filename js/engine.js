(function (G) {
  const D = G.DATA;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 받침에 맞는 조사: J('가운데','을','를') → 가운데를. '으로'는 받침이 없을 때 '로'
  const J = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? a : b);
  const LANES = ['left', 'mid', 'right', 'back'];
  const HITTER = { left: 'OH', mid: 'MB', right: 'OP', back: 'OH2' };
  const ZONE = { left: 'OH', mid: 'L', right: 'OH2' };
  const SURE = ['smash', 'wipe', 'feather'], FREE = { magic: .3, quick: .4, pipe: .42 }; // SURE: 거의 막을 수 없는 공격 스킬. FREE: 블록을 없애는 토스 스킬과 공격에 더하는 확률
  const SHOT = {
    cross: { name: '대각선 강타', err: .05, blk: .17 },
    line: { name: '직선 강타', err: .09, blk: .13 },
    tool: { name: '블록 쳐내기', err: .09, blk: .04 },
    tip: { name: '페인트', err: .03, blk: .03 },
    recycle: { name: '리바운드', err: .03, blk: 0 }
  };
  const KEY = { S: ['st', '토스'], OH: ['sp', '공격'], OH2: ['rc', '리시브'], MB: ['bl', '블로킹'], OP: ['sp', '공격'], L: ['rc', '리시브'] };
  const SHIFT = 3; // 미들이 교대하는 간격(점)
  // 정식 경기(opt.rot): 일곱 명이 로테이션을 돈다. 1번 자리(서브)부터 시계 방향으로 돌아오는 순서. 세터와 아포짓, 아웃사이드끼리, 미들끼리 마주 본다
  const ROT = ['S', 'OH', 'MB', 'OP', 'OH2', 'MB2'];
  const ORDER = ['OH', 'S', 'OH2', 'MB', 'OP'];

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  function* match(home, away, opt) {
    const R = rng(opt.seed), to = opt.to || 6, T = [{ ...home, players: home.players.slice() }, { ...away }]; // mid: 쉬고 있는 미들(없으면 교대하지 않는다)
    const Y = away.style || {}; // 상대 팀의 버릇(rivals.js)
    const M = { score: [0, 0], serve: R() < .5 ? 0 : 1, mom: 0, eye: opt.rot ? 6 : 3, turn: [0, 0], hist: { left: 0, mid: 0, right: 0, back: 0 }, miss: {}, mod: {}, asked: [], rally: 0, dump: 0, zero: 0, used: {} };
    let focus = false; // 감독의 눈을 쓴 직후의 공격·수비는 집중 보너스를 받는다
    // 정식 경기의 자리. at[팀]은 지금 그 일을 맡은 선수: OH 앞줄 아웃사이드, OH2 뒷줄 아웃사이드, MB 앞줄 미들, L 리베로(뒷줄 미들이 서브할 때는 그 미들), FR·BR 오른쪽 앞·뒤
    const rot = !!(opt.rot && home.mid && away.mid), base = rot && T.map(t => ({ ...Object.fromEntries(t.players.map(p => [p.pos, p])), MB2: t.mid })), at = [null, null], turned = [0, 0];
    function place(s) {
      const b = base[s], spot = i => ROT[(i + turned[s]) % 6], up = k => [1, 2, 3].some(i => spot(i) === k), rest = up('MB') ? 'MB2' : 'MB', sv = M.serve === s && spot(0) === rest;
      at[s] = { S: b.S, OH: up('OH') ? b.OH : b.OH2, OH2: up('OH') ? b.OH2 : b.OH, MB: up('MB') ? b.MB : b.MB2, OP: b.OP, L: sv ? b[rest] : b.L, FR: up('OP') ? b.OP : b.S, BR: up('OP') ? b.S : b.OP };
      const was = T[s].mid, now = sv ? b.L : b[rest]; T[s].players = ['S', 'OH', 'OH2', 'MB', 'OP', 'L'].map(k => at[s][k]); T[s].mid = now; return was === now ? null : { side: s, in: was, out: now };
    }
    // 코트 위 자리 그대로: 윗줄 4·3·2번, 아랫줄 5·6·1번
    const grid = s => [3, 2, 1, 4, 5, 0].map(i => { const k = ROT[(i + turned[s]) % 6], p = base[s][k]; return T[s].players.includes(p) ? p : base[s].L; });
    const by = (s, pos) => rot ? at[s][pos] : T[s].players.find(p => p.pos === ({ FR: 'OP', BR: 'S' }[pos] || pos));
    const server = s => rot ? base[s][ROT[turned[s] % 6]] : by(s, ORDER[M.turn[s] % 5]), deep = s => rot && at[s].BR === at[s].OP; // deep: 아포짓이 뒷줄이라 오른쪽 공격이 후위 공격이 된다
    if (rot) { place(0); place(1); }
    // 기세: 연속 득점한 팀의 능력치를 조금 올린다
    const FLOW = rot ? .5 : 1.2; // 정식 경기는 길어서 기세까지 크면 한쪽으로 쏠린다
    const val = (s, p, k) => p[k] + (s === 0 ? M.mom : -M.mom) * FLOW + (M.mod[p.id] || 0) + (T[s].form || 0);
    const wpick = w => { const ks = Object.keys(w); let t = R() * ks.reduce((n, k) => n + w[k], 0);
      for (const k of ks) if ((t -= w[k]) <= 0) return k; return ks[ks.length - 1]; };
    // 힌트는 가끔 틀린다. 감독의 눈을 쓰면 사실만 보여 준다.
    const guess = (truth, all, sure) => R() < sure ? truth : all[Math.floor(R() * all.length)];

    function* ask(c) {
      for (;;) {
        c.t = 'choice'; c.eye = M.eye;
        const a = yield c;
        if (a === 'eye' && M.eye > 0 && !c.seen) { M.eye--; c.seen = true; focus = true; c.hint = c.truth; continue; }
        if (c.options.some(o => o.id === a && !o.off)) return a;
      }
    }
    // 고유 스킬(skills.js): 한 사람이 한 경기에 한 번(정식 경기는 10점부터 한 번 더), 승부가 무르익은 뒤(어느 팀이든 4점부터). 작은 칸에 고급 기술 대신 나온다
    const SKILL_AT = 4, skilled = (type, ...ps) => Math.max(...M.score) < SKILL_AT && type[0] !== 'ace' ? null : ps.filter(p => type.includes(p.skill?.type) && (M.used[p.id] || 0) < (rot && Math.max(...M.score) >= 10 ? 2 : 1)).sort((a, b) => b.pot - a.pot)[0] || null;
    const best = (...l) => l.filter(Boolean).sort((a, b) => b.pot - a.pot)[0] || null; // 스킬은 그 일을 실제로 하는 자리의 선수만 쓴다(낯선 자리에 세운 선수 때문에 경기가 멈춘 적이 있다)
    const small = (p, other) => p ? [{ id: 'skill', name: p.skill.name, sub: p.skill.sub, small: true, skill: true }] : other ? [{ ...other, small: true }] : [];
    const cast = p => { M.used[p.id] = (M.used[p.id] || 0) + 1; return { t: 'skill', side: 0, who: p, name: p.skill.name, type: p.skill.type }; };
    const grade = q => q > .62 ? 'A' : q > .34 ? 'B' : 'C';

    yield { t: 'start', to, habit: away.habit, form: home.form || 0, score: M.score.slice(), serve: M.serve, next: server(M.serve), final: !!opt.final, at: rot ? at.slice() : null, grid: rot ? grid(0) : null };
    const done = () => (M.score[0] >= to || M.score[1] >= to) && Math.abs(M.score[0] - M.score[1]) >= 2;
    while (!done()) {
      const win = yield* rally(M.serve);
      M.score[win.side]++;
      M.mom = win.side === 0 ? Math.min(4, Math.max(0, M.mom) + 1) : Math.max(-4, Math.min(0, M.mom) - 1);
      if (win.side !== M.serve) { M.serve = win.side; M.turn[win.side]++; turned[win.side]++; }
      yield { t: 'point', side: win.side, why: win.why, who: win.who, score: M.score.slice(), mom: M.mom, serve: M.serve, next: server(M.serve) };
      if (win.side === 1) yield* shaken(win.blame);
      // 미들은 둘이 번갈아 뛴다. 세 점이 날 때마다 양 팀이 함께 교대한다
      if (rot) { M.dump = Math.max(0, M.dump - .25); if (!done()) { const was = JSON.stringify(at.map(a => Object.values(a).map(p => p.id))), go = [place(0), place(1)].filter(Boolean); if (go.length || was !== JSON.stringify(at.map(a => Object.values(a).map(p => p.id)))) yield { t: 'rot', go, at: at.slice(), grid: grid(0), serve: M.serve, next: server(M.serve) }; } }
      else if (++M.rally % SHIFT === 0 && !done()) { const go = [0, 1].filter(s => T[s].mid).map(s => { const t = T[s], out = by(s, 'MB'), q = t.mid; t.players = t.players.map(p => p === out ? q : p); t.mid = out; return { side: s, in: q, out }; }); if (go.length) yield { t: 'mid', go, serve: M.serve, next: by(M.serve, ORDER[M.turn[M.serve] % 5]) }; }
    }
    const w = M.score[0] > M.score[1] ? 0 : 1;
    yield { t: 'end', side: w, score: M.score.slice() };
    return w;

    // 같은 선수가 두 번 실점의 원인이 되면 흔들린다. 바꿀지 믿을지 감독에게 한 번 묻는다(한 경기에 두 선수까지)
    function* shaken(p) {
      if (!p || !home.bench || M.asked.length >= (rot ? 4 : 2) || M.asked.includes(p.id) || (M.miss[p.id] = (M.miss[p.id] || 0) + 1) < (rot ? 3 : 2)) return;
      if (M.score[1] >= to && M.score[1] - M.score[0] >= 2) return;
      const bench = home.bench[p.pos].filter(q => !T[0].players.some(x => x.id === q.id) && !M.asked.includes(q.id)).slice(0, 2); if (!bench.length) return;
      M.asked.push(p.id); const back = R() < .5, h = guess(back, [true, false], .5), k = KEY[p.pos];
      const a = yield* ask({ kind: 'sub', who: p, title: `${p.name}, 흔들리고 있다. 어떻게 할까?`, hint: h ? '눈빛은 아직 살아 있는 것 같다' : '어깨가 무거워 보인다', truth: back ? '곧 살아난다! 믿어도 된다' : '오늘은 힘들다. 바꾸는 게 낫다',
        options: [{ id: 'trust', who: p, name: '믿고 맡긴다', sub: '살아나면 더 강해진다' }, ...bench.map(q => ({ id: q.id, who: q, name: `${q.name} 투입`, sub: `${k[1]} ${q[k[0]]} (지금 ${p[k[0]]})` }))] });
      if (a === 'trust') { M.mod[p.id] = back ? 8 : -8; yield { t: 'trust', who: p, ok: back }; return; }
      const q = bench.find(x => x.id === a); M.asked.push(q.id); M.mod[q.id] = 4; // 막 들어온 선수는 힘이 넘친다
      T[0].players = T[0].players.map(x => x === p ? q : x); if (rot) { for (const o of [base[0], at[0]]) for (const k in o) if (o[k] === p) o[k] = q; } yield { t: 'sub', out: p, in: q, players: T[0].players, mid: T[0].mid, serve: M.serve, next: server(M.serve), grid: rot ? grid(0) : null };
    }

    function* rally(s) {
      focus = false;
      const sv = server(s);
      let a = 1 - s, zone, kind, sure = false;
      if (s === 0) {
        zone = yield* ask({ kind: 'zone', who: sv, title: `${sv.name}의 서브, 어디를 노릴까?`,
          hint: '리시브가 약한 선수를 노리면 상대 공격이 단순해진다', seen: true,
          options: ['left', 'mid', 'right'].map(z => { const r = by(1, ZONE[z]);
            return { id: z, name: D.lane[z], sub: `${r.name} · 리시브 ${r.rc}`, who: r, num: r.rc }; }) });
        const star = skilled(['ace'], sv); kind = yield* ask({ kind: 'serve', title: '어떤 서브를 넣을까?', hint: `${sv.name} 서브 ${sv.sv}`, seen: true, options: [
          { id: 'safe', name: '플로터 서브', sub: '거의 빗나가지 않는다' },
          { id: 'power', name: '스파이크 서브', sub: '강하지만 범실 위험' },
          ...small(star, { id: 'short', name: '짧은 서브', sub: '상대 속공을 막는다' })] });
        if (kind === 'skill') { yield cast(star); kind = 'power'; sure = true; }
      } else { zone = wpick({ left: 3, mid: 1, right: 2 }); kind = R() < (Y.power ?? .35) ? 'power' : 'safe'; }
      const err = sure ? .01 : kind === 'power' ? clamp(.22 - (sv.sv - 50) / 250, .08, .3) : kind === 'short' ? .07 : .01;
      const rcv = by(a, ZONE[zone]);
      const out = R() < err;
      let q = clamp(.56 + (val(a, rcv, 'rc') - val(s, sv, 'sv') - (kind === 'power' ? s ? 20 : 29 : 0) - (sure ? 45 : 0)) / 100 + (R() - .5) * .6, 0, sure ? .4 : 1);
      const ace = !out && q < .06;
      yield { t: 'serve', side: s, who: sv, zone, kind, out, ace, target: rcv };
      if (out) return { side: a, why: '서브 범실', who: sv, blame: s === 0 ? sv : null };
      if (ace) return { side: s, why: '서브 에이스', who: sv, blame: s === 1 ? rcv : null };
      let lift = sure ? .3 : 0; // lift: 스킬로 잡은 기회. 이 랠리의 우리 다음 공격이 더 잘 통한다
      let digger = rcv, saved = false, noMid = kind === 'short'; // 짧은 서브는 미들을 앞으로 끌어내 첫 속공을 막는다

      for (;;) {
        const d = 1 - a, g = grade(q), setter = by(a, digger.pos === 'S' ? 'L' : 'S'); // 세터가 받았으면 리베로가 대신 올린다
        yield { t: 'receive', side: a, who: digger, grade: g, sup: saved }; saved = false;
        const open = LANES.filter(l => l !== 'mid' || (g !== 'C' && !noMid)); noMid = false;
        const sq = clamp(q * .55 + val(a, setter, 'st') / 170 + (R() - .5) * .15, 0, 1);
        let lane, shot, blk, cover, aim = false, star = null, zero = false, use = ''; // use: 이번 공격에 쓴 스킬 종류
        if (a === 0) {
          const H = M.hist;
          blk = wpick({ left: 2 + H.left, mid: g === 'C' ? .5 : 1.6 + H.mid, right: 1.8 + H.right });
          const h = guess(blk, ['left', 'mid', 'right'], .48); star = best(skilled(!rot || at[0].FR === setter ? ['magic', 'sneak'] : ['magic'], setter), skilled(['quick'], by(0, HITTER.mid)), skilled(['pipe'], by(0, HITTER.back)));
          lane = yield* ask({ kind: 'toss', title: '누구에게 올릴까?', grade: g,
            hint: `상대 블로커가 ${J(D.lane[h], '을', '를')} 의식하는 것 같다`, truth: `상대 블로커는 ${J(D.lane[blk], '으로', '로')} 뛴다!`,
            options: LANES.map(l => { const p = by(0, HITTER[l]);
              const far = l === 'right' && deep(0); return { id: l, who: p, num: p.sp, tag: l === 'mid' ? '속공' : far ? '오른쪽 뒤' : D.lane[l], name: p.name, sub: `${D.lane[l]}${l === 'mid' ? ' 속공' : l === 'back' ? ' 공격' : ''} · 공격 ${p.sp}`,
                off: !open.includes(l), offWhy: '리시브가 흔들려 속공 불가' }; }).concat(small(star, g === 'A' && setter.pos === 'S' && by(0, 'OP').zero && (!rot || deep(0)) && M.zero < (rot ? 4 : 2) ? { id: 'zero', name: '제로 라이트 백어택', sub: `${by(0, 'OP').name}, 블록보다 먼저` } : g !== 'C' && setter.pos === 'S' && (!rot || at[0].FR === setter) ? { id: 'dump', name: '2단 공격', sub: `${J(setter.name, '이', '가')} 바로 넘긴다` } : null)) });
          if (lane === 'skill' && star.skill.type === 'sneak') {
            // 기습: 거의 그대로 떨어지고, 받아내더라도 상대 공격이 흐트러진다
            yield cast(star); const ok = R() < .86; digger = by(1, ['OH2', 'L', 'OP'][Math.floor(R() * 3)]); yield { t: 'dump', side: 0, who: setter, res: ok ? 'kill' : 'dig', digger, skill: 'sneak' };
            if (ok) return { side: 0, why: setter.skill.name, who: setter };
            q = .1 + R() * .2; lift = .3; a = 1; continue;
          }
          if (lane === 'skill') { yield cast(star); use = star.skill.type; lane = use === 'quick' ? 'mid' : use === 'pipe' ? 'back' : open.slice().sort((x, y) => by(0, HITTER[y]).sp - by(0, HITTER[x]).sp)[0]; }
          if (lane === 'dump') {
            // 세터가 올리는 척 바로 넘긴다. 상대 블로커가 가운데를 보고 있거나 자꾸 쓰면 잘 안 통한다
            const x = R(), ok = clamp(.56 + (val(0, setter, 'st') - 60) / 150 - (blk === 'mid' ? .2 : 0) - M.dump * .2, .1, .8), res = x < .05 ? 'out' : R() < ok ? 'kill' : 'dig'; M.dump++; digger = by(1, ['OH2', 'L', 'OP'][Math.floor(R() * 3)]);
            yield { t: 'dump', side: 0, who: setter, res, digger };
            if (res === 'out') return { side: 1, why: '2단 공격 범실', who: setter, blame: setter };
            if (res === 'kill') return { side: 0, why: '2단 공격', who: setter };
            q = clamp(.35 + R() * .5, 0, 1); a = 1; continue;
          }
          if (lane === 'zero') { zero = true; M.zero++; lane = 'right'; } // 오른쪽 뒷줄에서 블록이 오기 전에 때린다
          for (const l of LANES) H[l] = H[l] * .75 + (l === lane ? 1.3 : 0);
        } else {
          lane = wpick(Object.fromEntries(open.map(l => [l, Math.max(4, by(1, HITTER[l]).sp - T[1].players.reduce((n, p) => n + p.sp, 0) / 6 + 4 + (l === 'mid' && g === 'A' ? 8 : 0)) * (Y.lane?.[l] || 1) * (l === 'right' && deep(1) ? .8 : 1)])));
          aim = R() < (Y.aim ?? .2); const peek = R() < (aim ? .6 : .08); // 상대가 블록 손끝을 노리는지
          star = peek ? null : best(skilled(['wall'], by(0, 'MB')), skilled(['guard'], by(0, 'MB'), by(0, 'L'), by(0, 'OH2')));
          const h = guess(lane, open, g === 'A' ? .35 : g === 'B' ? .45 : .6);
          blk = yield* ask({ kind: 'block', title: '블로킹을 어디로?', hint: `상대 세터가 ${J(D.lane[h], '을', '를')} 힐끗 본다${peek ? ' · 공격수는 손끝을 노리는 듯!' : ''}`,
            truth: `토스는 ${J(D.lane[lane], '으로', '로')} 간다!${aim ? ' 블록 손끝을 노린다!' : ''}`, options: [
              { id: 'left', name: '왼쪽 봉쇄', sub: '두 명이 왼쪽으로' }, { id: 'mid', name: '가운데 봉쇄', sub: '속공·후위 견제' },
              { id: 'right', name: '오른쪽 봉쇄', sub: '두 명이 오른쪽으로' }, { id: 'dig', name: '수비 집중', sub: '블록 대신 받아낸다' },
              ...small(star, { id: 'pull', name: '손 빼기', sub: '손끝 노린 공을 흘린다' })] });
          if (blk === 'skill') { yield cast(star); use = star.skill.type; blk = use === 'wall' ? lane : 'dig'; }
        }
        const hit = by(a, HITTER[lane]);
        const pull = blk === 'pull', far = lane === 'right' && !zero && deep(a); // far: 뒷줄 아포짓의 오른쪽 후위 공격
        let n = FREE[use] || blk === 'dig' ? 0 : zero ? +(blk === 'right') : use === 'wall' ? 2 : pull ? (lane === 'mid' ? 1 : 2) : blk === lane ? 2 : lane === 'mid' ? (g === 'A' ? 0 : 1) : lane === 'back' ? (blk === 'mid' ? 2 : 0) : (R() < .6 ? 1 : 0);
        yield { t: 'set', side: a, who: setter, hitter: hit, lane, n, blk, pull, zero, far };

        cover = wpick({ cross: 3, line: 2, front: 1.6 });
        if (a === 0) {
          const h = guess(cover, ['cross', 'line', 'front'], .45); star = use ? null : skilled(n ? ['smash', 'feather', 'wipe'] : ['smash', 'feather'], hit); // 한 공격에 스킬은 하나
          shot = yield* ask({ kind: 'shot', title: `${hit.name}, 어떻게 때릴까?`, who: hit, lane, n, zero: zero || far,
            hint: `블록 ${n}명 · 수비가 ${D.cover[h]} 쪽에 몰린 듯하다`, truth: `블록 ${n}명 · 수비는 ${J(D.cover[cover], '을', '를')} 지킨다!`, options: [
              { id: 'cross', name: '대각선 강타', sub: '안정적인 정면 승부' }, { id: 'line', name: '직선 강타', sub: '날카롭지만 범실 위험' },
              { id: 'tool', name: '블록 쳐내기', sub: '블록이 많을수록 유리', off: n === 0, offWhy: '블록이 없다' },
              { id: 'tip', name: '페인트', sub: '네트 앞이 비었다면' },
              ...small(star, n ? { id: 'recycle', name: '리바운드', sub: '블록에 맞혀 다시 공격' } : null)] });
          if (shot === 'skill') { yield cast(star); use = star.skill.type; shot = use === 'wipe' ? 'tool' : use === 'feather' ? 'tip' : cover === 'cross' ? 'line' : 'cross'; }
        } else shot = aim && n ? 'tool' : wpick({ cross: 4, line: 2.5, tool: n * .2, tip: Y.tip ?? 1.3 });
        if (shot === 'recycle') {
          // 블록에 살짝 맞혀 되받고 다시 공격한다. 가끔은 그대로 떨어진다
          const ok = R() < .86; yield { t: 'attack', side: 0, who: hit, lane, shot, shotName: SHOT[shot].name, n, zero, far, res: ok ? 'cover' : 'block', digger: by(0, 'L'), blocker: by(1, 'MB') };
          if (!ok) return { side: 1, why: '블로킹', who: by(1, 'MB'), blame: hit };
          q = .5 + R() * .4; digger = by(0, 'L'); continue;
        }
        // 손 빼기: 손끝을 노린 공은 그대로 밖으로 나간다. 다른 공에는 블록이 없는 셈이 된다
        if (pull && shot === 'tool' && R() < .92) { yield { t: 'attack', side: 1, who: hit, lane, shot, shotName: '손 뺐다!', n, res: 'out', pull, far, digger: by(0, 'L'), blocker: by(0, 'MB') }; return { side: 0, why: '손 빼기', who: by(0, 'MB') }; }
        if (pull) n = 0;

        const S = SHOT[shot], sp = val(a, hit, 'sp'), mb = by(d, zero ? 'FR' : 'MB'); // 제로는 미들이 따라오지 못하고 옆 블로커만 뜬다
        const lands = { cross: { left: 'OH2', mid: 'OH', right: 'OH', back: 'OH' }, line: { left: 'L', mid: 'L', right: 'OH2', back: 'L' } };
        digger = by(d, shot === 'tip' ? 'BR' : shot === 'tool' ? 'L' : lands[shot][lane]);
        if (use === 'guard') digger = star; // 스킬을 쓴 선수가 직접 받는다
        const guard = (blk === 'dig' ? .25 : 0) + (focus && a === 1 ? .15 : 0);
        const up = a === 0 ? lift + (FREE[use] || 0) : 0; if (a === 0) lift = lift * .7;
        const sure = SURE.includes(use), pe = sure ? .01 : (S.err + (zero ? .03 : 0) + (1 - sq) * .07) * (up ? .4 : 1);
        // 블로킹은 미들과 그쪽 옆 블로커가 함께 만든다. 못 막아도 손에 맞아 공격이 약해진다
        const side = by(d, lane === 'left' ? 'OH' : 'FR'), wall = val(d, mb, 'bl') * .65 + side.bl * .35 - 58;
        const pb = sure || n === 0 ? 0 : use === 'wall' ? clamp(.6 + wall / 200, .55, .75) : clamp(S.blk * n / 1.4 + (wall + 60 - sp) / 110, .01, .45) * (up ? .4 : 1) + (a === 1 && n === 2 ? .25 : 0); // 감독이 방향을 맞히면 크게 오른다
        const right = { cross: 'cross', line: 'line', tip: 'front' }[shot] === cover;
        let pk;
        if (shot === 'tool') pk = .2 + n * (a ? .13 : .19) + (sp - 55) / 150;
        else if (shot === 'tip') pk = (right ? .14 : a ? .5 : .3) + n * (a ? .05 : .01) - guard * .5;
        else pk = .5 + (sp - val(d, digger, 'rc')) / 160 + (1 - n) * .11 + (sq - .6) * .35 + (right ? -.24 : .1) + (shot === 'line' ? .05 : 0) - (lane === 'back' || far ? .05 : 0) - guard;
        pk += (val(a, setter, 'st') - 62) / 200 - (shot === 'tip' ? 0 : wall * n / 220); // 토스가 좋으면 모든 공격이 더 잘 통한다
        if (focus && a === 0) pk += .18;
        if (zero) pk += .08; if (a === 0) pk += up; if (use === 'wall') pk -= .3; // 벽에 걸린 공은 못 막아도 힘이 빠진다
        if (a === 1) pk += .18; // 슈퍼 디그로 살리는 만큼 상대 공격이 더 잘 통한다
        pk = sure ? clamp(.84 + (sp - 65) / 200, .8, .95) : clamp(pk, .05, .95);
        const x = R();
        let res = x < pe ? 'out' : x < pe + pb ? 'block' : R() < pk ? 'kill' : 'dig';
        if (res === 'block' && use !== 'wall' && R() < .25) res = 'cover';
        // 슈퍼 디그: 상대 공격이 통했어도 우리 수비수가 가끔 몸을 던져 살린다. 리시브가 좋을수록, 수비 집중일수록 잦다
        const sup = res === 'kill' && a === 1 && (use === 'guard' || R() < clamp(.13 + (digger.rc - 50) / 200 + (blk === 'dig' ? .06 : 0), .06, .3));
        if (sup) res = 'dig';
        const mine = sure || use === 'quick' || use === 'pipe'; // 때리는 사람이 쓴 스킬
        yield { t: 'attack', side: a, who: hit, lane, shot, shotName: mine ? hit.skill.name : zero ? '제로 백어택' : S.name, n, res, sup, zero, far, skill: use, digger, blocker: mb,
          focus: a === 0 && !use && (focus || M.mom >= 3 || M.score[0] >= to - 1) };
        focus = false;
        if (res === 'out') return { side: d, why: '공격 범실', who: hit, blame: a === 0 ? hit : null };
        if (res === 'block') return { side: d, why: use === 'wall' ? mb.skill.name : '블로킹', who: mb, blame: a === 0 ? hit : null };
        if (res === 'kill') return { side: a, why: mine ? hit.skill.name : zero ? '제로 백어택' : S.name, who: hit, blame: a === 1 ? digger : null };
        if (res === 'cover') { q = .2 + R() * .35; digger = by(a, 'L'); }
        else { if (use === 'guard' || use === 'wall') lift = .35; if (mine || use === 'magic') lift = .2; q = use === 'guard' ? .85 + R() * .15 : use === 'wall' ? .7 + R() * .3 : sup ? .15 + R() * .35 : clamp(.2 + R() * .55 + (digger.rc - 50) / 150 + guard, 0, 1); saved = sup; a = d; }
      }
    }
  }
  G.ENGINE = { match, rng };
})(globalThis);
