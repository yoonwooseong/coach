{
  const $ = id => document.getElementById(id), D = DATA, Q = new URLSearchParams(location.search), auto = Q.has('auto');
  const opt = { shake: !matchMedia('(prefers-reduced-motion:reduce)').matches, tense: false, sfx: true, bgm: true, auto: false, long: false };
  try { Object.assign(opt, JSON.parse(localStorage.getItem('wonseok.opt') || '{}')); } catch {}
  const save = () => { try { localStorage.setItem('wonseok.opt', JSON.stringify(opt)); } catch {} };
  if (Q.has('seed')) opt.long = Q.has('long'); // 시험용 &long=1
  const SWITCH = ['shake', 'tense', 'sfx', 'bgm', 'long'], apply = () => { SOUND.set({ sfx: opt.sfx, bgm: opt.bgm }); document.querySelectorAll('.mute').forEach(b => { b.classList.toggle('off', !opt.sfx && !opt.bgm); b.setAttribute('aria-pressed', !opt.sfx && !opt.bgm); }); };
  const MUTE = '<button class="mute" aria-label="소리 끄기"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M4 9h4l5-4v14l-5-4H4z"/><path class="w" d="M16 9q2 3 0 6M18.5 6.5q4 5.5 0 11"/><path class="x" d="m16 9 5 6m0-6-5 6"/></svg></button>';
  // 테스트용: ?auto 자동 진행, ?until=shot&nth=2 는 그 선택지에서 멈춤
  let stats, played, seen = 0; const roll = Q.has('seed') ? ENGINE.rng(+Q.get('seed') + 77) : Math.random; // 시드가 있으면 자동 선택도 늘 같다

  // 경기 하나. 포기하면 now가 비고, 그 경기를 진행하던 run()은 다음 단계에서 그만둔다
  let now = null, poke = null; // poke: 지금 떠 있는 선택지를 자동으로 고르기 시작한다
  const pace = () => SCENE.setRate((+Q.get('rate') || 1) * (opt.auto && now ? 1.5 : 1)); // 자동 진행은 조금 빠르게
  // 자동 진행은 동네 리그에서 우승하면 열린다(주소의 시험용 auto와는 다르다)
  const LOCK = '<svg viewBox="0 0 20 22" aria-hidden="true"><path d="M5.5 10V6.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="2" y="9.5" width="16" height="11.5" rx="2.5" fill="currentColor"/></svg>';
  const hands = () => { const b = $('autob'), can = SQUAD.canAuto(); if (!can) opt.auto = false; b.classList.toggle('lock', !can); b.innerHTML = can ? '자동' : LOCK + '자동'; b.classList.toggle('on', opt.auto); b.setAttribute('aria-pressed', opt.auto); $('game').classList.toggle('auto', opt.auto); pace(); };
  function setAuto(on) { opt.auto = on; save(); hands(); if (on) poke?.(); }
  function ask(c) {
    SOUND.play('ask'); SCENE.think(true); if (c.kind === 'zone') SCENE.ready(0, c.who);
    return new Promise(res => {
      const [look, label] = CHOICE.KIND[c.kind]; $('panel').className = 'k-' + look; $('tagk').textContent = label; $('q').textContent = c.title; $('hint').textContent = c.hint; $('hint').className = c.seen && c.truth ? 'truth' : '';
      $('opts').className = 'o-' + c.kind; $('foot').querySelector('.sm')?.remove(); $('opts').innerHTML = '';
      let done = false; const bar = $('timer').firstElementChild;
      const end = (id, b) => { if (done) return; done = true; poke = null; bar.getAnimations().forEach(a => a.cancel()); b?.classList.add('pick'); $('panel').classList.add('idle'); SCENE.think(false); res(id); };
      for (const o of c.options) {
        const b = document.createElement('button'); b.innerHTML = CHOICE.body(c, o); b.dataset.o = o.id;
        b.disabled = !!o.off; b.onclick = () => end(o.id, b); if (o.small) { b.className = o.skill ? 'sm sk' : 'sm'; $('foot').prepend(b); } else $('opts').append(b); // 고급 기술은 아래 작은 칸에 둔다
      }
      const e = $('eye'), can = c.eye > 0 && !c.seen; e.disabled = !can; e.textContent = c.truth && c.seen ? '집중 보너스 적용!' : `감독의 눈 (${c.eye}번)`; e.onclick = () => end('eye');
      const on = c.options.filter(o => !o.off), any = () => end((on.find(o => o.id === Q.get('prefer')) || on[Math.floor(roll() * on.length)]).id); // ?prefer=dump 는 자동 진행에서 그 선택지를 먼저 고른다
      if (opt.tense && !auto) bar.animate([{ width: '100%' }, { width: 0 }], { duration: 6000 }).onfinish = any;
      if (!auto) { poke = () => SCENE.wait(.7).then(() => { if (!done && opt.auto) { const id = COACH.pick(c); end(id, document.querySelector(`#panel [data-o="${id}"]`)); } }); if (opt.auto) poke(); }
      if (auto && c.kind === Q.get('until') && ++seen >= (+Q.get('nth') || 1)) return;
      if (auto) SCENE.wait(.35).then(() => can && roll() < .15 ? end('eye') : any());
    });
  }
  function score(e) { e.score.forEach((n, i) => { $('sc' + i).textContent = n; $('sv' + i).classList.toggle('on', e.serve === i); }); if ('mom' in e) $('mom').firstElementChild.style.width = 50 + e.mom * 12 + '%'; }

  const TR = { attack: '공격 훈련', defense: '수비 훈련', gem: '집중 지도', rest: '휴식' };
  // 경기 도중 오류가 나도 갇히지 않게 감독실로 돌려보낸다(그 경기는 없던 일이 된다)
  async function run() { try { await match(); } catch (e) { now = null; SCENE.pause(false); SCENE.init(); pace(); safeHome(); oops(e); } }
  // 정식 경기에서 우리 로테이션: 윗줄이 앞줄. 서브할 차례인 1번 자리에는 공을 그린다
  function rota(g, sv) { let e = $('rota'); if (!g) { e?.remove(); return; } if (!e) { e = document.createElement('div'); e.id = 'rota'; $('stage').append(e); } e.setAttribute('aria-label', `앞줄 ${g.slice(0, 3).map(p => p.name).join(', ')}`); e.innerHTML = '<small>노란색이 앞줄</small>' + g.map((p, i) => `<i class="${i < 3 ? 'fr' : ''}${i === 5 && sv ? ' sv' : ''}">${p.name.slice(-2)}</i>`).join(''); }
  let goal = 6; // 이번 경기에서 이기는 점수(짧은 경기 6점, 결승 8점, 정식 경기 15점)
  // 지난 경기의 마지막 선택지가 다음 경기 시작에 남지 않게 선택 칸을 비운다
  function blank(them) { $('panel').className = 'idle'; $('tagk').textContent = '준비'; $('q').textContent = '곧 시작합니다'; $('hint').className = ''; $('hint').textContent = `${them.name}: ${them.habit}`; $('opts').className = ''; $('opts').innerHTML = ''; $('foot').querySelector('.sm')?.remove(); $('eye').disabled = true; $('eye').textContent = `감독의 눈 (${opt.long ? 6 : 3}번)`; }
  async function match() {
    if (SQUAD.season().over) return ending();
    if (!auto && !SQUAD.trained()) { const b = SQUAD.train(SQUAD.advise()).find(g => g.bloom); if (b) return bloomed(b, '경기 시작', run); } // 훈련을 고르지 않고 시작하면 추천대로 한다
    hands(); const us = SQUAD.team(), them = foe(); goal = SEASON.goal(SQUAD.season(), opt.long); blank(them); stats = {}; played = []; const go = $('cover').querySelector('.go'); if (go) { go.disabled = true; go.textContent = '입장 중'; } await SCENE.dress(us, them); if (!Q.has('manual')) await Promise.all([...us.players, us.mid].map(p => SCENE.photo(p))).catch(console.error); /* 토스 카드에 쓸 얼굴 */ const cr = SQUAD.crowd(); SOUND.scene('match', cr.loud); SCENE.hall(SQUAD.season().lv); SCENE.crowd(cr.fill, cr.fan, them.color, cheers([...us.players, us.mid]), them.name + ' 필승'); SCENE.rest(false); if (!Q.has('manual') && !$('cover').hidden) await $('cover').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260 }).finished; $('cover').hidden = true; view = ''; SCENE.setShake(opt.shake); $('mom').firstElementChild.style.width = '50%'; brink = $('board').dataset.brink = ''; const me = now = { score: [0, 0] }; hands();
    const it = ENGINE.match(us, them, { seed: Q.has('seed') ? +Q.get('seed') : Date.now(), to: goal, rot: opt.long, final: !!SQUAD.season().final }); let r = it.next();
    while (!r.done) {
      const v = r.value;
      if (v.t === 'choice') { const a = await ask(v); if (now !== me) return; r = it.next(a); continue; }
      if (v.t === 'start' || v.t === 'point') { score(v); me.score = v.score; }
      if (v.t === 'point' && v.side === 0 && SQUAD.get(v.who.id)) stats[v.who.name] = (stats[v.who.name] || 0) + 1;
      if (v.t === 'sub') played.push(v.in.id); if (v.grid !== undefined) rota(v.grid, v.serve === 0);
      await SCENE.play(v); if (now !== me) return; if (v.t === 'point' && await edge(v.score, cr.loud) && now !== me) return; if (v.t === 'end') { now = null; if (v.side === 0 && SQUAD.season().final) { $('panel').className = 'idle'; await SCENE.podium(`${SEASON.league(SQUAD.season()).name} 우승!`, SQUAD.season().lv, Object.entries(stats).sort((a, b) => b[1] - a[1])[0]?.[0]); } pace(); finish(v); if (auto) { console.log('END ' + v.score); return; } } r = it.next();
    }
  }
  // 한 점이면 끝나는 순간을 알린다. 점수가 그대로 이어지면 되풀이하지 않는다
  let brink = '';
  async function edge([a, b], loud) {
    const won = Math.max(a, b) >= goal && Math.abs(a - b) >= 2, last = (x, y) => x + 1 >= goal && x + 1 - y >= 2, k = won ? '' : last(a, b) ? 'us' : last(b, a) ? 'them' : a >= goal - 1 && a === b ? 'deuce' : '', same = k === brink; brink = k;
    $('board').dataset.brink = k; SOUND.scene('match', k ? 1 : loud); if (!k || same) return false; const f = SQUAD.season().final;
    await SCENE.beat(...(k === 'us' ? [f ? '우승까지 한 점!' : '매치 포인트!', '한 점이면 이긴다', '#ffd23f', true] : k === 'them' ? ['벼랑 끝!', '한 점이면 진다', '#9cc8ff'] : ['듀스!', '두 점 앞서야 끝난다', '#ffffff', true])); return true;
  }
  // 멈춤 창: 계속, 자동 진행, 소리, 포기. 바깥을 눌러도 계속한다
  function halt() {
    if (!now || $('game').querySelector('.halt')) return; const bar = $('timer').firstElementChild.getAnimations(); SCENE.pause(true); bar.forEach(a => a.pause());
    const snd = () => opt.sfx || opt.bgm, [a, b] = now.score, d = pop(`<h3>잠깐 멈춤</h3><p class="hs"><b class="num">${a} : ${b}</b></p><button data-h="auto"></button><button data-h="snd"></button><button data-h="quit">포기하고 나가기</button>`, () => { SCENE.pause(false); bar.forEach(a => a.play()); });
    d.classList.add('halt'); const q = k => d.querySelector(`[data-h=${k}]`), show = () => { q('auto').disabled = !SQUAD.canAuto(); q('auto').innerHTML = SQUAD.canAuto() ? `자동 진행 <b>${opt.auto ? '켜짐' : '꺼짐'}</b>` : `${LOCK}자동 진행은 동네 리그 우승 뒤에`; q('snd').innerHTML = `소리 <b>${snd() ? '켜짐' : '꺼짐'}</b>`; }; show(); d.querySelector('.go2').textContent = '계속하기';
    q('auto').onclick = () => { setAuto(!opt.auto); show(); }; q('snd').onclick = () => { opt.sfx = opt.bgm = !snd(); save(); apply(); show(); };
    q('quit').onclick = e => { const t = e.currentTarget; if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = '진 경기가 됩니다. 한 번 더 누르면 포기'; return; } const s = now.score; now = null; poke = null; $('panel').className = 'idle'; SCENE.think(false); d.close(); SCENE.init(); pace(); finish({ side: 1, score: s, quit: true }); };
  }
  // 다른 화면으로 넘어갈 때만 살짝 떠오른다. 같은 화면을 다시 그릴 때는 움직이지 않는다
  let view = ''; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function enter(e) {
    const k = e.querySelector('h2,h1')?.textContent || 'desk', back = k === 'desk'; if (k === view) return; view = k; if (calm || Q.has('manual')) return;
    requestAnimationFrame(() => { if (!e.matches('.blm')) for (const c of e.children) c.animate([{ opacity: 0, translate: back ? '0 -12px' : '0 16px' }, {}], { duration: 230, easing: 'ease-out' }); });
  }
  function cover(html, go) {
    const e = $('cover'); e.hidden = false; e.classList.remove('mg', 'tkp', 'desk', 'blm', 'end', 'champ', 'fin', 'club', 'join', 'first', 'bye'); e.style.background = ''; e.innerHTML = html; enter(e); e.scrollTop = 0; e.querySelector('.go')?.addEventListener('click', go); SCENE.rest(!Q.has('manual'));
    e.querySelectorAll('[data-go]').forEach(b => { b.onclick = { home: safeHome, hello, manage, scout, book, training, ranks, ending, visit, compare: () => compare() }[b.dataset.go]; }); photos(e);
    apply(); for (const k of SWITCH) { const i = e.querySelector('#' + k); if (i) { i.checked = opt[k]; i.onchange = () => { opt[k] = i.checked; save(); apply(); }; } }
  }
  // 사진은 준비되는 대로 채운다
  function photos(e) { e.querySelectorAll('img[data-p]').forEach(i => (SQUAD.get(i.dataset.p) || !SQUAD.candidate(i.dataset.p) ? SCENE.photo(SQUAD.known(i.dataset.p)) : SCENE.photo(SQUAD.candidate(i.dataset.p), 2)).then(u => { i.src = u; i.style.opacity = 1; }, console.error)); }
  const nth = n => (['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][n - 1] || n) + ' 번째';
  const P = PLAYERS, gcls = p => { const g = P.grade(p.pot), n = P.GRADE.indexOf(g); return `g-${g[0]}${n > 9 ? ' gold' : ''}${n > 10 ? ' shine' : ''}${n > 11 ? ' ss' : ''}`; }, badge = p => { const g = P.grade(p.pot); return `<em class="g ${gcls(p)}" aria-label="잠재력 ${g}">${g}</em>`; }, img = p => `<img alt="" data-p="${p.id}">`;
  const code = k => `<abbr class="ps">${D.posCode[k]}</abbr>`, pos = k => `${code(k)} ${D.posName[k]}`; // 포지션은 영어 약어와 우리말을 함께 보여 준다
  const sets = `<div class="set"><label><input type="checkbox" id="sfx">효과음</label><label><input type="checkbox" id="bgm">배경음</label><label><input type="checkbox" id="shake">화면 흔들림</label><label><input type="checkbox" id="tense">긴장 모드 (6초 안에 선택)</label><label class="lng"><input type="checkbox" id="long"><span>정식 경기<small>15점. 앞줄과 뒷줄이 돈다. 한 경기가 두 배 넘게 길다</small></span></label></div>`;
  // 노래 고르기: 누른 곡부터 나오고, 끝나면 다음 곡으로 이어진다
  const songs = `<div class="sgs"><h3>노래</h3><p class="tip2">누른 노래부터 차례로 나옵니다.</p>${[0, 3, 1, 4, 2, 5, 6].map(i => `<button data-song="${i}"><i aria-hidden="true"></i>${SOUND.TITLES[i]}</button>`).join('')}</div>`;
  function playlist() {
    const l = [...$('cover').querySelectorAll('[data-song]')], show = () => { const at = SOUND.song().no - 1; l.forEach(b => b.setAttribute('aria-pressed', opt.bgm && +b.dataset.song === at)); }; show(); SOUND.changed = show; $('bgm').addEventListener('change', show);
    l.forEach(b => { b.onclick = () => { if (!opt.bgm) { opt.bgm = $('bgm').checked = true; save(); apply(); } SOUND.choose(+b.dataset.song); show(); }; }); // 배경음을 꺼 두었으면 켠다
  }
  const HOST = globalThis.HOST; // 다른 앱 안에서 돌 때만 있다(toss/bridge.js). 그때는 저장 파일과 홈 화면 안내를 숨긴다
  const files = `<div class="sv2"><button id="svo"${HOST ? ' hidden' : ''}>저장 파일 만들기</button><button id="svi"${HOST ? ' hidden' : ''}>저장 파일 불러오기</button><input type="file" id="svf" accept=".json,application/json" hidden><button id="del">삭제하기</button></div><p class="tip2" id="svt" aria-live="polite">${HOST ? '' : matchMedia('(display-mode:standalone)').matches || navigator.standalone ? '폰을 바꿀 때 저장 파일로 옮길 수 있습니다.' : '아이폰은 공유 단추의 “홈 화면에 추가”로 주소창 없이 넓게 할 수 있습니다. 홈 화면 앱은 처음부터 시작하므로, 먼저 저장 파일을 만들어 그 앱에서 불러오세요.'}</p>`;
  const power = () => Math.round(SQUAD.power());
  // 처음 시작할 때 한 번 묻는다. 첫 화면에서 이름을 눌러 바꿀 수 있다
  // 유니폼 그림(등판). 고르는 동안 바로 바뀌어 보이게 3D 대신 간단한 그림을 쓴다
  const shirt = (c, pat, no = 10) => { const k = CLUB.COLORS[c], body = 'M30 8 42 14h16L70 8l22 14-9 20-11-5v51H28V37l-11 5L8 22z', d = k.dark; return `<svg viewBox="0 0 100 96" aria-hidden="true"><clipPath id="sh${c}${pat}"><path d="${body}"/></clipPath><path d="${body}" fill="${k.main}"/><g clip-path="url(#sh${c}${pat})" fill="${d}">${['', '<path opacity=".55" d="M31 0h6v96h-6zM43 0h6v96h-6zM55 0h6v96h-6zM67 0h6v96h-6z"/>', '<path opacity=".8" d="M20 58 80 12v22L20 80z"/>', '<path opacity=".8" d="M50 0h50v96H50z"/>'][pat]}<path d="M0 0h17v60H0zM83 0h17v60H83z" opacity=".9" transform="rotate(0)"/></g><path d="${body}" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><text x="50" y="64" text-anchor="middle" font-size="36" fill="#fff" stroke="${d}" stroke-width="5" paint-order="stroke" style="font-family:var(--big)">${no}</text></svg>`; };
  // 첫 화면 그림: 문 닫기 직전의 체육관과 처음 일곱 명. 한 명씩 말을 건다
  const gymArt = () => `<div class="art"><svg viewBox="0 0 360 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="#d9c9a3" d="M0 0h360v170H0z"/><path fill="#b98a56" d="M0 96h360v40H0z"/><path fill="#e39a55" d="M0 134h360v36H0z"/><path d="M0 134h360M60 170l24-36M180 170v-36M300 170l-24-36" stroke="#fff8" stroke-width="2"/>${[22, 104, 258].map((x, i) => `<path fill="#8fc3cc" stroke="#fff" stroke-width="4" d="M${x} 18h66v44h-66z"/><path d="M${x + 33} 18v44" stroke="#fff" stroke-width="3"/>${i === 1 ? `<path fill="#a5703c" d="m${x - 4} 26 74 14v10l-74-14z"/>` : ''}`).join('')}<path d="m196 10 7 14-9 10 8 15-6 12" fill="none" stroke="#8d7a52" stroke-width="2"/><g transform="rotate(4 218 44)"><path fill="#fffbe8" d="M206 28h42v34h-42z"/><path fill="#e5264b" d="M206 28h42v9h-42z"/><text x="227" y="53" font-size="12" text-anchor="middle" fill="#8f1230" font-weight="700">폐관 예정</text></g><path d="M0 82h360M0 96h360" stroke="#fffc" stroke-width="2"/><path d="${Array.from({ length: 30 }, (_, i) => `M${i * 12 + 6} 82v14`).join('')}" stroke="#fff8"/></svg><div class="a6">${SQUAD.starters().map(([, p]) => `<span data-l="${p.hello || p.line}" data-n="${p.name}">${img(p)}</span>`).join('')}</div><q class="hi2"></q></div>`;
  function greet() { const q = $('cover').querySelector('.hi2'), l = [...$('cover').querySelectorAll('.a6 span')]; let i = 1; const next = () => { if (!q.isConnected) return clearInterval(t); const x = l[i++ % l.length]; l.forEach(y => y.classList.toggle('on', y === x)); q.innerHTML = `<b>${x.dataset.n}</b> ${x.dataset.l}`; q.style.setProperty('--x', l.indexOf(x)); }, t = setInterval(next, 2200); next(); }
  function hello() {
    const first = !SQUAD.coach(), c = CLUB.get(); SOUND.scene('desk');
    const team = `<label class="fl">팀 이름<input id="club" class="inp" maxlength="7" autocomplete="off" enterkeyhint="done" value="${c.name}"></label><div class="wear"><div id="shirt"></div><div><div class="cols" role="group" aria-label="유니폼 색">${CLUB.COLORS.map((k, i) => `<button data-c="${i}" aria-label="${k.name}" style="background:${k.main}"></button>`).join('')}</div><div class="pats" role="group" aria-label="유니폼 무늬">${CLUB.PATTERNS.map((n, i) => `<button data-t="${i}">${n}</button>`).join('')}</div></div></div>`;
    cover(`${first ? `${gymArt()}<h1>${D.title.replace(' ', ' <br>')}</h1><p class="tx">${SEASON.LEAGUES[0].open} 남은 선수는 일곱&nbsp;명뿐이다.</p><p>감독님, 성함이?</p>` : '<div class="bar"><button data-go="home">뒤로</button><h2>우리 팀</h2></div><label class="fl" for="coach">감독 이름</label>'}<input id="coach" class="inp" maxlength="8" autocomplete="off" enterkeyhint="done" placeholder="감독 이름 (8자까지)" aria-label="감독 이름" value="${SQUAD.coach()}">${first ? '' : team}<button class="go2">${first ? '취임하기' : '저장'}</button>${first ? '' : sets + songs + files + '<p class="fict">이 게임의 팀과 인물은 모두 지어낸 것입니다. 실제 팀, 선수와 관계가 없습니다.<br>노래와 글, 프로그램을 만드는 데 생성형 AI를 활용했습니다.</p>'}${first ? '<p class="fict">노래와 글을 만드는 데 생성형 AI를 활용한 게임입니다.</p>' : ''}`, run);
    const e = $('cover'), i = $('coach'), ok = () => { if (!SQUAD.setCoach(i.value)) { i.placeholder = '이름을 적어 주세요'; i.focus(); return; } document.activeElement?.blur(); if (!first) { SQUAD.setClub({ ...c, name: $('club').value }); paint(); SCENE.boards(); } home(); };
    e.querySelector('.go2').onclick = ok; e.querySelectorAll('.inp').forEach(x => { x.onkeydown = v => { if (v.key === 'Enter' && !v.isComposing) ok(); }; }); if (first) { e.classList.add('first'); greet(); return; } e.classList.add('club'); saves(); playlist();
    const show = () => { $('shirt').innerHTML = shirt(c.color, c.pat); e.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.c === c.color)); e.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.t === c.pat)); e.style.background = CLUB.COLORS[c.color].bar; }; show();
    e.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { c.color = +b.dataset.c; show(); }; }); e.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { c.pat = +b.dataset.t; show(); }; });
  }
  // 저장 파일. 공유 창을 쓸 수 있으면 그쪽(홈 화면 앱에서도 된다), 아니면 내려받기
  function saves() {
    const say = t => { $('svt').textContent = t; }; let got = null;
    $('svo').onclick = async () => { const n = `오늘부터배구감독_${SQUAD.day()}일차.json`, f = new File([SQUAD.dump()], n, { type: 'application/json' }); try { if (navigator.canShare?.({ files: [f] }) && navigator.maxTouchPoints) await navigator.share({ files: [f] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); } say('저장 파일을 만들었습니다.'); } catch (x) { if (x.name !== 'AbortError') say('파일을 만들지 못했습니다. ' + x.message); } };
    $('del').hidden = !SQUAD.coach(); $('del').onclick = () => {
      const b = $('del'); if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = '정말 삭제하기'; return say(`선수 ${SQUAD.all().length}명과 모든 기록이 사라지고 되돌릴 수 없습니다.${HOST ? '' : ' 남기려면 먼저 저장 파일을 만드세요.'}`); }
      if (!SQUAD.wipe()) return say('삭제하지 못했습니다. 게임을 닫았다가 다시 시도해 주세요.'); cover('<h1>삭제했습니다</h1><p class="tx">게임을 완전히 닫고 다시 접속하면 새로운 일곱 명을 만납니다.</p>'); $('cover').classList.add('bye');
    };
    $('svi').onclick = () => { if (!got) return $('svf').click(); SQUAD.restore(got); location.reload(); };
    $('svf').onchange = async () => { const f = $('svf').files[0]; if (!f) return; const t = f.size < 3e6 ? await f.text() : '', s = SQUAD.read(t); $('svf').value = ''; if (!s) return say('이 게임의 저장 파일이 아닙니다. 지금 저장은 그대로입니다.'); got = t; $('svi').textContent = '이 저장으로 바꾸기'; $('svi').classList.add('sure'); say(`감독 ${s.coach || '이름 없음'} · ${s.week || 1}일차 · 선수 ${s.players.length}명. 바꾸면 지금 저장은 사라집니다.`); };
  }
  // 우승컵. 리그가 높을수록 화려하다
  const cup = i => { const c = [['#d98a4a', '#8a4a1c'], ['#dbe4ec', '#7f93a5'], ['#ffd23f', '#b87400'], ['#fff0a0', '#d08a00']][i]; return `<svg class="cup" viewBox="0 0 40 44" role="img" aria-label="${SEASON.LEAGUES[i].name} 우승컵"><path d="M9 7H3c0 9 3 13 9 14M31 7h6c0 9-3 13-9 14" fill="none" stroke="${c[1]}" stroke-width="3"/><path d="M8 3h24c0 14-3 22-10 24v7h6v6H12v-6h6v-7C11 25 8 17 8 3z" fill="${c[0]}" stroke="${c[1]}" stroke-width="2" stroke-linejoin="round"/><path d="M13 7c0 7 1 11 4 14" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>${i === 3 ? '<path d="m20 8 2 4 4 .6-3 3 .7 4.400-3.700-2-3.700 2 .7-4.400-3-3 4-.6z" fill="#e5264b"/>' : ''}</svg>`; };
  const shelf = () => { const c = SQUAD.cups(); return c.some(Boolean) ? `<span class="shelf">${c.map((n, i) => n ? cup(i) : '').join('')}</span>` : ''; };
  const record = p => p.rec ? `<p class="rec1">출전 <b>${p.rec.g}</b> · 득점 <b>${p.rec.pts}</b> · 우승 <b>${p.rec.cup}</b></p>` : '';
  // 점수판과 화면 바탕을 팀 색으로
  const paint = () => { $('nm0').textContent = D.home.name; $('game').style.setProperty('--red', D.home.color); foe(); };
  // 대기실: 감독실 책상. 작전판(팀 관리), 수첩(스카우트), 달력(경기)을 누른다
  const COURT = ['OH', 'MB', 'MB2', 'OP', 'OH2', 'L', 'S'], disc = p => `<i class="disc ${gcls(p)}">${P.grade(p.pot)}</i>`;
  // 대기실은 막히면 더 갈 곳이 없다. 오류가 나면 내용을 보여 주고 후보 목록을 다시 뽑아 한 번 더 연다
  function safeHome() { try { home(); } catch (e) { oops(e); SQUAD.mend(); home(); } }
  function oops(e) { let b = $('oops'); if (!b) { b = document.createElement('div'); b.id = 'oops'; b.onclick = () => b.remove(); $('game').append(b); } b.textContent = `오류: ${e?.message || e} ${(e?.stack || '').split('\n').slice(0, 2).join(' ').replace(/https?:\/\/[^/]+/g, '').slice(0, 160)} (누르면 닫힘)`; }
  addEventListener('error', e => oops(e.error || e.message)); addEventListener('unhandledrejection', e => oops(e.reason));
  // 아이폰이 가끔 누름(click)을 보내지 않는다. 손을 뗐는데 0.35초 안에 click이 없으면 대신 누르고, 뒤늦게 온 click은 버린다
  {
    let down = null, clicked = 0, made = 0; const opts = { capture: true, passive: true };
    addEventListener('touchstart', e => { const t = e.touches[0], b = e.touches.length === 1 && e.target.closest?.('button'); down = b ? { b, x: t.clientX, y: t.clientY, at: performance.now() } : null; }, opts);
    addEventListener('touchend', e => {
      const d = down, t = e.changedTouches[0], now = performance.now(); down = null; if (!d || now - d.at > 700 || Math.hypot(t.clientX - d.x, t.clientY - d.y) > 12) return;
      setTimeout(() => { if (clicked >= d.at || !d.b.isConnected || d.b.disabled) return; made = performance.now(); d.b.click(); }, 350);
    }, opts);
    addEventListener('click', e => { if (!e.isTrusted) return; if (made && performance.now() - made < 700) { e.stopPropagation(); e.preventDefault(); return; } clicked = performance.now(); }, true);
  }
  // 누르는 소리와 소리 끄기 단추
  addEventListener('click', e => {
    const b = e.target.closest?.('button'); if (!b) return;
    if (b.classList.contains('mute')) { const on = !opt.sfx && !opt.bgm; opt.sfx = opt.bgm = on; save(); apply(); } SOUND.play(b.closest('#panel') || b.matches('.go,.go2') ? 'pick' : 'tap');
  });
  $('stage').insertAdjacentHTML('beforeend', '<div class="ctl"><button id="halt" aria-label="멈춤"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button><button id="autob" aria-pressed="false">자동</button></div>'); apply();
  $('halt').onclick = halt; $('autob').onclick = () => { if (SQUAD.canAuto()) return setAuto(!opt.auto); const b = $('autob'); b.textContent = '동네 리그에서 우승하면 열린다'; clearTimeout(b.t); b.t = setTimeout(hands, 2200); }; document.addEventListener('visibilitychange', () => { if (document.hidden && !auto) halt(); }); // 다른 앱에 다녀와도 그 자리에서 잇는다
  SOUND.ready();
  // 누르는 느낌: 대는 순간 쏙 들어가고(dn), 떼면 통 튀며(up) 누른 자리에 고리가 퍼진다. 고리는 화면이 바뀌어도 남아 눌렸다는 것을 알려 준다
  {
    let b = null; const off = () => { b?.classList.remove('dn'); const was = b; b = null; return was; };
    addEventListener('pointerdown', e => { off(); b = e.target.closest?.('button'); if (b?.disabled) b = null; b?.classList.add('dn'); }, true);
    addEventListener('pointercancel', off, true);
    addEventListener('pointerup', e => {
      const was = off(); if (!was || was !== document.elementFromPoint(e.clientX, e.clientY)?.closest('button')) return;
      was.classList.add('up'); was.addEventListener('animationend', () => was.classList.remove('up'), { once: true });
      const g = $('game'), r = g.getBoundingClientRect(), i = document.createElement('i'); i.className = 'tapd'; i.style.left = e.clientX - r.left + 'px'; i.style.top = e.clientY - r.top + 'px'; g.append(i); setTimeout(() => i.remove(), 450);
    }, true);
  }
  // 응원 플래카드: 이번 시즌에 점수를 많이 낸 선수부터, 그다음은 등급이 높은 선수부터
  const cheers = ps => { const n = p => (SQUAD.season().pts[p.id] || 0) * 100 + p.pot, t = ['화이팅!', '믿는다!', '날아라!', '최고!', '가자!', '힘내!']; const a = ps.slice().sort((a, b) => n(b) - n(a)).map((p, i) => `${p.name} ${t[i % 6]}`); a.splice(1, 0, D.home.name); return a; };
  // 오늘의 상대: 이름과 팀 색을 점수판에 넣는다
  function foe() { const t = SQUAD.rival(), g = $('game').style; $('nm1').textContent = t.name; g.setProperty('--blue', t.color); g.setProperty('--bluedark', t.dark); return t; }
  let knocked = 0; // 문 두드리는 소리는 하루에 한 번만
  function home() {
    if (!SQUAD.coach()) return hello(); if (SQUAD.season().over) return ending(); if (SQUAD.news()) return news(); SOUND.scene('desk');
    const c = SQUAD.scout(), at = k => SQUAD.starters().find(s => s[0] === k)[1], e = $('cover'), gold = SQUAD.all().filter(p => P.grade(p.pot)[0] === 'S').length, by = (a, b) => b.pot - a.pot, done = SQUAD.trained(), them = foe(), v = SQUAD.visit(), news1 = SQUAD.paper(); // v: 찾아온 선수. 이야기를 나누기 전까지 명패 자리에 나온다
    cover(`<div class="top">${v ? `<button class="knock" data-go="visit"><span class="f">${img(v.p)}</span><span><b>${v.p.name}</b>${v.of ? `이야기 ${v.part}/${v.of}` : '할 말이 있대요'}</span><i aria-hidden="true">…</i></button>` : `<button class="plate${SQUAD.cups()[3] ? ' top1' : ''}" aria-label="우리 팀과 설정"><span><small>${SQUAD.title()}</small><b${SQUAD.coach().length > 5 ? ' class="lg"' : ''}>${SQUAD.coach()}</b></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 1-5L16 4l4 4L9 19z"/></svg></button>`}${MUTE}<button class="bookb" data-go="book" aria-label="이야기 선수 도감 ${SQUAD.count().join('/')}"><small>이야기 선수</small><b>도감</b>${SQUAD.count().join('/')}</button></div>
      <button class="board2" data-go="manage"><span class="hd"><b class="tag">팀 관리</b>${shelf()}<span>S 이상 <b class="num">${gold}</b>명 · 전력 <b class="num">${power()}</b></span></span>
        <small class="pot6">동그라미는 잠재력 등급 (앞으로 클 수 있는 크기)</small><span class="six">${COURT.map(at).map((p, i) => `<span class="mg6">${disc(p)}<u>${p.no}</u><small>${code(COURT[i])}${p.name}</small></span>`).join('')}</span>
        <span class="sub6"><small>후보</small>${SQUAD.bench().sort(by).map(disc).join('')}<small class="body">몸 상태 <b class="b${SQUAD.form()}">${SQUAD.body()}</b></small></span></button>
      <div class="low${news1 ? ' has' : ''}">${news1 ? `<button class="clip ${news1.win ? 'np' : 'memo'}" aria-label="${news1.win ? '어제 신문' : '선수가 남긴 쪽지'} 보기">${news1.win ? `<b>${news1.title}</b><i></i><i></i><i></i>` : `<b>감독님께</b><i></i><i></i>`}</button>` : ''}<button class="note" data-go="scout"><span>${Object.values(c.list).flat().some(SQUAD.gem) ? '★ 기다리는 원석 ' + Object.values(c.list).flat().filter(SQUAD.gem).length + '명' : '오늘 볼 선수'}</span><span>· 후보 ${Object.values(c.list).flat().length}명</span>${Object.values(c.list).flat().some(p => p.star) ? '<span>· 이야기 선수!</span>' : ''}<span>· 영입 ${c.sign}번</span><em aria-hidden="true">?</em><b class="tag">스카우트</b></button>
        <div class="cal"><button class="rk" data-go="ranks">${((s, l) => s.final ? `${l.short} 결승! ${SEASON.goal(s, opt.long)}점` : s.g ? `${l.short} ${s.g + 1}/${l.games} · ${SEASON.rank(s)}위` : `${l.name} ${s.g + 1}/${l.games}`)(SQUAD.season(), SEASON.league(SQUAD.season()))}</button><button class="trn" data-go="training" ${done ? 'disabled' : ''}>${done ? (TR[done] || '훈련') + ' 완료' : '오늘의 훈련' + (SQUAD.buds().length ? '<em>개화 직전!</em>' : '')}</button><b>${them.name}</b><span>${them.habit}</span><button class="go">경기 시작${opt.long ? '<small>정식 15점</small>' : ''}</button></div></div>`, run);
    if (v && knocked !== SQUAD.day()) { knocked = SQUAD.day(); SOUND.play('knock'); }
    if (news1) e.querySelector('.clip').onclick = () => pop(news1.win ? `<div class="npr"><small>동네 체육 신문<span>${news1.day}일차 소식</span></small><h3>${news1.title}</h3><div><span class="f">${img(news1.p)}</span><p>${news1.text}</p></div></div>` : `<div class="mmo"><p>${news1.text}</p><span>${img(news1.p)} ${news1.from}</span></div>`);
    e.classList.add('desk'); if (!v) e.querySelector('.plate').onclick = hello; if (!Q.has('manual')) for (const p of SQUAD.all()) SCENE.photo(p).catch(console.error); // 경기 중에는 얼굴을 찍을 수 없어 여기서 미리 찍어 둔다
  }
  // ---------- 팀 관리 ----------
  // 한 명을 누르면 능력치가 나오고, 이어서 다른 선수를 누르면 자리를 바꾼다
  let pick = null, note = '';
  const main = p => p.main || p.pos, off = (p, k) => !P.same(main(p), k);
  // 인연 한 줄. 아직 만나지 못한 짝은 별명만 보여 준다
  const bond = (p, brief) => { const b = STARS.bond(p.id); if (!b) return ''; const m = SQUAD.get(b.mate), on = SQUAD.linked().includes(p.id); return `<div class="bnd${on ? ' on' : ''}"><b>♥ ${b.name}</b> 짝: ${SQUAD.found().includes(b.mate) || m ? SQUAD.known(b.mate).name : `아직 못 만난 “${STARS.get(b.mate).star}”`}${brief ? '' : ' · ' + (on ? `둘 다 능력치 +${STARS.PLUS}` : `둘 다 선발이면 +${STARS.PLUS}`)}</div>`; };
  const skill = p => { const k = SKILLS.of(p); return `<div class="skl${k.open ? '' : ' no'}"><b>${k.open ? k.name : '고유 스킬 잠김'}</b> ${k.open ? `<em>${k.kind}</em> ${k.text}` + ` · 경기에 ${opt.long ? '두' : '한'} 번` : '개화하면 열린다'}</div>${zero(p)}`; };
  const zero = p => { const z = SKILLS.zero(p); return z.talent ? `<div class="skl${z.open ? '' : ' no'}"><b>제로 라이트 백어택${z.open ? '' : ' 잠김'}</b> ${z.open ? '완벽하게 받았을 때, 오른쪽 뒤에서 블록보다 먼저 때린다 · ' + (opt.long ? '뒷줄일 때만, 경기에 네 번' : '경기에 두 번') : `공격 ${z.need}이 되면 열린다 (지금 ${p.sp})`}</div>` : ''; };
  function manage() { pick = null; note = ''; draw(); }
  function draw() {
    const e = $('cover'), top = e.scrollTop, sel = pick && SQUAD.get(pick), slot = sel && SQUAD.slotOf(pick), at = k => SQUAD.starters().find(s => s[0] === k)[1];
    // 한 명을 고르면 바꿀 수 있는 선수마다 교체 표시와, 바꿨을 때 전력이 얼마나 달라지는지 보여 준다
    const diff = (p, k) => { if (!sel || p === sel || (!slot && !k)) return ''; const now = Object.fromEntries(SQUAD.starters().map(([k, q]) => [k, q.id])), d = Math.round((SQUAD.power({ ...now, ...(slot && { [slot]: p.id }), ...(k && { [k]: pick }) }) - SQUAD.power(now)) * SQUAD.SLOT.length); /* 인연이 생기거나 끊기는 몫까지 */ return `<span class="chg ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">⇄ 교체 <i>${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)}</i></span>`; };
    const card = (p, k) => `<button class="pc${pick === p.id ? ' on' : ''}" data-id="${p.id}" aria-pressed="${pick === p.id}"><span class="f">${img(p)}${badge(p)}${pick === p.id ? '<span class="chg me">선택됨</span>' : diff(p, k)}</span><b>${p.name}</b><small>${code(k || main(p))} 실력 <i>${Math.round(P.rate(p, k || main(p)) + (k && SQUAD.linked().includes(p.id) ? STARS.PLUS : 0))}</i></small>${k && off(p, k) ? '<span class="warn">낯선 자리</span>' : ''}${SQUAD.linked().includes(p.id) ? '<span class="lk" role="img" aria-label="인연">♥</span>' : ''}</button>`;
    // 지금 실력과, 능력치가 모두 한계까지 자랐을 때의 실력
    const skillNow = sel && Math.round(P.rate(sel, slot || main(sel))), skillMax = sel && Math.max(skillNow, Math.round(P.limit(sel) * (slot && off(sel, slot) ? .88 : 1)));
    const q = sel && P.play(sel, slot || main(sel)), info = sel ? `<div class="who"><div><b>${sel.name}</b> ${sel.no}번 · ${pos(main(sel))} · ${sel.h}cm<br>${sel.star ? `<em class="tt">${sel.star}</em>` : sel.from}${slot && off(sel, slot) ? ` · <u>${D.posName[slot]} 자리가 낯설어 능력치 −12%</u>` : ''}</div><div class="ptl"><small>잠재력</small>${badge(sel)}</div></div><div class="now">실력 <b class="num">${skillNow}</b> → 최대 <b class="num">${skillMax}</b></div>
      <dl>${P.KEYS.map(k => `<div><dt>${P.STAT[k]}</dt><dd><i style="width:${Math.min(100, q[k])}%"></i><u style="left:${Math.max(P.limit(sel), sel[k])}%"></u></dd><span>${q[k]}</span></div>`).join('')}</dl>${record(sel)}${skill(sel)}${bond(sel)}<div class="pace">성장 속도 <b>${P.pace(sel)}</b> · 흰 선은 성장 한계${slot ? '' : ' · 후보는 절반 속도'}</div>${slot ? '' : '<button class="out">내보내기</button>'}` : `<p>${note || '선수를 누르면 능력치가 보이고, 이어서 다른 선수를 누르면 자리를 바꿉니다. 미들 두 명은 경기 중에 번갈아 뜁니다.'}</p><button class="cmpb" data-go="compare">능력치 비교</button>`;
    cover(`<div class="bar"><button data-go="home" aria-label="처음으로">뒤로</button><h2>팀 관리</h2><button data-go="hello">유니폼</button><span>전력 <b class="num">${power()}</b></span></div>${sel ? `<div class="swp" role="status"><span><b>${sel.name}</b> <em>⇄</em> 바꿀 선수를 누르세요</span><button id="undo">취소</button></div>` : ''}
      <div class="court">${COURT.map(k => card(at(k), k)).join('')}</div><div class="info" aria-live="polite">${info}</div>
      <div class="bar"><h3>후보 ${SQUAD.bench().length}명</h3><button id="best">추천 편성</button></div><div class="bench">${SQUAD.bench().map(p => card(p)).join('')}</div><button class="go">이대로 경기 시작</button>`, run);
    e.classList.add('mg'); e.scrollTop = top; $('best').onclick = () => { const a = power(), moved = SQUAD.best(), b = power(); pick = null; note = moved ? `추천 편성으로 바꿨습니다. 전력 ${a}${b === a ? '' : ' → ' + b}` : '지금 편성이 가장 좋습니다.'; draw(); };
    e.querySelectorAll('.pc').forEach(b => { b.onclick = () => {
      const id = b.dataset.id; if (!pick || (!SQUAD.slotOf(pick) && !SQUAD.slotOf(id) && pick !== id)) pick = id; else if (pick === id) pick = null; else { const a = SQUAD.get(pick), c = SQUAD.get(id); SQUAD.swap(pick, id); note = `${a.name}, ${c.name} 자리를 바꿨습니다.`; pick = null; } const y = b.getBoundingClientRect().top; draw(); e.scrollTop += (e.querySelector(`.pc[data-id="${id}"]`)?.getBoundingClientRect().top ?? y) - y; // 설명이 길어져도 누른 카드는 제자리에 있다
    }; });
    if (sel) $('undo').onclick = () => { pick = null; draw(); };
    // 내보내기는 두 번 눌러야 한다
    const out = e.querySelector('.out'); if (out) out.onclick = () => { if (!out.dataset.sure) { out.dataset.sure = 1; out.textContent = sel.star ? '다시는 만날 수 없습니다. 한 번 더 누르면 내보내기' : '정말 내보낼까요? 한 번 더 누르세요'; return; } const n = SQUAD.get(pick).name; SQUAD.release(pick); pick = null; note = `${n} 선수를 내보냈습니다.`; draw(); };
  }
  // ---------- 스카우트 ----------
  const PLACE = { school: ['고교 대회', '서툴지만 잠재력 높은 원석이 조금 더 많다'], work: ['동네 체육관', '퇴근하고 모인 사람들. 실력도 잠재력도 고르게 섞여 있다'], pro: ['공개 테스트', '당장 쓸 실력이지만 더 자랄 여지는 적다'],
    uni: ['대학 리그', '탄탄하게 배운 선수들. 바로 써도 되고 더 자라기도 한다'], free: ['프로 방출', '바로 주전을 노릴 실력. 대신 더 자라지는 않는다'], abroad: ['해외 선발전', '높은 등급이 가장 잘 나온다. 대신 마음에 맞는 말이 아니면 돌아간다'] }, HUNCH = ['무난해 보인다', '뭔가 있는 것 같다', '심상치 않다!'];
  let place = '', fresh = '';
  function scout() { fresh = ''; note = ''; look(); }
  function look() {
    const c = SQUAD.scout(), tabs = Object.keys(c.list), nxt = SQUAD.MORE[SQUAD.opened().length]; if (!tabs.includes(place)) place = tabs[0]; const full = SQUAD.all().length >= SQUAD.MAX, e = $('cover'), ours = k => Math.round(P.rate(SQUAD.starters().find(s => s[0] === k)[1], k));
    const card = p => { const key = Object.entries(P.NEED[p.pos]).filter(x => x[1] >= .3).map(x => x[0]); return `<article class="cd"><div class="f">${img(p)}${p.seen ? badge(p).replace('class="g', `class="${fresh === p.id ? 'pop ' : ''}g`) : '<em class="g g-q" aria-label="잠재력 모름">?</em>'}</div>
      <div class="t">${p.star ? `<em class="tt">${p.star}</em>` : ''}${p.star && SQUAD.get(STARS.bond(p.id)?.mate) ? ` <em class="tt lkt">♥ ${SQUAD.get(STARS.bond(p.id).mate).name}의 짝</em>` : ''}<div><b>${p.name}</b> ${pos(p.pos)} · ${p.h}cm<br>${p.from} · 실력 ${Math.round(P.rate(p))} (우리 주전 ${ours(p.pos)})</div>
      <div class="st">${P.KEYS.map(k => `<span class="${key.includes(k) ? 'k' : ''}">${P.STAT[k]}<i>${p[k]}</i></span>`).join('')}</div><div>${SQUAD.gem(p) ? `<q>${p.kept ? '당신을 기다리고 있었다!' : '데려올 때까지 기다려 준다'}</q>` : p.star ? p.story : `첫인상: <q>${HUNCH[p.hunch]}</q>`}</div>
      <div class="two"><button data-eye="${p.id}" ${p.seen || !c.eye ? 'disabled' : ''}>${p.seen ? '확인함' : '감독의 눈'}</button><button class="sg" data-talk="${p.id}" ${p.no1 || !c.sign || full ? 'disabled' : ''}>${p.no1 || (!c.sign && SQUAD.gem(p)) ? (SQUAD.gem(p) ? '내일 다시' : '거절함') : '설득'}</button></div></div></article>`; };
    cover(`<div class="bar"><button data-go="home">뒤로</button><h2>스카우트</h2><button data-go="book">이야기 도감 ${SQUAD.count().join('/')}</button></div>
      <p>감독의 눈 <b class="num">${c.eye}</b>번 · 영입 <b class="num">${c.sign}</b>명 남음${c.bonus ? ' (승리 +1)' : ''} · 선수단 ${SQUAD.all().length}/${SQUAD.MAX}</p>
      <div class="tabs">${tabs.map(k => `<button data-place="${k}" aria-pressed="${k === place}">${PLACE[k][0]}${c.list[k].some(p => p.star || SQUAD.gem(p)) ? ' ★' : ''}</button>`).join('')}</div>
      <p aria-live="polite">${note || (full ? '선수단이 가득 찼습니다. 팀 관리에서 후보를 내보내면 영입할 수 있습니다.' : PLACE[place][1] + '. 첫인상은 가끔 틀린다.')}</p>
      ${c.list[place].map(card).join('')}${nxt ? `<p class="nxp">${SEASON.LEAGUES[SQUAD.opened().length].name} 우승 시 새 장소 <b>${PLACE[nxt][0]}</b></p>` : ''}<button class="sub" data-go="manage">팀 관리</button>`, run);
    e.classList.add('mg'); fresh = '';
    e.querySelectorAll('[data-place]').forEach(b => { b.onclick = () => { place = b.dataset.place; note = ''; look(); }; });
    e.querySelectorAll('[data-eye]').forEach(b => { b.onclick = () => { const p = SQUAD.candidate(b.dataset.eye), t = e.scrollTop; if (SQUAD.peek(p.id)) { SOUND.play('reveal'); fresh = p.id; note = `${p.name}의 잠재력은 ${P.grade(p.pot)}.`; } look(); e.scrollTop = t; }; });
    e.querySelectorAll('[data-talk]').forEach(b => { b.onclick = () => { const p = SQUAD.candidate(b.dataset.talk); if (SQUAD.talk(p.id)) speak(p); }; });
  }
  // ---------- 도감 ---------- 정해진 선수(숫자에 세는 선수)와 직접 발굴한 선수를 나누어, 만났든 못 만났든 등급이 높은 순서로 늘어놓는다. 못 만난 선수는 등급만 보인다. 누르면 설명이 뜬다
  function book() {
    const from = $('cover').classList.contains('desk') ? 'home' : 'scout', b = SQUAD.book(), [n, all] = SQUAD.count(), e = $('cover');
    const sort = l => l.sort((x, y) => P.GRADE.indexOf(P.grade(y.p.pot)) - P.GRADE.indexOf(P.grade(x.p.pot)) || !!y.own - !!x.own || y.p.pot - x.p.pot), star = sort([...b.first.map(p => ({ p, own: true })), ...b.stars]), list = [...star, ...sort(b.more.map(p => ({ p, own: true })))];
    const cell = ({ p, own }, i) => own ? `<button class="bk" data-i="${i}"><span class="f">${img(p)}${badge(p)}</span><b>${p.name}</b><small>${pos(p.main || p.pos)}${SQUAD.get(p.id) ? '' : ' · 떠남'}</small></button>` : `<button class="bk no" data-i="${i}"><span class="f">?${badge(p)}</span><b>???</b><small>${pos(p.pos)}</small></button>`, cells = list.map(cell);
    cover(`<div class="bar"><button data-go="${from}">뒤로</button><h2>이야기 선수 도감</h2></div><div class="bar"><h3>만난 이야기 선수</h3><span><b class="num">${n}</b> / ${all}명</span></div>
      <div class="bks">${cells.slice(0, star.length).join('')}</div>${b.more.length ? `<div class="bar"><h3>직접 발굴한 선수</h3><span>도감과 별도 <b class="num">${b.more.length}</b>명</span></div><div class="bks">${cells.slice(star.length).join('')}</div>` : ''}`, run); e.classList.add('mg');
    e.querySelectorAll('.bk').forEach(c => { const { p, own } = list[c.dataset.i]; c.onclick = () => own ? known(p) : pop(`<h3>아직 못 만난 선수 ${badge(p)}</h3><p><em class="tt">${p.star}</em></p><p>${PLACE[STARS.get(p.id).place][0]}에서 만날 수 있다.</p>`); });
    function known(p) {
      const s = STARS.get(p.id), f = STARS.FIRST[p.id], end = TALES.ending(p), k = SKILLS.of(p);
      pop(`<div class="bh"><div class="f">${img(p)}</div><div>${s || f ? `<em class="tt">${s ? s.star : f[0]}</em>` : ''}<h3>${p.name} ${badge(p)}</h3><p>${pos(p.main || p.pos)} · ${p.h}cm<br>${p.from}</p></div></div>
        <p>${s ? s.story : f ? f[1] : `“${p.line}”`}${end ? ' ' + end.text : ''}</p><div class="st">${P.KEYS.map(x => `<span>${P.STAT[x]}<i>${p[x]}</i></span>`).join('')}</div>${record(p)}${k.open ? skill(p) : ''}${bond(p, true)}`);
    }
  }
  // 뒤로가기(안드로이드 단추): 창 닫기 → 경기 멈춤 → 감독실 순서. 더 갈 곳이 없으면 false
  globalThis.BACK = () => {
    const d = $('game').querySelector('.pop2'); if (d) { d.close(); return true; } if ($('cover').hidden && now) { halt(); return true; }
    const b = $('cover').hidden ? null : $('cover').querySelector('[data-go=home]') || $('cover').querySelector('.bar [data-go]'); if (b) b.click(); return !!b;
  };
  // 작은 창. 바깥이나 닫기를 누르면 닫힌다
  function pop(html, closed) {
    const d = document.createElement('div'); d.className = 'pop2'; d.innerHTML = `<div role="dialog" aria-modal="true">${html}<button class="go2">닫기</button></div>`; $('game').append(d); photos(d);
    d.onclick = e => { if (e.target === d || e.target.closest('.go2')) d.close(); }; d.close = () => { d.remove(); closed?.(); }; d.querySelector('.go2').focus({ preventScroll: true }); return d;
  }
  // ---------- 설득 ----------
  // 표정이 준비되면 사진을 바꾼다. 그 사이 다른 화면으로 갔으면 그만둔다
  const feel = (p, team, k, at) => { const i = $('cover').querySelector(at); SCENE.face(p, team).then(f => { if (i?.isConnected) { i.dataset.face = k; i.src = f[k]; i.style.opacity = 1; } }, console.error); };
  const petals = n => Array.from({ length: n }, (_, i) => `<i class="pt" style="left:${(i * 37 + 6) % 97}%;animation-delay:${(1 + i % 8 * .28).toFixed(2)}s;animation-duration:${2.6 + i % 5 * .4}s"></i>`).join('');
  // 합류: 그림자에서 얼굴이 드러나고 잠재력 등급이 찍힌다. A 이상은 빛, S 이상은 금빛과 꽃잎
  function joined(p, res) {
    const n = P.GRADE.indexOf(P.grade(p.pot)), e = $('cover'), top = n > 9, k = SKILLS.of(p); SOUND.play(top ? 'bloom' : 'reveal'); if (n > 7) SOUND.cheer();
    cover(`<div class="fx" aria-hidden="true">${n > 7 ? '<div class="ray"></div>' : ''}${top ? petals(16) : ''}</div><h1>합류!</h1><div class="bf">${img(p)}</div><p class="bn"><b>${p.name}</b> ${pos(p.main || p.pos)} · ${p.h}cm</p>
      <div class="bg"><small>잠재력</small><span class="g new ${gcls(p)}">${P.grade(p.pot)}</span></div><blockquote>“${res.line}”</blockquote><p>${res.ok ? '마음이 통했다!' : '조금 엇갈렸지만 와 주기로 했다.'}</p>${k.open ? skill(p) : ''}<button class="go2" data-go="manage">팀 관리에서 세우기</button><button class="sub" data-go="scout">스카우트로 돌아가기</button>`, run);
    e.classList.add('blm', 'join', top ? 'j-s' : n > 7 ? 'j-a' : n > 5 ? 'j-b' : 'j-c'); feel(p, 0, 'joy', '.bf img');
  }
  function speak(p, res) {
    if (res?.yes) return joined(SQUAD.get(p.id) || p, res);
    const e = $('cover'), t = res || SQUAD.talk(p.id), head = `<div class="tk"><div class="f">${img(p)}</div><div><b>${p.name}</b><br>${pos(p.pos)} · ${p.h}cm<br>${p.from} · 실력 ${Math.round(P.rate(p))}</div></div><blockquote aria-live="polite">“${t.line}”</blockquote>`;
    if (!res) {
      cover(`<div class="bar"><button data-go="scout">나가기</button><h2>설득</h2></div>${head}<p>어떤 말을 해 줄까?</p><div class="say">${t.options.map(o => `<button data-say="${o.id}">“${o.text}”</button>`).join('')}</div>`, run);
      e.classList.add('mg'); e.querySelectorAll('[data-say]').forEach(b => { b.onclick = () => speak(p, SQUAD.say(p.id, b.dataset.say)); }); SCENE.face(p, 2).catch(console.error); return; // 대답할 때 지을 표정을 미리 찍어 둔다
    }
    cover(`<h1>거절</h1>${head}<p>${SQUAD.gem(p) ? '내일 다시 설득할 수 있다. 그때까지 기다려 준다.' : '오늘은 여기까지. 다른 선수를 만나 보자.'}</p><button class="sub" data-go="scout">스카우트로 돌아가기</button>`, run);
    e.classList.add('tkp'); e.style.background = '#174a94'; feel(p, 2, 'sad', '.tk img');
  }
  // ---------- 경기 뒤 ---------- 결과를 보여 주고 하루를 넘긴다
  function finish(e) {
    const best = (SOUND.scene(), Object.entries(stats).sort((a, b) => b[1] - a[1])[0]), win = e.side === 0, lost = SQUAD.rival().dark;
    SOUND.play(win ? 'win' : 'lose'); if (win) SOUND.cheer();
    const points = {}, was = SQUAD.season().final; for (const p of SQUAD.all()) if (stats[p.name]) points[p.id] = stats[p.name];
    SQUAD.finish({ win, star: best && SQUAD.all().find(p => p.name === best[0])?.id, played, diff: Math.max(2, Math.round(Math.abs(e.score[0] - e.score[1]) * (opt.long ? .5 : 1))), points });
    const t = SQUAD.season(), [a, b] = SQUAD.seen(), mvp = best && SQUAD.all().find(p => p.name === best[0]), rest = Object.entries(stats).filter(x => x[0] !== best?.[0]).sort((a, b) => b[1] - a[1]);
    cover(`<h1>${win ? was ? '우승!' : '이겼다!' : e.quit ? '기권' : was ? '준우승' : '아직 <br>끝이 아니다'}</h1><p class="big">${e.score[0]} : ${e.score[1]}</p>${mvp ? `<div class="mvp"><span class="f">${img(mvp)}</span><div><em class="tt">오늘의 원석</em><b>${mvp.name}</b><i>${best[1]}점</i><q>${win ? mvp.line : e.quit ? '다음엔 끝까지 뛰고 싶어요.' : '다음엔 꼭 이길게요.'}</q></div></div>` : ''}<p>${best ? rest.length ? '함께 낸 점수 ' + rest.map(([n, c]) => `${n} <b class="num">${c}</b>`).join(' · ') : '혼자서 우리 점수를 이끌었다.' : '오늘은 아무도 빛나지 못했다. 다음이 있다.'}<br>관중 <b class="num">${b}</b>명${a && b !== a ? ` (${b > a ? '▲' : '▼'} ${Math.abs(b - a)})` : ''}</p>${win && !t.over ? '<p><b class="bonus">승리 보너스! 내일은 영입 기회가 2번</b></p>' : ''}${was ? '' : ranking()}${t.over ? '<button class="go2" data-go="ending">시즌 결과 보기</button>' : `<button class="go2" data-go="home">${t.final && !was ? '결승 진출! 감독실로' : '감독실로'}</button>`}`, run);
    if (mvp) feel(mvp, 0, win ? 'joy' : 'sad', '.mvp img'); if (!was) $('cover').classList.add('fin');
    if (!win) $('cover').style.background = lost;
  }
  // ---------- 찾아온 선수 ---------- 한마디를 듣고 둘 중 하나로 답한다
  function visit() {
    const v = SQUAD.visit(), e = $('cover'); if (!v) return home(); const p = v.p;
    const head = (line, x) => `<div class="vs"><div class="f">${img(p)}</div><p class="vn"><b>${p.name}</b> ${badge(p)}${x}</p></div><blockquote aria-live="polite">${line}</blockquote>`, tag = v.of ? `<em class="tt">${v.title} ${v.part}/${v.of}</em>` : '';
    cover(`<div class="bar"><button data-go="home">나중에</button><h2>감독실</h2></div>${head(v.line, tag)}<div class="say">${v.o.map((o, i) => `<button data-i="${i}">“${o.say}”<small>${o.got}</small></button>`).join('')}</div>`, run); e.classList.add('mg', 'vis');
    e.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => {
      const r = SQUAD.reply(+b.dataset.i); if (!r) return home(); SOUND.play('up');
      cover(`<div class="bar"><span></span><h2>감독실</h2></div>${head(r.line, tag)}<p class="got">${r.got}</p>${r.end ? `<div class="fin3"><b>${r.title}, 끝</b>${r.end.text}<br>경기 대사가 바뀌었다 “${r.end.line}”</div>` : r.of ? '<p>다음 이야기는 며칠 뒤에 이어진다.</p>' : ''}<button class="go2" data-go="home">감독실로</button>`, run); e.classList.add('mg', 'vis');
    }; });
  }
  // ---------- 시즌 ---------- 순위표는 경기 뒤에 저절로 나오고, 달력 맨 위를 눌러도 볼 수 있다
  const standing = (s, head, note, tap) => `<div class="rank"><div class="bar"><h3>${head}</h3><span>${note}</span></div>${SEASON.table(s).map((t, i) => `<${tap ? `button data-t="${t.id}"` : 'div'} class="rw${t.id === 'us' ? ' us' : ''}${i === 1 ? ' cut' : ''}"><b class="num">${i + 1}</b><i style="background:${t.color}"></i><span>${t.name}</span><span>${t.w}승 ${t.l}패</span>${tap ? '</button>' : '</div>'}`).join('')}</div>`;
  function ranking(tap) { const s = SQUAD.season(), left = SEASON.league(s).games - s.g; return standing(s, SEASON.league(s).name, s.final ? '결승만 남았다' : left ? `남은 경기 ${left} · 2위까지 결승` : '', tap); }
  // 리그 칸을 누르면 아래에 그 리그가 나온다: 지금 리그는 순위, 지난 리그는 그때 결과, 잠긴 리그는 여는 방법
  const stage = () => { const s = SQUAD.season(); return s.over === 1 ? Math.min(SEASON.LAST, s.lv + 1) : s.lv; };
  // 온라인 대회는 아직 없다. 나중에 열릴 자리만 리그 맨 아래에 보여 준다
  const NET = SEASON.LEAGUES.length, champ = () => SQUAD.cups()[SEASON.LAST] > 0;
  const online = () => `<div class="rank"><div class="bar"><h3>온라인 대회</h3><span>준비 중</span></div></div><p class="tx">${champ() ? '챔피언 감독에게 참가 자격이 생겼다. 대회는 아직 준비 중이고, 나중에 업데이트로 열릴 예정이다.' : '다른 감독이 키운 팀과 겨루는 대회. 네 리그에서 모두 우승한 감독만 나갈 수 있다.'}</p><p>${champ() ? '그때까지 팀을 더 키워 두세요.' : '아직 준비 중이고, 나중에 업데이트로 열릴 예정입니다.'}</p>`;
  function result(lv) {
    if (lv === NET) return online();
    const L = SEASON.LEAGUES[lv], r = SQUAD.past(lv), won = SQUAD.cups()[lv] || lv < stage(); if (!r && !won) return `<p class="tx">${SEASON.LEAGUES[lv - 1].name}에서 우승하면 열린다.</p>`;
    if (!r) return `<div class="rank"><div class="bar"><h3>${L.name} 우승</h3></div></div><p class="tx">${L.win}</p><p>결과를 남기기 전에 우승한 리그라 순위표는 없습니다. 다음 리그부터는 모두 남습니다.</p>`;
    const foe = r.final && RIVALS.LIST.find(t => t.id === r.final), [w, l] = r.t.us;
    return `${standing(r, r.over === 1 ? `${L.name} 우승` : `${L.name} ${r.over}위`, `${nth(r.at)} 도전`)}<div class="rec pst"><span>정규 경기<b>${w}승 ${l}패</b></span><span>결승<b>${foe ? `${foe.name}에 ${r.diff ? r.diff + '점 차 ' : ''}${r.over === 1 ? '승리' : '패배'}` : '나가지 못함'}</b></span><span>최다 득점<b>${r.top ? `${r.top[0]} ${r.top[1]}점` : '-'}</b></span><span>가장 많은 관중<b>${r.crowd}명</b></span></div>${r.over === 1 ? `<p class="tx">${L.win}</p>` : ''}`;
  }
  function ranks(view) {
    const s = SQUAD.season(), v = Number.isInteger(view) ? view : s.lv, now = v === s.lv && !(s.over && SQUAD.past(v));
    cover(`<div class="bar"><button data-go="home">뒤로</button><h2>리그</h2><span>${SQUAD.day()}일차</span></div>${ladder(v)}${now ? `${ranking(true)}<p>팀을 누르면 선수 능력치를 볼 수 있다. 2위 안에 들면 결승에 나가고, 우승하면 다음 리그가 열린다. 강등은 없다.</p>` : result(v)}`, run);
    $('cover').classList.add('mg'); $('cover').querySelectorAll('[data-lv]').forEach(b => { b.onclick = () => ranks(+b.dataset.lv); }); $('cover').querySelectorAll('[data-t]').forEach(b => { b.onclick = () => compare(b.dataset.t, '', 'ranks'); });
  }
  // ---------- 능력치 비교 ---------- 우리 팀과 상대 팀이 같은 표를 쓴다. 항목을 누르면 높은 순서로 늘어놓는다. 상대는 오늘 만났을 때의 능력치
  function compare(id = 'us', by = '', from = 'manage', foe = id === 'us' ? SEASON.foe(SQUAD.season()).id : id) {
    const us = id === 'us', r = SQUAD.rival(RIVALS.LIST.find(t => t.id === foe)), KEY = [...P.KEYS, 'all'], name = { ...P.STAT, all: '실력' };
    const row = (p, k, tag = '', plus = 0) => { const q = P.play(p, k); return { p, k, tag, on: tag !== '후보', all: Math.round(P.rate(p, k) + plus), ...Object.fromEntries(P.KEYS.map(x => [x, q[x]])) }; };
    const ours = [...SQUAD.starters().map(([k, p]) => row(p, k, '', SQUAD.linked().includes(p.id) ? STARS.PLUS : 0)), ...SQUAD.bench().map(p => row(p, main(p), '후보'))], them = [...r.players, r.mid].map((p, i) => row(p, p.pos, i < 6 && p.pos === r.ace ? '에이스' : ''));
    const list = us ? ours : them, top = Object.fromEntries(KEY.map(k => [k, Math.max(...list.map(x => x[k]))])), avg = (l, k) => { const a = l.filter(x => x.on); return Math.round(a.reduce((n, x) => n + x[k], 0) / a.length); };
    const mean = (t, l, o) => `<tr class="avg"><th scope="row">${t} 평균</th>${KEY.map(k => `<td${o && avg(l, k) > avg(o, k) ? ' class="hi"' : ''}>${avg(l, k)}</td>`).join('')}</tr>`; if (by) list.sort((a, b) => b[by] - a[by]);
    cover(`<div class="bar"><button data-go="${from}">뒤로</button><h2>능력치 비교</h2></div><div class="two"><button data-t="us" aria-pressed="${us}">우리 팀</button><button data-t="${foe}" aria-pressed="${!us}">${r.name}</button></div>
      <table class="cmp"><thead><tr><th scope="col">이름</th>${KEY.map(k => `<th scope="col"${by === k ? ' aria-sort="descending"' : ''}><button data-k="${k}">${name[k]}</button></th>`).join('')}</tr></thead>
      <tbody>${list.map(x => `<tr class="${x.on ? '' : 'sb'}"><th scope="row">${code(x.k)}<span>${x.p.name}</span>${us ? badge(x.p) : ''}${x.tag ? `<small>${x.tag}</small>` : ''}</th>${KEY.map(k => `<td${x[k] === top[k] ? ' class="hi"' : ''}>${x[k]}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot>${us ? mean('선발', ours) : mean('상대', them, ours) + mean('우리', ours, them)}</tfoot></table><p>${us ? '' : r.habit + '. '}항목을 누르면 높은 순서로 바뀐다. 노란 숫자가 가장 높다.</p>`, run);
    const e = $('cover'); e.classList.add('mg'); e.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => compare(b.dataset.t, by, from, foe); }); e.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => compare(id, by === b.dataset.k ? '' : b.dataset.k, from, foe); });
  }
  // 리그 네 단계가 어디까지 열렸는지. 우승한 곳에는 별이 붙는다
  function ladder(view) { const at = stage(), cups = SQUAD.cups(); return `<ol class="lad">${SEASON.LEAGUES.map((l, i) => `<li class="${i === at ? 'on' : i > at ? 'no' : ''}"${i === at ? ' aria-current="step"' : ''}>${view >= 0 ? `<button data-lv="${i}" aria-pressed="${i === view}">` : ''}${cups[i] || i < at ? cup(i) : ''}<b>${l.name}</b><small>${i < at || cups[i] ? `★ 우승${cups[i] > 1 ? ' ' + cups[i] : ''}` : i === at ? '도전 중' : '잠김'}</small>${view >= 0 ? '</button>' : ''}</li>`).join('')}${view >= 0 ? `<li class="net${champ() ? ' open' : ''}"><button data-lv="${NET}" aria-pressed="${view === NET}">${champ() ? '' : LOCK}<b>온라인 대회</b><small>${champ() ? '참가 자격 획득 · 업데이트로 열릴 예정' : '모든 리그에서 우승하면 참가 자격'}</small></button></li>` : ''}</ol>`; }
  // 리그가 생기기 전부터 하던 사람에게 한 번만 알린다
  function news() { cover(`<h1>동네에서 <br>프로까지</h1>${ladder()}<p class="tx">${SEASON.LEAGUES[0].open}</p><p>리그에서 우승하면 다음 리그가 열립니다.<br>선수와 등급, 도감은 그대로입니다.</p><button class="go2">감독실로</button>`, run); $('cover').querySelector('.go2').onclick = () => { SQUAD.told(); home(); }; }
  // 결말: 시즌을 돌아보고 같은 선수들과 다음 시즌으로 간다
  function ending() {
    const s = SQUAD.season(), up = s.over === 1 && s.lv < SEASON.LAST, all = s.over === 1 && !up, L = SEASON.league(s), to = SEASON.LEAGUES[s.lv + 1], [title, text] = SEASON.ending(s), [w, l] = s.t.us, top = Object.entries(s.pts).sort((a, b) => b[1] - a[1]).map(([id, n]) => [SQUAD.known(id), n]).find(x => x[0]);
    cover(`<div class="bar"><h3>${L.name}${s.at > 1 ? ` · ${nth(s.at)} 도전` : ''}</h3><span>감독 ${SQUAD.coach()}</span></div><h1>${title}</h1><div class="crew">${SQUAD.starters().map(([, p]) => `<span>${img(p)}<small>${p.name}</small></span>`).join('')}</div><p class="tx">${text}</p>${up ? `${ladder()}<p class="tx nx"><b>${to.name}</b> ${to.open}${s.lv ? '' : '<br><b>자동 진행</b> 이제 경기를 자동으로 맡길 수 있다.'}<br><b>새 영입 장소</b> ${PLACE[SQUAD.MORE[s.lv]][0]}</p>` : ''}
      ${up ? '' : `<div class="rec"><span>정규 경기<b>${w}승 ${l}패</b></span><span>최종 순위<b>${s.over}위</b></span><span>개화<b>${s.bloom}명</b></span><span>새로 온 선수<b>${s.sign}명</b></span><span>가장 많은 관중<b>${s.top}명</b></span><span>최다 득점<b>${top ? `${top[0].name} ${top[1]}점` : '-'}</b></span></div>`}
      <button class="go2">${up ? `${to.name}${to.name === '도전컵' ? '으로' : '로'}` : all ? '챔피언으로 다음 시즌' : `${L.name} 다시 도전`}</button><p>${up || all ? `선수와 등급은 그대로 이어진다.${all ? '<br><b>온라인 대회 참가 자격을 얻었다.</b> 나중에 업데이트로 열릴 예정이다.' : ''}` : '강등은 없다. 다시 만나는 상대는 조금 약해진다.'}</p>`, run);
    const e = $('cover'); e.classList.add('end'); SOUND.scene('desk'); if (s.over === 1) { e.classList.add('champ'); SOUND.play('win'); SOUND.play('cheer3'); } e.querySelector('.go2').onclick = () => { SQUAD.nextSeason(); home(); };
  }
  // ---------- 오늘의 훈련 ---------- 대기실 달력에서 하루에 한 번. 하나를 누르면 바로 성장 결과를 본다
  const ICON = {
    attack: '<path d="M6 34 20 20"/><circle cx="27" cy="13" r="8.5" fill="#ffd23f"/><path d="M19 9c5 1 11 6 12 12M9 22l-5 2M18 31l-2 6"/>',
    defense: '<path d="M4 24c6 9 26 9 32 0"/><path d="M4 24l-1 7M36 24l1 7"/><circle cx="20" cy="13" r="8.500" fill="#9cc8ff"/><path d="M12 10c6-2 12 1 15 7"/>',
    gem: '<path d="M8 15 14 7h12l6 8-12 18z" fill="#ffe27a"/><path d="M8 15h24M14 7l6 26 6-26"/><path d="M35 5v6M32 8h6" stroke="#c98200"/>',
    rest: '<path d="M8 15h20v10a9 9 0 0 1-9 9h-2a9 9 0 0 1-9-9z" fill="#c9efe0"/><path d="M28 18h3a5 5 0 0 1 0 10h-3M13 10c-2-3 2-4 0-7M20 10c-2-3 2-4 0-7"/>'
  };
  function training() {
    const g = SQUAD.gemOf(), pick = SQUAD.advise(), sub = { attack: '공격·서브·토스', defense: '리시브·블로킹', gem: P.bud(g) ? `<i class="bud">${g.name}, 개화 직전!</i>` : `${g.name} 혼자 2.5배`, rest: '오늘 몸이 가볍다' };
    cover(`<div class="bar"><button data-go="home">뒤로</button><h2>오늘의 훈련</h2><span>${SQUAD.day()}일차</span></div><p>${SQUAD.tiring() ? '연달아 훈련해 다들 지쳐 간다. 더 하면 오늘 몸이 무겁다.' : '하루에 하나만 고른다. 고르지 않고 경기하면 추천대로 한다. 얼굴은 많이 클 선수.'}</p>
      <div class="tr">${Object.entries(TR).map(([k, n]) => `<button data-train="${k}">${k === pick ? '<em>추천</em>' : ''}<svg viewBox="0 0 40 40" aria-hidden="true">${ICON[k]}</svg><b>${n}</b><span>${sub[k]}</span><span class="w3">${k === 'rest' ? `몸 상태 <b>${SQUAD.body()} → 가벼움</b>` : SQUAD.forecast(k).map(p => `<i>${img(p)}<small>${p.name}</small></i>`).join('')}</span></button>`).join('')}</div>`, run); $('cover').classList.add('mg');
    $('cover').querySelectorAll('[data-train]').forEach(b => { b.onclick = () => grown(b.dataset.train); });
  }
  // 개화 연출: 그림자였던 선수가 빛과 함께 드러나고 등급이 바뀐다. 단추는 처음부터 눌러 넘길 수 있다
  const WOKE = { plain: '이제 알 것 같아요. 공이 어디로 오는지.', bold: '봤죠? 이게 진짜 저예요!', soft: '저를 기다려 주셔서 고마워요.', bright: '감독님! 지금 몸이 날아갈 것 같아요!', cool: '…이제야 시작이네요.', shy: '저, 조금은 자신 있어도 되는 거죠?' };
  function bloomed(g, label, next) {
    SOUND.play('bloom'); const p = g.p, { from, to, up } = g.bloom, gc = x => gcls({ pot: 35 + P.GRADE.indexOf(x) * 5 });
    cover(`<div class="fx" aria-hidden="true"><div class="ray"></div>${petals(16)}</div>
      <h1>개화!</h1><div class="bf">${img(p)}</div><p class="bn"><b>${p.name}</b> ${pos(p.main || p.pos)}</p>
      <div class="bg">${from === to ? '' : `<span class="g ${gc(from)}">${from}</span><u>→</u>`}<span class="g new ${gc(to)}">${to}</span></div>
      <blockquote>“${WOKE[p.look.mood]}”</blockquote><p>${Object.entries(up).map(([k, n]) => `${P.STAT[k]} <b class="num">+${n}</b>`).join(' · ')}${from === to ? '' : ' · 이제 더 빨리 자란다'}</p>${skill(p)}<button class="go2">${label}</button>`, run);
    $('cover').classList.add('blm'); $('cover').querySelector('.go2').onclick = e => { e.target.disabled = true; next(); };
  }
  function grown(kind) {
    const was = power(), sum = g => Object.values(g.up).reduce((a, b) => a + b, 0), all = SQUAD.train(kind).filter(sum), b = all.find(g => g.bloom), show = () => growth(kind, was, all); b ? bloomed(b, '오늘의 성장 보기', show) : show();
  }
  function growth(kind, was, got) {
    SOUND.play('up');
    const sum = g => Object.values(g.up).reduce((a, b) => a + b, 0), all = got.filter(sum).sort((a, b) => sum(b) - sum(a)), now = power();
    const list = `<div class="grow"><div class="bar"><h3>오늘의 성장</h3><span>전력 <b class="num">${was}${now > was ? ' → ' + now : ''}</b></span></div>${all.length ? all.slice(0, 6).map((g, i) => `<div class="gr" style="animation-delay:${.15 + i * .12}s"><span class="f">${img(g.p)}</span><div><b>${g.p.name}</b> ${badge(g.p)}${g.bloom ? ' <em class="tt">개화</em>' : ''}${g.first ? '' : ' <small>후보</small>'}<br>${Object.entries(g.up).map(([k, n]) => `<span class="ch">${P.STAT[k]} <u data-to="${g.p[k]}" data-up="${n}">${g.p[k]}</u> <i>+${n}</i><s style="--a:${g.p[k] - n}%;--b:${Math.min(100, g.p[k])}%"></s></span>`).join('')}</div></div>`).join('') : '<p>아직 눈에 띄는 변화는 없다.</p>'}${all.length > 6 ? `<p>그 밖에 ${all.length - 6}명도 조금씩 늘었다.</p>` : ''}</div>`;
    cover(`<h1>${TR[kind]}</h1>${list}<p>오늘 몸 상태 <b class="num">${SQUAD.body()}</b></p><button class="go2" data-go="home">감독실로</button>`, run); $('cover').classList.add('mg'); tally();
  }
  // 숫자가 줄마다 차례로 올라간다
  function tally() {
    if (calm || Q.has('manual')) return; const u = [...$('cover').querySelectorAll('u[data-to]')], at = x => 350 + [...$('cover').querySelectorAll('.gr')].indexOf(x.closest('.gr')) * 130, t0 = performance.now(), rung = new Set();
    const tick = t => { let more = false; for (const x of u) { if (!x.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0 - at(x)) / 450)); x.textContent = Math.round(x.dataset.to - x.dataset.up * (1 - k)); if (k > 0 && !rung.has(at(x))) { rung.add(at(x)); SOUND.play('tap'); } more ||= k < 1; } if (more) requestAnimationFrame(tick); }; tick(t0);
  }
  $('fps').hidden = !Q.has('fps') && !Q.has('seed'); // 속도를 잴 때만 주소에 ?fps를 붙여 본다
  globalThis.AUTO = auto;
  paint();
  SCENE.setRate(+Q.get('rate') || 1); safeHome(); if (auto) run();
}
