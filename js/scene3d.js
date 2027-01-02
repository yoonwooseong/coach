// 엔진 이벤트를 3D로 재생한다. ui.js가 쓰는 SCENE을 내놓는다.
// 시간: clock은 경기 시계, gate는 시계가 넘지 못하는 선. 이벤트마다 동작과 공 경로를 미래 시각으로 예약하고 until(t)로 기다린다.
// 레인은 양 팀 모두 화면 기준이다: 왼쪽 = +x
import { prize, setPrize, snow, judge, setCrowd, setHall, setBoards, V, $, calm, lerp, clamp, ease, R, scene, cam, sun, ball, trail, ring, ring2, bits } from './gym3d.js';
import { wearOf, detailOf, sigOf, actors, spare, pose, ground, makeActor, dropActor, place, watch, at, NAMES } from './body3d.js';

const Q = new URLSearchParams(location.search), G = 9.8, NET = 2.24, HIT = 1.72;
const PACE = 1.35, SLOW = .45, THINK = .03; // 평소, 결정적 순간, 선택을 기다릴 때의 배속
const LANE = { left: 2.9, mid: .25, right: -2.9, back: -1.1 };
const FORM = { // 우리 코트 기준 [x, 네트에서 거리]
  receive: { OH: [3, 6], L: [0, 7], OH2: [-3, 6], S: [-1.4, 1.8], MB: [1.2, 1.9], OP: [-3.7, 3] },
  defend: { OH: [2.7, 1.5], MB: [.1, 1.4], OP: [-2, 1.5], S: [-1.6, 4.2], L: [.6, 7], OH2: [-3, 6.2] },
  approach: { OH: [3.3, 4.6], MB: [.8, 3.3], OP: [-3.2, 4.6], OH2: [-1.3, 6.8], L: [.8, 5.6], S: [2.2, 2.4] }
};
let clock = 0, gate = 0, real = 0, waits = [], timers = [], segs = [], hits = [], holder = null, dead = null, thinking = false, rate = 1, shakeOn = true, phase = { k: 'game' }, teams;
const dirOf = s => s ? 1 : -1; // 그 팀 코트의 z 부호
// 정식 경기의 역할표(engine.js at): 지금 그 일을 맡은 선수. 짧은 경기는 없고, 포지션이 곧 역할이다
let cast = null;
const act = (s, pos) => cast ? actors.find(a => a.p === cast[s][pos]) : actors.find(a => a.team === s && a.p.pos === ({ FR: 'OP', BR: 'S' }[pos] || pos));
const ROLE = ['S', 'OH', 'OH2', 'MB', 'OP', 'L'], roleOf = a => cast ? ROLE.find(k => cast[a.team][k] === a.p) || a.p.pos : a.p.pos;
// 아포짓이 뒷줄이면 세터가 오른쪽 앞을 맡고 아포짓은 물러선다
const BACK = { receive: { OP: [-4, 4.2] }, defend: { S: [-2, 1.5], OP: [-1.6, 4.2] }, approach: { OP: [-3.2, 5] } };
const spot = (name, a) => { const k = roleOf(a); return (cast && cast[a.team].BR === cast[a.team].OP && BACK[name][k]) || FORM[name][k]; };
const who = p => actors.find(a => a.p === p);
const until = t => new Promise(res => { gate = Math.max(clock, t); waits.push({ t: gate, res }); });
const wait = d => new Promise(res => timers.push({ t: real + d, res }));

// ---------- 동작 ----------
// 동작 = { t 시작, end 이때까지는 다른 동작을 받지 않음, start(a) 시작할 때 한 번, f(t, from) → 그 순간의 { x, z, yaw, keys, u, h, watch } }
const base = a => a.team ? Math.PI : 0;
function give(a, m) {
  m.t = Math.max(m.t, clock, a.busy || 0); a.plan = a.plan.filter(q => q.t < m.t); a.plan.push(m); if (m.end) a.busy = m.end; return m;
}
function apply(a, m, t, from) {
  const s = m.f(t, from); place(a, s.x, s.z, s.yaw); pose(a, s.keys, s.u);
  if (s.calm) a.bones.spine.rotateX(Math.sin(real * 2.4 + a.i) * .03); if (s.watch) watch(a); return s.h || 0;
}
function step(a) {
  while (a.plan.length && clock >= a.plan[0].t) {
    const r = a.root; a.from = { x: r.position.x, z: r.position.z, yaw: r.rotation.y }; a.was = {};
    for (const b of NAMES) if (a.bones[b]) a.was[b] = a.bones[b].quaternion.clone();
    a.cur = a.plan.shift(); a.since = clock; a.ox = a.oz = 0; a.h0 = a.hh || 0; a.cur.start?.(a.from);
  }
  const k = ease(clamp((clock - a.since) / .16)), h = a.hh = lerp(a.h0 || 0, apply(a, a.cur, clock, a.from), k); a.root.position.x += a.ox || 0; a.root.position.z += a.oz || 0;
  if (k < 1 && a.was) for (const b in a.was) a.bones[b].quaternion.slerp(a.was[b], 1 - k); // 앞 동작에서 부드럽게 이어 붙인다
  ground(a, h);
}
// 같은 팀끼리 몸이 겹치면, 공을 다루지 않는 쪽이 살짝 비켜 준다
const ROOM = .72;
function spread(dt) {
  const k = 1 - Math.exp(-dt * 9);
  for (const a of actors) {
    if (!a.cur?.soft) continue; let x = 0, z = 0;
    for (const b of actors) { if (b === a || b.team !== a.team) continue; let dx = a.root.position.x - b.root.position.x, dz = a.root.position.z - b.root.position.z; const d = Math.hypot(dx, dz); if (d >= ROOM) continue; if (d < .05) { dx = a.i < b.i ? 1 : -1; dz = 0; } const w = (ROOM - d) * (b.cur?.soft ? .6 : 1.1) / (d < .05 ? 1 : d); x += dx * w; z += dz * w; }
    a.ox = (a.ox || 0) + x * k; a.oz = (a.oz || 0) + z * k;
  }
}
// 미래의 접점: 동작을 그 시각으로 돌려 손 위치를 읽는다. 다음 step에서 원래 자세로 돌아온다
function contact(a, m, t, get) {
  const r = a.root, x = r.position.x, z = r.position.z, yaw = r.rotation.y, from = { x, z, yaw }, was = {};
  for (const b of NAMES) if (a.bones[b]) was[b] = a.bones[b].quaternion.clone();
  const y = r.position.y; m.start?.(from); ground(a, apply(a, m, t, from)); const p = get(a);
  for (const b in was) a.bones[b].quaternion.copy(was[b]); place(a, x, z, yaw); r.position.y = y; r.updateMatrixWorld(true); return p;
}
const armsOf = a => at(a, 'rightLowerArm', 'leftLowerArm', 'rightHand', 'leftHand').add(V(0, .15, -.04 * dirOf(a.team)));
const fingers = a => at(a, 'rightMiddleProximal', 'leftMiddleProximal').add(V(0, .12, 0));
const spikeHand = a => at(a, 'rightMiddleProximal').add(V(0, .07, -.13 * dirOf(a.team)));
const palm = a => at(a, 'leftMiddleProximal').add(V(0, .13, 0));

const near = (a, b) => b + Math.atan2(Math.sin(a - b), Math.cos(a - b)); // b에서 가장 가까운 방향의 각도
// 걸어가기: 멀면 그쪽을 보고 달리고 가까우면 옆걸음. mood는 도착 후 자세
function walk(a, x, z, t = clock, mood = 'ready') {
  let keys, dur, head, run, b = base(a);
  return { t, soft: true, start(f) {
    const d = Math.hypot(x - f.x, z - f.z); dur = d < .2 ? .25 : Math.max(.4, d / 4.3); run = d > 2; head = near(Math.atan2(x - f.x, z - f.z), b); this.t0 = Math.max(this.t, clock);
    keys = [[0, 'ready']]; const A = run ? ['runL', 'runR'] : ['sideA', 'sideB']; if (d >= .2) for (let u = .16, i = 0; u < dur - .1; u += .2, i++) keys.push([u, A[i % 2]]); keys.push([dur + .1, mood], [dur + 99, mood]);
  }, f(t, f) {
    const u = t - this.t0, k = ease(clamp(u / dur)), w = run ? Math.min(ease(clamp(u / .2)), ease(clamp((dur - u) / .25))) : 0;
    return { x: lerp(f.x, x, k), z: lerp(f.z, z, k), yaw: lerp(lerp(near(f.yaw, b), b, ease(clamp(u / .3))), head, w), keys, u, watch: w < .3, calm: k === 1 };
  } };
}
const stand = (a, mood, t = clock, yaw) => ({ t, soft: true, f: (now, f) => ({ x: f.x, z: f.z, yaw: lerp(near(f.yaw, base(a)), base(a) + (yaw || 0), ease(clamp((now - t) / .4))), keys: [[0, mood], [99, mood]], u: 0, calm: true }) });
const form = (s, name, t, skip = []) => { for (const pos in FORM[name]) { const a = act(s, pos); if (!skip.includes(a)) give(a, walk(a, spot(name, a)[0], dirOf(s) * spot(name, a)[1], t)); } };

// 공을 T에 팔로 받는다. (x, z)는 몸 위치. hard면 몸을 던진다. miss면 못 받고 쓰러진다
function dig(a, x, z, T, hard, push, t = clock) {
  const d = dirOf(a.team), b = base(a), turn = clamp(x * d * .12, -.4, .4);
  return { t, end: T + .45, f: (now, f) => {
    const k = ease(clamp((now - t) / (T - t - .06))), s = push ? .45 * ease(clamp((now - T) / .22)) : 0, far = Math.hypot(x - f.x, z - f.z) > .5;
    return { x: lerp(f.x, x, k), z: lerp(f.z, z, k) + d * s, yaw: lerp(near(f.yaw, b), b + turn, k), watch: true, u: now - T, keys: hard
      ? [[-9, 'ready'], [-.6, far ? 'sideA' : 'low'], [-.4, far ? 'sideB' : 'low'], [-.2, 'low'], [-.05, 'lunge'], [.2, 'lunge'], [.5, 'low'], [99, 'ready']]
      : [[-9, 'ready'], [-.9, far ? 'sideA' : 'ready'], [-.6, far ? 'sideB' : 'low'], [-.28, 'low'], [-.1, 'dig'], [0, 'dig'], [.2, 'digUp'], [.42, 'digUp'], [.8, 'ready'], [99, 'ready']] };
  } };
}
// 슈퍼 디그: (x, z)로 오는 공을 향해 달리다 몸을 날린다. 몸은 공보다 1m쯤 못 미친 곳에 온다
function dive(a, x, z, T) {
  const t = clock, b = base(a), f0 = a.root.position, dx = x - f0.x, dz = z - f0.z, n = Math.max(.01, Math.hypot(dx, dz)), yaw = near(Math.atan2(dx, dz), b), go = Math.max(0, n - 1.05);
  return { t, end: T + 1.15, f: (now, f) => {
    const u = now - T, k = clamp((now - t) / (T - t)), s = .5 * ease(clamp(u / .35)); // 받은 뒤에도 조금 미끄러진다
    return { x: f.x + dx / n * (go * k + s), z: f.z + dz / n * (go * k + s), yaw: lerp(lerp(near(f.yaw, b), yaw, ease(clamp((now - t) / .15))), b, ease(clamp((u - .7) / .4))), u, h: hop(u, -.24, .1, .22), watch: u < -.25 || u > .8,
      keys: [[-9, 'ready'], [-.42, 'low'], [-.28, 'runL'], [-.06, 'dive'], [.08, 'dive'], [.3, 'slide'], [.55, 'slide'], [.85, 'low'], [1.15, 'ready'], [99, 'ready']] };
  } };
}
// 세터: 공이 오는 쪽을 보다가 자기 왼쪽을 향해 돌아선다. 오른쪽 공격수에게는 등 뒤로 올린다
function toss(a, x, z, T) {
  const t = clock, b = base(a);
  return { t, end: T + .45, f: (now, f) => {
    const go = ease(clamp((now - t) / (T - t - .4))), run = Math.hypot(x - f.x, z - f.z) > 1, d = T - t;
    return { x: lerp(f.x, x, go), z: lerp(f.z, z, go), yaw: lerp(lerp(near(f.yaw, b), b + 2.3, go), b + 1.5, ease(clamp((now - T + .5) / .42))), watch: now < T - .3 || now > T + .5, u: now - T,
      keys: [[-d, 'ready'], [-d * .8, run ? 'runL' : 'sideA'], [-d * .64, run ? 'runR' : 'sideB'], [-d * .5, run ? 'runL' : 'sideA'], [-.45, 'ready'], [-.3, 'handsUp'], [-.1, 'setLow'], [0, 'handsUp'], [.14, 'setPush'], [.42, 'setPush'], [.8, 'ready'], [99, 'ready']] };
  } };
}
const hop = (t, a, b, h) => t < a || t > b ? 0 : h * 4 * ((t - a) / (b - a)) * (1 - (t - a) / (b - a));
const SPIKE = [[0, 'ready'], [.28, 'runL'], [.5, 'runR'], [.72, 'runL'], [.98, 'plant'], [1.12, 'plant'], [1.28, 'rise'], [1.58, 'cock'], [HIT, 'hit'], [1.88, 'follow'], [2.12, 'land'], [2.35, 'land'], [2.7, 'ready'], [99, 'ready']];
const TIP = [...SPIKE.slice(0, 7), [1.58, 'cock'], [HIT, 'tip'], [1.92, 'tip'], ...SPIKE.slice(10)];
// 공격: 시작 시각 off에서 HIT초 뒤에 때린다. turn은 때리는 방향으로 몸을 트는 각도(나중에 정해진다)
function attack(a, x, depth, off, late = .6) {
  const d = dirOf(a.team), b = base(a), t = Math.max(off, clock), at0 = clamp(t - off, 0, late); // 도움닫기 중간부터 시작할 수도 있다
  return { t, end: off + 2.35, turn: 0, tip: false, f(now, f) {
    const u = now - off, go = clamp((u - at0) / (.98 - at0)), air = clamp((u - 1.12) / 1), head = near(Math.atan2(x - f.x, d * depth - f.z), b), side = clamp(head - b, -.7, .7) * (1 - ease(clamp((u - .7) / .4)));
    return { x: lerp(f.x, x, go), z: lerp(f.z, d * depth, go) - d * air * .85, yaw: lerp(near(f.yaw, b), b + side, ease(clamp((u - at0) / .2))) + this.turn * ease(clamp((u - 1.56) / .16)), keys: this.tip ? TIP : SPIKE, u, h: hop(u, 1.14, 2.14, .82), watch: u < .5 || u > 2.3 };
  } };
}
const BLOCK = [[0, 'ready'], [.35, 'ready'], [.5, 'sideA'], [.65, 'sideB'], [.8, 'sideA'], [.95, 'sideB'], [1.14, 'blockDip'], [1.27, 'blockDip'], [1.5, 'block'], [1.92, 'block'], [2.1, 'land'], [2.25, 'land'], [2.5, 'ready'], [99, 'ready']];
const PULL = [...BLOCK.slice(0, 8), [1.48, 'block'], [1.6, 'block'], [1.74, 'pull'], [1.95, 'pull'], ...BLOCK.slice(10)]; // 손을 올렸다가 때리는 순간 치운다
function block(a, x, off, pull) {
  const t = Math.max(clock, off + .28), b = base(a), z = dirOf(a.team) * .5;
  return { t, end: off + 2.2, f: (now, f) => { const u = now - off, go = ease(clamp((now - t) / Math.max(.34, off + 1.2 - t))); return { x: lerp(f.x, x, go), z: lerp(f.z, z, go), yaw: lerp(near(f.yaw, b), b, go), keys: pull ? PULL : BLOCK, u, h: hop(u, 1.32, 2.06, .58), watch: u < 1.2 || u > 2.2 }; } };
}
const JUMP_SERVE = [[0, 'hold'], [.35, 'hold'], [.55, 'dip'], [.78, 'lift'], [.95, 'lift'], [1.14, 'runL'], [1.36, 'plant'], [1.5, 'plant'], [1.66, 'rise'], [1.96, 'cock'], [2.1, 'hit'], [2.26, 'follow'], [2.5, 'land'], [2.7, 'land'], [3, 'ready'], [99, 'ready']];
const FLOAT_SERVE = [[0, 'hold'], [.35, 'hold'], [.55, 'dip'], [.78, 'lift'], [.95, 'lift'], [1.25, 'standCock'], [1.4, 'standCock'], [1.55, 'standHit'], [1.75, 'follow'], [2.1, 'ready'], [99, 'ready']];
const SERVE_X = -2.6, TOSS = .75;
function serveMove(a, power, t0) {
  const d = dirOf(a.team), b = base(a);
  return { t: clock, end: t0 + (power ? 2.65 : 1.8), f: now => { const u = now - t0, back = power ? lerp(1.7, .3, clamp((u - .95) / .41)) - clamp((u - 1.5) / 1) * .85 : lerp(1.7, .75, ease(clamp((u - .2) / 1.1)));
    return { x: SERVE_X * -d, z: d * (9 + back), yaw: b, keys: power ? JUMP_SERVE : FLOAT_SERVE, u, h: power ? hop(u, 1.52, 2.52, .85) : 0, watch: u > 2.6 }; } };
}

// ---------- 공 ----------
const arcOf = s => s.flat ? 0 : G * (s.b - s.a) ** 2 / 2;
// 구간 추가. 네트를 넘는 공이 너무 낮으면 min 높이를 지나도록 휘게 한다
function fly(b, q, o = {}) {
  const l = segs[segs.length - 1], s = { a: o.a ?? (l ? l.b : clock), b, p: (o.p || l.q2 || l.q).clone(), q: q.clone(), ...o }; s.p = s.p.clone(); s.arc ??= arcOf(s);
  if (s.p.z * s.q.z < 0 && !o.free) { const f = s.p.z / (s.p.z - s.q.z), y = lerp(s.p.y, s.q.y, f) + s.arc * f * (1 - f), min = o.min || 2.46; if (y < min || o.min) s.arc = (min - lerp(s.p.y, s.q.y, f)) / (f * (1 - f)); }
  segs.push(s); return s;
}
// 날아가는 공의 도착점을 옮긴다(공격 종류가 늦게 정해질 때). 남은 시간 동안 조금씩 휜다
function bend(s, q) { s.fix = q.clone().sub(s.q); s.t = clock; s.q2 = q.clone(); }
function ballAt(t, v) {
  if (holder && (!segs.length || t < segs[0].a)) return v.copy(palm(holder));
  const s = segs.find(s => t < s.b) || (dead ? null : segs[segs.length - 1]); if (!s && !dead) return v;
  if (s) { const f = clamp((t - s.a) / (s.b - s.a)); v.lerpVectors(s.p, s.q, f); v.y += s.arc * f * (1 - f); if (s.fix) v.addScaledVector(s.fix, ease(clamp((t - s.t) / (s.b - s.t)))); return v; }
  const b = t - dead.t, l = segs[segs.length - 1], n = Math.max(.5, Math.hypot(l.q.x - l.p.x, l.q.z - l.p.z)), k = Math.min(1, n / 3) * 4.4 * (1 - Math.exp(-b));
  return v.set(l.q.x + (l.q.x - l.p.x) / n * k, .12 + Math.abs(Math.sin(b * 3.4)) * 1.5 * Math.exp(-b * 1.1), l.q.z + (l.q.z - l.p.z) / n * k);
}
// s: 소리 이름(sound.js)
const touch = (t, p, k, down, s = down ? 'floor' : 'bump') => { hits.push({ t, p: p.clone(), k, down, s }); hits.sort((a, b) => a.t - b.t); };
// 공이 바닥에 떨어져 랠리가 끝난다
function drop(t, p, o, k = 1) { fly(t, p, o); dead = { t, p: p.clone() }; touch(t, p, k, true); }
const rnd = n => (Math.random() - .5) * 2 * n;

// ---------- 이벤트 ----------
let cur = {}; // 지금 공격: { hit 공격수, m 동작, off, T 때리는 시각, lane, blockers, seg }
const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
function pop(txt, sub, col, mini) { const e = $('pop'); e.className = mini ? 'mini' : ''; e.textContent = txt; if (sub) { const s = document.createElement('small'); s.textContent = sub; e.append(s); } e.style.color = col || '#fff'; replay(e, 'on'); }
// 증명사진: 명단 카드에 쓴다. 경기장 밖 높은 곳에 세워 놓고 한 장 찍는다
export function portrait(a, { w = 240, h = 280, yaw = .35, far = 2.15, up = .03, pose: ps = 'calm', bg = '#b9d3d8' } = {}) {
  const c = document.createElement('canvas'), b = scene.background, f = [scene.fog.near, scene.fog.far]; c.width = w; c.height = h; scene.background = b.clone().set(bg); scene.fog.near = 900; scene.fog.far = 999;
  place(a, 0, 0, 0); pose(a, [[0, ps], [9, ps]], 0); ground(a, 0); a.root.position.set(0, 40, 0); a.root.updateMatrixWorld(true); for (const q of actors) q.root.visible = q === a; for (const r of a.vrm.parts) { r.n.geometry = r.near; r.n.visible = true; } for (const m of a.vrm.lines || []) m.visible = true; a.near = undefined;
  a.vrm.springBoneManager?.reset(); a.vrm.update(0); const H = at(a, 'head'); cam.position.set(H.x + Math.sin(yaw) * far, H.y + .1, H.z + Math.cos(yaw) * far); cam.fov = 26; cam.lookAt(H.x, H.y + up, H.z); cam.updateProjectionMatrix(); R.render(scene, cam);
  const W = R.domElement.width, T = R.domElement.height, s = Math.min(W, T * w / h), t = s * h / w; c.getContext('2d').drawImage(R.domElement, (W - s) / 2, (T - t) / 2, s, t, 0, 0, w, h);
  scene.background = b; [scene.fog.near, scene.fog.far] = f; for (const q of actors) q.root.visible = true; return c.toDataURL('image/jpeg', .88);
}
// 컷인: 그 선수의 지금 얼굴을 3D로 한 장 찍어 띠에 넣는다. 끝날 때까지 경기 시계는 멈춘다
async function cutin(a, line, color, tag = '') {
  const e = $('cutin'), c = e.querySelector('.face'), g = c.getContext('2d'), p = cam.position.clone(), q = cam.quaternion.clone(), fov = cam.fov, seen = actors.map(b => b.root.visible), sh = sun.shadow.needsUpdate;
  for (const b of actors) b.root.visible = b === a; for (const r of a.vrm.parts) { r.n.geometry = r.near; r.n.visible = true; } a.near = undefined;
  const em = a.vrm.expressionManager; em?.setValue('angry', .6); em?.setValue('aa', .25); refresh(a, 0);
  const h = at(a, 'head').add(V(0, .06, 0)), f = V(0, 0, 1).applyQuaternion(a.bones.head.getWorldQuaternion(cam.quaternion.clone())).setY(0).normalize(), side = V(f.z, 0, -f.x);
  cam.position.copy(h).addScaledVector(f, 1.4).addScaledVector(side, phase.k === 'save' ? .35 : -.5).add(V(0, -.08, 0)); cam.lookAt(h); cam.fov = 34; cam.updateProjectionMatrix(); ball.visible = false; for (const m of [ring, ring2, ...trail, ...bits]) m.visible = false;
  R.render(scene, cam); const w = R.domElement.width, H = R.domElement.height, s = Math.min(w, H * c.width / c.height), t = s * c.height / c.width; g.drawImage(R.domElement, (w - s) / 2, (H - t) / 2, s, t, 0, 0, c.width, c.height);
  cam.position.copy(p); cam.quaternion.copy(q); cam.fov = fov; cam.updateProjectionMatrix(); ball.visible = true; actors.forEach((b, i) => { b.root.visible = seen[i]; }); sun.shadow.needsUpdate = sh;
  e.style.background = color || teams[a.team].color; e.querySelector('small').textContent = tag + (tag ? '' : globalThis.DATA.posName[a.p.pos] + ' ') + a.p.name; e.querySelector('b').textContent = line; replay(e, 'on'); await wait(.8);
}
const saveCam = (a, t) => { phase = { k: 'save', a, from: t - .34, to: t + .5 }; };
async function superDig(a) { SND.cheer(); pop('슈퍼 디그!', `${a.p.name}, 몸을 날려 살렸다`, '#ffd23f'); $('pop').classList.add('sup'); replay($('lines'), 'on'); await wait(.3); await cutin(a, a.p.pos === 'L' ? a.p.line : '아직 안 끝났어!'); }
// 새 랠리: 중계 화면이 바뀌듯 모두 제자리에 세우고 서버에게 공을 준다
let readyFor = null;
function ready(s, server) {
  if (readyFor === server && server) return; readyFor = server; segs = []; hits = []; dead = null; cur = {}; phase = { k: 'serve', s }; shot = '';
  for (const a of actors) {
    a.plan = []; a.busy = 0; a.was = null; const [x, z] = spot(a.team === s ? 'defend' : 'receive', a), d = dirOf(a.team), sv = a.p === server;
    a.cur = sv ? { f: () => ({ x: SERVE_X * -d, z: d * 10.7, yaw: base(a), keys: [[0, 'hold'], [99, 'hold']], u: 0, calm: true }) } : { f: () => ({ x, z: d * z, yaw: base(a), keys: [[0, 'ready'], [99, 'ready']], u: 0, calm: true, watch: true }) };
    a.from = { x: 0, z: 0, yaw: base(a) }; a.since = -9; a.fresh = true; a.ox = a.oz = a.h0 = 0; a.cur.soft = !sv; if (sv) holder = a; step(a);
  }
}
// 코트 안팎의 선수를 바꾼다. 모델은 이미 만들어 두었다
function change(go) { for (const g of go) { const i = actors.findIndex(a => a.p === g.out), j = spare.findIndex(a => a.p === g.in), t = teams[g.side]; if (i < 0 || j < 0) continue; const a = spare[j], b = actors[i]; actors[i] = a; spare[j] = b; [a.i, b.i] = [b.i, a.i]; hide(b); a.root.visible = true; teams[g.side] = { ...t, players: t.players.map(p => p === g.out ? g.in : p), mid: g.out }; } }
const play = {
  async start(e) { cast = e.at; readyFor = null; SND.play('start'); ready(e.serve, e.next); pop(e.final ? '결승전' : '경기 시작', e.final ? `${e.to}점을 먼저 내면 우승!` : e.form > 0 ? '푹 쉬어 몸이 가볍다!' : e.form < 0 ? '다들 지쳐 보인다' : e.habit || `${e.to}점 1세트`); await until(clock + 1.2);
    // 상대 에이스 소개
    const ace = actors.find(a => a.team === 1 && a.p.pos === teams[1].ace); if (ace) { SND.play('ask'); await cutin(ace, ace.p.line, `linear-gradient(100deg,${teams[1].dark},${teams[1].color})`, '상대 에이스 '); } },
  async serve(e) {
    if (!(e.side === 0 && e.kind === 'power' && lit === GLOW.ace[2])) tint('#ffb347');
    ready(e.side, e.who); const a = who(e.who), d = dirOf(e.side), power = e.kind === 'power', t0 = clock - (e.side ? .15 : .3), T = t0 + (power ? 2.1 : 1.55), m = give(a, serveMove(a, power, t0));
    const up = contact(a, m, t0 + TOSS, palm), sv = contact(a, m, T, spikeHand); fly(T, sv, { a: t0 + TOSS, p: up }); touch(T, sv, power ? .95 : .2, false, power ? 'power' : 'bump');
    const r = who(e.target), R0 = T + (power ? .7 : 1.35), x = r.root.position.x * .85 + rnd(.5), z = (r.root.position.z + rnd(.35)) * (e.kind === 'short' ? .68 : 1); readyFor = null;
    give(a, walk(a, spot('defend', a)[0], d * spot('defend', a)[1], m.end));
    const o = { hot: power, big: power, min: power ? 2.5 : 0 };
    if (e.out) {
      if (Math.random() < .45) { const n = V(lerp(sv.x, x, .55), 1.75, d * .14); fly(T + (power ? .45 : .7), n, { ...o, free: true, arc: power ? .2 : 1.2 }); const D = segs[1].b; touch(D, n, .3, false, 'set'); drop(D + .5, V(n.x + .15, .12, d * .9), {}, .2); }
      else drop(R0 + .15, V(x * .8, .12, -d * 10.3), { ...o, min: 2.9 }, .3);
      await until(dead.t + .25); return;
    }
    if (e.ace) { const side = x > 0 ? -1 : 1; give(r, dig(r, x + side * .5, z, R0, true, false, T + .05)); drop(R0, V(x + side * 1.5, .12, z - d * .5), { ...o }); await until(T); phase = { k: 'game' }; await until(R0 + .35); return; }
    const g = give(r, dig(r, x, z, R0, false, power, T + .05)), p = contact(r, g, R0, armsOf); fly(R0, p, o); touch(R0, p, power ? .8 : .25); await until(T); phase = { k: 'game' }; await until(R0);
  },
  // 받은 공이 세터에게 간다. 리시브 등급이 낮을수록 세터가 네트에서 멀어지고 늦게 잡는다
  async receive(e) {
    phase = { k: 'game' }; const a = who(e.who), s = e.side, d = dirOf(s), set = act(s, e.who.pos === 'S' ? 'L' : 'S'), off = { A: 0, B: .8, C: 2 }[e.grade];
    if (!e.sup) { const g = { A: ['완벽한 리시브', '#7dffb0'], B: ['리시브', '#fff'], C: ['흔들렸다!', '#ffb03f'] }[e.grade]; pop(g[0], '', g[1], true); }
    const x = d * .45 + off * .4 * (a.root.position.x < 0 ? -1 : 1), z = d * (1.1 + off + (e.who.pos === 'S' ? 1.6 : 0)), T = clock + (e.grade === 'C' ? 1.75 : 1.55) + (e.who.pos === 'S' ? .2 : 0);
    const m = give(set, toss(set, x, z, T)), p = contact(set, m, T, fingers); fly(T, p); touch(T, p, .15, false, 'set'); cur = { s, T0: T, set, setM: m, grade: e.grade };
    form(s, 'approach', clock, [set, a]); give(a, walk(a, spot('approach', a)[0], d * spot('approach', a)[1], a.busy));
    form(1 - s, 'defend', clock);
    // 가운데 공격수는 토스 전에 먼저 뛰어든다. 안 올려 주면 그대로 미끼가 된다
    if (e.grade !== 'C') { const mb = act(s, 'MB'), o = T + .62 - HIT; cur.quick = give(mb, attack(mb, x - d * 1.05, 1.55, o)); cur.quickOff = o; }
    await until(T - .1);
  },
  async set(e) {
    const s = e.side, d = dirOf(s), h = who(e.hitter), quick = e.lane === 'mid'; let off, m;
    if (quick && cur.quick) { m = cur.quick; off = cur.quickOff; } else { off = cur.T0 - (e.zero ? .82 : .4); m = give(h, attack(h, LANE[e.lane], e.lane === 'back' || e.far ? 3.95 : e.zero ? 3.7 : 1.75, off, e.zero ? .8 : .6)); } // 제로: 이미 달리던 중이라 토스하자마자 뜬다
    const T = off + HIT, q = contact(h, m, T, spikeHand); cur = { ...cur, e, hit: h, m, off, T, lane: e.lane, p: q, seg: fly(T, q) };
    // 후위 공격이면 세터는 올린 뒤 달려올 길에서 비킨다
    { const u = cur.set, ux = u.root.position.x; if (e.lane === 'back' && u !== h) give(u, walk(u, clamp(q.x + (ux > q.x ? 1.7 : -1.7), -3.6, 3.6), d * 1.9)); }
    // 블로커: 따라붙은 사람은 때리는 곳으로, 속은 사람은 처음 노린 곳으로 뛴다
    const o = 1 - s, mb = act(o, 'MB'), wing = act(o, e.lane === 'left' ? 'OH' : 'FR'), cx = q.x - Math.sign(q.x) * .3, out = Math.sign(cx) || 1, list = e.n === 2 ? [[mb, cx - out * .34], [wing, cx + out * .34]] : e.n === 1 ? [[e.zero ? wing : mb, cx]] : [];
    if (quick && e.n === 2) list[1][1] = Math.min(cx - .4, wing.root.position.x + 1.3), list[0][1] = cx + .2; // 속공은 빨라서 날개 블로커가 다 못 따라온다
    cur.blockers = list.map(([b, x]) => { const k = give(b, block(b, x, off, e.pull)); return { b, k, x }; });
    if ((!e.n || e.zero) && e.blk !== 'dig') give(mb, block(mb, quick || e.zero ? LANE[e.blk] * .4 : LANE[e.blk] * .9, off));
    // 막으러 가지 않는 날개 선수는 네트에서 물러나 수비한다
    for (const [n, x, z] of [['OH', 3, 4.9], ['FR', -3.1, 3.9]]) { const b = act(o, n); if (!list.some(l => l[0] === b)) give(b, walk(b, x, dirOf(o) * z)); }
    const cover = act(s, 'L'); if (cover !== cur.set) give(cover, walk(cover, q.x * .55, d * (e.lane === 'back' || e.zero || e.far ? 6 : 3.9), clock + .2)); // 리베로는 블로킹에 걸린 공에 대비한다
    phase = { k: s ? 'guard' : 'spike', x: q.x, z: q.z, from: T - (quick || e.zero ? .3 : .6) };
    await until(T - .2);
  },
  // 세터 2단 공격: 올리는 척 바로 네트를 넘긴다
  async dump(e) {
    const d = dirOf(e.side), D = who(e.digger), T = cur.T0, p = contact(cur.set, cur.setM, T, fingers), dp = D.root.position, to = V(clamp(p.x + (p.x > 0 ? -1 : 1) * 1.5, -3.5, 3.5), .12, -d * 2.6), C = T + .95;
    await until(T); pop('2단 공격!', '', '#ffd23f', true); phase = { k: 'game' };
    if (e.res === 'out') { drop(C + .2, V(to.x * 1.9, .12, d * .5), { free: true, arc: .7 }); await until(dead.t + .3); return; }
    if (e.res === 'kill') { give(D, dig(D, lerp(dp.x, to.x, .55), lerp(dp.z, to.z, .55), C + .05, true)); drop(C, to, { arc: .9 }, .6); await until(dead.t + .35); return; }
    const g = give(D, dig(D, lerp(to.x, dp.x, .35), lerp(to.z, dp.z, .35), C, true)), c = contact(D, g, C, armsOf); fly(C, c, { arc: .9 }); touch(C, c, .3); await until(C);
  },
  async attack(e) {
    const { hit, m, T, seg, p } = cur, deep = e.lane === 'back' || e.zero || e.far, s = e.side, d = dirOf(s), o = -d, D = who(e.digger), tip = e.shot === 'tip', side = Math.sign(p.x) || 1;
    // 떨어지는 곳. 대각선은 반대편, 직선은 그대로, 페인트는 네트 바로 뒤, 쳐내기는 옆줄 밖
    const to = { cross: V({ left: -3, mid: 3, right: 3, back: 3 }[e.lane], .12, o * 6.2), line: V({ left: 3.3, mid: .2, right: -3.3, back: -1 }[e.lane], .12, o * 7.5), tip: V(p.x * .75, .12, o * 2.5), tool: V(side * 3.6, .12, o * 6), recycle: V(p.x, .12, o * 3) }[e.shot], soft = tip || e.shot === 'recycle';
    m.tip = soft; m.turn = clamp(Math.atan2(to.x - p.x, Math.abs(to.z - p.z)) * o, -.5, .5) * (tip ? .3 : 1); const q = contact(hit, m, T, spikeHand); bend(seg, q);
    const big = e.focus || e.res === 'kill', hot = { hot: !soft, flat: !tip }; touch(T, q, soft ? .2 : big ? 1 : .8, false, soft ? 'set' : big ? 'power' : 'spike'); if (e.focus) await cutin(hit, e.who.line); pop(e.shotName, '', s ? '#9cc8ff' : '#ffd23f', true);
    const free = t => { give(hit, walk(hit, spot('defend', hit)[0], d * spot('defend', hit)[1], t)); };
    const BT = deep ? .13 : .09; // 블로커 손까지 걸리는 시간
    const hands = () => { const t = T + BT, near = cur.blockers.filter(q => Math.abs(q.x - p.x) < .9), l = near.length ? near : cur.blockers, v = V(0, 0, 0); for (const { b, k } of l) v.add(contact(b, k, t, fingers)); return v.divideScalar(l.length).add(V(0, -.02, d * .12)); };
    if (e.res === 'block' || e.res === 'cover') {
      const B = T + BT, bk = hands(); fly(B, bk, { ...hot, free: true }); touch(B, bk, e.res === 'block' ? 1 : .8, false, 'block');
      if (e.res === 'block') { drop(B + .36, V(p.x * .75 + rnd(.4), .12, d * 2.5), { hot: true, flat: true }); await until(dead.t + .3); return; }
      const l = act(s, 'L'), C = B + .95; await until(B); pop(soft ? '다시 한 번!' : '살렸다!', '', '#7dffb0', true); const g = give(l, dig(l, p.x * .6, d * 3.9, C, true)), c = contact(l, g, C, armsOf); fly(C, c, { arc: 3.2 }); touch(C, c, .5); free(m.end); await until(C); return;
    }
    if (e.res === 'out') { drop(T + (deep ? .54 : .42), V(to.x * 1.15, .12, o * 10.4), { ...hot, hot: true }, .4); await until(dead.t + .3); return; }
    if (e.shot === 'tool') {
      const B = T + BT, bk = hands(); fly(B, bk, { ...hot, free: true }); touch(B, bk, .7, false, 'block'); await until(B);
      if (e.res === 'kill') { const x = side * 5.6; give(D, dig(D, lerp(D.root.position.x, side * 3.6, .65), lerp(D.root.position.z, o * 5, .65), B + .75, true)); drop(B + .75, V(x, .12, o * 5.2), { arc: 2.6, hot: true }); await until(dead.t + .3); return; }
      const C = B + .95, g = give(D, e.sup ? dive(D, side * 4.9, o * 5.6, C) : dig(D, to.x, to.z, C, true)), c = contact(D, g, C, armsOf); fly(C, c, { arc: 3, hot: e.sup }); touch(C, c, e.sup ? .9 : .6); free(m.end); if (e.sup) saveCam(D, C); await until(C); if (e.sup) await superDig(D); return;
    }
    await until(T - .05);
    const C = T + (tip ? .8 : deep ? .5 : .42), dp = D.root.position;
    if (e.res === 'kill') { to.x = clamp(to.x + Math.sign(to.x - dp.x || 1) * .7, -4.2, 4.2); const gx = lerp(dp.x, to.x, .55), gz = lerp(dp.z, to.z, .6); give(D, dig(D, gx, gz, C + .05, true)); drop(C - (tip ? 0 : .1), to, { ...hot, arc: tip ? 1.7 : undefined }, big ? 1 : .7); await until(dead.t + .35); return; }
    if (e.sup) {
      // 수비수에게서 2m쯤 벗어난 곳으로 떨어지는 공을 몸을 날려 건져 올린다
      const a = Math.atan2(to.x - dp.x || rnd(1), to.z - dp.z), r = clamp(Math.hypot(to.x - dp.x, to.z - dp.z), 1.7, 2.3), S = C + .1, g = give(D, dive(D, clamp(dp.x + Math.sin(a) * r, -4.6, 4.6), dp.z + Math.cos(a) * r, S)), c = contact(D, g, S, armsOf);
      fly(S, c, { ...hot, arc: tip ? 1.7 : undefined }); touch(S, c, .9); free(m.end); saveCam(D, S); await until(S); await superDig(D); return;
    }
    const g = give(D, dig(D, lerp(to.x, dp.x, .4), lerp(to.z, dp.z, .4), C, true)), c = contact(D, g, C, armsOf); fly(C, c, { ...hot, arc: tip ? 1.7 : undefined }); touch(C, c, tip ? .3 : .7); free(m.end); await until(C);
  },
  async point(e) {
    const mine = e.side === 0, star = who(e.who); SND.play('whistle'); if (mine) SND.cheer(); else SND.aww(); pop(mine ? '득점!' : '실점', `${e.who.name} · ${e.why}`, mine ? '#ffd23f' : '#9cc8ff');
    for (const a of actors) if (a !== star || star.team === e.side) give(a, stand(a, a.team === e.side ? 'joy' : 'ready', Math.max(clock, a.busy || 0), a === star ? (star.root.position.x > 0 ? -2.5 : 2.5) : 0)); // 득점한 선수는 동료 쪽으로 돌아선다
    if (star.team === e.side) phase = { k: 'face', a: star, from: Math.max(clock + .15, star.busy || 0) + .2 }; else phase = { k: 'game' };
    await until(Math.max(clock + 1.3, (star.team === e.side ? star.busy || 0 : 0) + 1.25)); if (e.next) ready(e.serve, e.next);
  },
  // 미들 교대: 쉬던 미들과 자리를 바꾼다. 모델이 이미 있어 기다리지 않는다
  async mid(e) {
    change(e.go);
    readyFor = null; ready(e.serve, e.next); const us = e.go.find(g => !g.side); if (us) pop('미들 교대', `${us.out.name} → ${us.in.name}`, '#bfe9ff');
  },
  // 로테이션: 역할표를 바꾸고, 리베로와 미들이 드나든다
  async rot(e) { change(e.go); cast = e.at; readyFor = null; ready(e.serve, e.next); },
  // 선수 교체: 새 선수를 세우고 얼굴을 보여 준다
  async sub(e) { if (cast) cast = cast.map((c, s) => s ? c : Object.fromEntries(Object.entries(c).map(([k, p]) => [k, p === e.out ? e.in : p]))); const keep = cast; phase = { k: 'game' }; pop('선수 교체!', `${e.out.name} → ${e.in.name}`, '#ffd23f'); await dress({ ...teams[0], players: e.players, mid: e.mid }, teams[1]); cast = keep; ready(e.serve, e.next); await cutin(who(e.in), e.in.line); },
  // 고유 스킬: 시간이 멈춘 채 이름과 얼굴이 금색 띠로 지나간다
  // 종류마다 띠와 공 꼬리 색이 다르다. 공 꼬리는 그 랠리가 끝날 때까지 이어진다
  async skill(e) { const [c1, c2, c3] = GLOW[e.type]; tint(c3); SND.play('skill'); pop(e.name, `${e.who.name} · ${SKILLS.TYPE[e.type].kind} 스킬`, c3); $('pop').classList.add('sup', 'skl2'); replay($('lines'), 'on'); await wait(.35); await cutin(who(e.who), e.who.line, `linear-gradient(100deg,${c1},${c2} 55%,${c3})`); },
  async trust(e) { phase = { k: 'game' }; await cutin(who(e.who), e.ok ? '이제 보여 줄게요!' : '죄송해요, 몸이 무거워요'); pop(e.ok ? '되살아났다!' : '아직 무겁다', `${e.who.name} · 모든 능력 ${e.ok ? '+8' : '−8'}`, e.ok ? '#ffd23f' : '#9cc8ff'); await wait(.5); },
  async end() { phase = { k: 'game' }; await until(clock + .4); }
};

// 시상식: 우리 일곱 명이 나란히 서고, 가장 많이 득점한 선수가 우승컵을 든다. 화면을 누르면 넘어간다
async function podium(title, lv, name) {
  const rest = spare.filter(a => a.team === 0); actors.push(...rest); for (const a of rest) a.root.visible = true; // 쉬던 미들도 함께 선다
  const us = actors.filter(a => a.team === 0), star = us.find(a => a.p.name === name) || us[0], line = us.filter(a => a !== star); line.splice(3, 0, star); segs = []; hits = []; holder = null; cur = {}; dead = null; last = floor = null;
  line.forEach((a, i) => { a.plan = []; a.busy = 0; a.was = null; a.fresh = true; a.from = { x: 0, z: 0, yaw: Math.PI }; a.since = -9; a.ox = a.oz = a.h0 = 0; const x = ((line.length - 1) / 2 - i) * .64, up = a === star; a.cur = { f: () => ({ x, z: -5.6 - (up ? .55 : Math.abs(x) * -.12), yaw: Math.PI, keys: [[0, up ? 'block' : 'joy'], [99, up ? 'block' : 'joy']], u: 0, h: up ? 0 : Math.max(0, Math.sin(real * 7 + i * 1.3)) * .13 }) }; });
  phase = { k: 'cup', a: star, at: real }; ball.visible = false; setPrize(lv); SND.play('win'); SND.cheer(); pop(title, `${star.p.name}, 우승컵을 들다`, '#ffd23f'); $('pop').classList.add('sup', 'skl2');
  const st = $('stage'); let tap; await Promise.race([wait(5), new Promise(r => { tap = r; st.addEventListener('pointerdown', tap); })]); st.removeEventListener('pointerdown', tap); setPrize(-1); ball.visible = true; phase = { k: 'game' }; for (const a of rest) { actors.splice(actors.indexOf(a), 1); hide(a); }
}
// ---------- 카메라 ----------
const SND = globalThis.SOUND || { play() {}, cheer() {}, aww() {} }, LEAD = .05;
const look = V(0, 1, 0), pos = V(0, 5, -14); let shot = '', shakeT = 0, shakeAmp = 0, trauma = 0, stop = 0, tick = 0;
const VIEWS = {
  // 시상식: 일곱 명을 정면에서 조금씩 다가가며 본다
  cup: p => { const k = Math.min(1, (real - p.at) / 4); return [V(Math.sin(k * 1.2 - .5) * .9, 1.55, -11.1 + k * .7), V(0, 1.42, -5.6), 47]; },
  game: () => { const z = clamp(ball.position.z, -8, 6); return [V(-5.2, 6.8, -14.5), V(.3 + ball.position.x * .15, .9, -.4 + z * .16), 42]; },
  serve: p => p.s ? VIEWS.game() : [V(-5.2, 7.8, -17), V(.3, .9, -4.5), 48],
  spike: p => { if (clock < p.from || clock > cur.T + .34) return VIEWS.game(); const s = Math.sign(p.x) || 1; return [V(p.x - s * 2.7, 1.15, p.z - 2.5), V(p.x - s * .35, 2.35, p.z + .45), 54]; },
  guard: p => { if (clock < p.from || clock > cur.T + .22) return VIEWS.game(); const s = Math.sign(p.x) || 1; return [V(p.x - s * 3.3, 1.35, -4.9), V(p.x * .9, 2.15, .1), 50]; },
  // 몸을 날리는 수비수를 네트 쪽 낮은 곳에서 본다
  save: p => { if (clock < p.from || clock > p.to) return VIEWS.game(); const r = p.a.root.position, s = Math.sign(r.x) || 1; return [V(r.x - s * 2.2, 1, r.z + 3.1), V(r.x, .55, r.z), 50]; },
  face: p => { if (clock < p.from) return VIEWS.game(); const h = at(p.a, 'head'), o = V(.75, .1, 1.9).applyAxisAngle(V(0, 1, 0), p.a.root.rotation.y).add(h); return [o, h.setY(h.y + .2), 40]; }
};
function camera(dt) {
  const [p, l, f] = VIEWS[phase.k](phase), id = (phase.k === 'face' && clock >= phase.from) || (phase.k === 'spike' && clock >= phase.from && clock <= cur.T + .34) || (phase.k === 'guard' && clock >= phase.from && clock <= cur.T + .22) || (phase.k === 'save' && clock >= phase.from && clock <= phase.to) ? phase.k : phase.k === 'cup' ? 'cup' : phase.k === 'serve' ? 'serve' + phase.s : 'game';
  // 아래 1.02: 가로 화면에서도 서브 넣는 선수가 잘리지 않게 넓게 본다
  const s = id !== shot && !(shot.startsWith('serve') && id === 'game') ? 1 : 1 - Math.exp(-dt * 7); shot = id; pos.lerp(p, s); look.lerp(l, s); cam.position.copy(pos); cam.fov = f * (id === 'face' ? 1 : clamp(1.05 / cam.aspect, id.startsWith('serve') ? 1.02 : .8, 1.5)); cam.lookAt(look);
  shakeT += dt; shakeAmp += ((calm || !shakeOn ? 0 : trauma * trauma) - shakeAmp) * (1 - Math.exp(-dt * 16));
  if (shakeAmp > .001) { cam.rotateX(Math.sin(shakeT * 21) * shakeAmp * .009); cam.rotateY(Math.sin(shakeT * 16 + 1) * shakeAmp * .005); cam.rotateZ(Math.sin(shakeT * 14 + 2) * shakeAmp * .005); }
  cam.updateProjectionMatrix();
}

// ---------- 진행 ----------
function advance(raw) { // 그리지 않고 시간만 보낸다
  raw *= rate; real += raw; for (const t of timers.filter(t => real >= t.t)) { timers.splice(timers.indexOf(t), 1); t.res(); }
  let dt = raw; if (stop > 0) { stop -= raw; dt *= .12; }
  const slow = phase.k === 'save' ? clock > phase.from && clock < phase.to - .5 : cur.T && clock > cur.T - .3 && clock < cur.T - .02 && phase.k !== 'game'; dt *= thinking ? THINK : slow ? SLOW : PACE;
  let next = Math.min(clock + dt, thinking ? gate + .07 : Math.max(clock, gate)); trauma = Math.max(0, trauma - raw * 1.8);
  // 소리는 나기까지 조금 걸리므로 손에 닿기 LEAD초 전에 미리 낸다
  for (const h of hits) if (!h.on && h.t - clock <= dt / (raw || 1) * LEAD) { h.on = true; SND.play(h.s); }
  while (hits.length && next >= hits[0].t) {
    const h = hits.shift(); next = h.t; stop = h.k * (h.down ? .06 : .15); trauma = Math.max(trauma, h.k * .9); last = h;
    if (h.k > .9 && !h.down) { replay($('lines'), 'on'); replay($('flash'), 'on'); } if (h.down) floor = h; break;
  }
  const past = clock; clock = next; spread(clock - past); for (const a of actors) step(a); ballAt(clock, ball.position); ball.rotation.x += dt * 14;
  for (const w of waits.filter(w => clock >= w.t - 1e-6)) { waits.splice(waits.indexOf(w), 1); w.res(); }
  return dt;
}
let last = null, floor = null; // 마지막 접점, 마지막 착지
// 머리카락은 시간이 느려져도 실제 시간으로 흔들린다(안 그러면 솟은 채로 굳는다). 자리를 옮긴 직후(fresh)에는 처음 모양으로 되돌린다
const GLOW = { smash: ['#7a1500', '#e0480f', '#ff9a3c'], wipe: ['#6b1030', '#d0245c', '#ff8fb0'], feather: ['#5a4a7a', '#a58bd6', '#e6dcff'], quick: ['#00407a', '#0a8fe0', '#7fe3ff'], pipe: ['#0b2f6b', '#2f62d8', '#9db8ff'], magic: ['#5a1470', '#b03ad0', '#f0a0ff'], sneak: ['#12352c', '#1f8a68', '#8ff0c8'], wall: ['#2b3440', '#6d7f92', '#d5e2ee'], guard: ['#0c4a1e', '#2aa04a', '#a4f5a8'], ace: ['#8a5200', '#e0a010', '#ffd23f'] };
let lit = ''; const tint = c => { lit = c; for (const m of trail) m.material.color.set(c); };
const refresh = (a, dt) => { a.guide.still = !a.fresh; a.root.updateMatrixWorld(true); if (a.fresh) { a.fresh = false; a.vrm.humanoid.update(); a.root.updateMatrixWorld(true); a.vrm.springBoneManager?.reset(); } a.vrm.update(Math.min(.05, dt)); for (const { b, q, max } of a.vrm.locks || []) { const w = b.quaternion.angleTo(q); if (w > max) { b.quaternion.rotateTowards(q, w - max); b.updateMatrix(); } b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix); } a.guide.still = false; };
function render(raw, dt) {
  ball.scale.setScalar(clamp(cam.position.distanceTo(ball.position) / 9, 1, 1.7)); judge.visible = cam.position.distanceTo(judge.position) > 8; // 멀리서는 공을 조금 크게 그려 잘 보이게 한다
  for (const a of actors) {
    a.blob.visible = !sun.castShadow; a.blob.position.x = a.root.position.x; a.blob.position.z = a.root.position.z;
    const close = cam.position.distanceTo(a.root.position) < 7; a.lag = (a.lag || 0) + Math.max(dt, Math.min(.05, raw * .8));
    if (close !== a.near) { a.near = close; for (const q of a.vrm.parts) { q.n.geometry = close ? q.near : q.far; q.n.visible = close || !q.tiny; } for (const m of a.vrm.lines || []) m.visible = close; }
    const em = a.vrm.expressionManager, joy = (phase.k === 'face' || phase.k === 'cup') && a.team === phase.a.team, strain = (a === cur.hit && Math.abs(clock - cur.T + .1) < .45) || (phase.k === 'save' && a === phase.a && clock < phase.to);
    if (em) { em.setValue('happy', joy ? .8 : 0); em.setValue('angry', strain ? .55 : 0); em.setValue('aa', strain ? .5 : 0); }
    // 자세는 매 장, 먼 선수의 머리카락 흔들림은 두 장에 한 번만 계산한다
    if (close || a.fresh || (tick + a.i) % 2) { refresh(a, a.lag); a.lag = 0; } else { a.vrm.humanoid.update(); a.vrm.nodeConstraintManager?.update(); }
  }
  tick++; sun.shadow.needsUpdate = true;
  const seg = segs.find(s => s.hot && clock > s.a && clock < s.b + .1);
  trail.forEach((m, i) => { m.visible = !!seg; if (seg) { ballAt(Math.max(seg.a, clock - i * .011), m.position); m.scale.setScalar((1 - i / 15) * (seg.big ? 1.7 : 1)); m.material.opacity = .55 * (1 - i / 14); } });
  const b = last ? clock - last.t : 9, r = b * 3.4, r2 = floor ? (clock - floor.t) * 2.4 : 9;
  ring.visible = r < 1; if (ring.visible) { ring.position.copy(last.p); ring.quaternion.copy(cam.quaternion); ring.scale.setScalar((.2 + r * 1.3) * (.35 + last.k * .65)); ring.material.opacity = 1 - r; }
  ring2.visible = r2 >= 0 && r2 < 1; if (ring2.visible) { ring2.position.copy(floor.p).setY(.03); ring2.scale.setScalar(.2 + r2 * 2); ring2.material.opacity = 1 - r2; }
  bits.forEach(m => { m.visible = b > 0 && b < .6 && last.k > .5; if (m.visible) { m.position.copy(last.p).addScaledVector(m.userData.v, b); m.position.y -= b * b * 4; m.quaternion.copy(cam.quaternion); m.material.opacity = 1 - b / .6; } });
  if (phase.k === 'cup') { snow(real); prize.position.copy(at(phase.a, 'leftHand')).add(at(phase.a, 'rightHand')).multiplyScalar(.5); prize.position.y += .02; prize.rotation.y = Math.sin(real * 1.5) * .3; }
  camera(raw);
  // 낮은 카메라 바로 앞을 가리는 선수는 숨긴다(때리는 사람과 블로커는 남긴다)
  const low = shot === 'spike' || shot === 'guard' || shot === 'face' || shot === 'save'; for (const a of actors) a.root.visible = phase.k === 'cup' ? a.team === 0 : !(low && a !== phase.a && (shot === 'face' || (a !== cur.hit && !cur.blockers?.some(q => q.b === a))) && cam.position.distanceTo(a.root.position) < 3.2);
  // 그릴 때 필요 없는 계산은 뺀다: 쉬는 선수, 자세만 정하는 보조 뼈대
  const off = on => { for (const a of actors) a.guide.still = on; for (const a of spare) a.root.still = on && !a.root.visible; };
  off(true); R.render(scene, cam); off(false);
}
// 자동 화질: 초당 27장 미만이 이어질 때만 낮추고, 효과가 없으면 되돌린다
let quality = 2, level = 0; const tuner = { seen: [], before: 0, from: 0, locked: false }, LEVELS = [[2, 2048], [2, 1024], [1.75, 1024], [1.75, 0], [1.5, 0]];
function tune(f) {
  const q = tuner; if (q.locked) return; q.seen.push(f); if (q.seen.length < 4) return; const avg = q.seen.reduce((a, b) => a + b) / q.seen.length; q.seen = [];
  if (q.before && avg < q.before * 1.08) { if (level - q.from < 3 && level < LEVELS.length - 1) return setLevel(level + 1); q.locked = true; return setLevel(q.from); }
  q.before = 0; if (avg < 27 && level < LEVELS.length - 1) { q.before = avg; q.from = level; setLevel(level + 1); }
}
function setLevel(n) {
  level = n; const [q, sh] = LEVELS[n]; quality = q; sun.castShadow = sh > 0;
  if (sh && sun.shadow.mapSize.x !== sh) { sun.shadow.mapSize.set(sh, sh); sun.shadow.map?.dispose(); sun.shadow.map = null; } sun.shadow.needsUpdate = true; size();
}
function size() { const b = $('stage').getBoundingClientRect(); R.setPixelRatio(Math.min(quality, devicePixelRatio || 1)); R.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; }
let resting = false, paused = false, prev = 0, frames = 0, since = 0;
function loop(ms) {
  requestAnimationFrame(loop); if (ms - prev < 30) return; // 초당 30장으로 고정. 33.3보다 짧게 둬야 20장으로 떨어지지 않는다
  if (resting) { prev = since = ms; frames = 0; return; } // 표지가 덮고 있으면 그리지 않는다
  const raw = Math.min(.05, (ms - prev) / 1000 || 0); prev = ms; if (paused) { render(0, 0); since = ms; frames = 0; return; } // 멈춤: 화면은 그대로 그리고 시간만 세운다
  render(raw, advance(raw)); frames++;
  if (ms - since > 700) { const f = frames * 1000 / (ms - since); if (ms - since < 1500 && real > 5) tune(f); // 시작 직후의 버벅임은 세지 않는다
    $('fps').textContent = `초당 ${Math.round(f)}장 · 화질 ${LEVELS.length - level}`; frames = 0; since = ms; }
}

// 집중선은 그림 한 장으로 미리 그려 둔다(CSS 그라데이션은 첫 타격 때 24ms 멈췄다)
function speedLines() {
  const c = document.createElement('canvas'), n = c.width = c.height = 512, g = c.getContext('2d'); g.translate(n / 2, n / 2); g.fillStyle = '#fff';
  for (let i = 0; i < 46; i++) { const a = (i + Math.random() * .7) / 46 * Math.PI * 2, w = .006 + Math.random() * .016, r = 110 + Math.random() * 50; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a - w) * 380, Math.sin(a - w) * 380); g.lineTo(Math.cos(a + w) * 380, Math.sin(a + w) * 380); g.fill(); }
  $('lines').style.backgroundImage = `url(${c.toDataURL()})`;
}
// ---------- 선수단 ----------
let data = null; const home1 = () => { waits = []; timers = []; thinking = false; stop = trauma = 0; gate = clock; holder = null; readyFor = null; last = floor = null; ready(0, teams[0].players[1]); readyFor = null; };
// 사진은 저장해 두고 다시 찍지 않는다. 생김새·번호가 바뀌면 이름표(key)가 달라진다
const PHOTO = 'wonseok.photo', photos = (() => { try { return JSON.parse(localStorage.getItem(PHOTO)) || {}; } catch { return {}; } })();
const photoKey = (p, team = 0, main = p.main || p.pos) => [team ? 'v3t' + team : 'v3' + CLUB.sig(), p.id, p.no, p.name, p.h, main === 'L', ...Object.values(p.look)].join() + (d => d ? ',d1' + sigOf(d) : '')(detailOf(p, team)); // d1: A 이상의 디테일. 그리는 법을 바꾸면 숫자를 올린다
function keep(p, url, team) { const k = photoKey(p, team); delete photos[k]; photos[k] = url; for (const k of Object.keys(photos).slice(0, -40)) delete photos[k]; try { localStorage.setItem(PHOTO, JSON.stringify(photos)); } catch {} return url; }
let line = Promise.resolve(); // 모델 만들기는 한 번에 하나씩
const queue = f => (line = line.then(f, f));
// 사진 한 장. 없으면 잠깐 모델을 만들어 찍고 버린다
const photo = (p, team = 0) => photos[photoKey(p, team)] ? Promise.resolve(photos[photoKey(p, team)]) : queue(async () => {
  if (photos[photoKey(p, team)]) return photos[photoKey(p, team)]; const q = { ...p, pos: p.main || p.pos }; const a = await makeActor(data, 0, team, q); actors.push(a); const url = portrait(a); actors.splice(actors.indexOf(a), 1); dropActor(a); return keep(p, url, team);
});
// 웃는 얼굴과 시무룩한 얼굴. 모델을 한 번 만들어 둘 다 찍고, 게임을 켜 둔 동안만 기억한다
const faces = {}, face = (p, team = 0) => faces[photoKey(p, team)] ??= queue(async () => {
  const a = await makeActor(data, 0, team, { ...p, pos: p.main || p.pos }), F = LOOKS.FEEL, out = {}; actors.push(a);
  const wear = k => a.vrm.scene.traverse(n => { const d = n.morphTargetDictionary; if (!d || !('MTH_Fun' in d)) return; for (const x of [...Object.keys(F.joy), ...Object.keys(F.sad)]) n.morphTargetInfluences[d[x]] = 0; for (const x in F[k]) n.morphTargetInfluences[d[x]] = F[k][x]; });
  for (const k of ['joy', 'sad']) { wear(k); out[k] = portrait(a, { far: 1.75 }); } actors.splice(actors.indexOf(a), 1); dropActor(a); return out;
});
// 매치 포인트처럼 숨을 고르는 순간
async function beat(title, sub, color, cheer) { SND.play('skill'); if (cheer) SND.cheer(); pop(title, sub, color); $('pop').classList.add('sup'); await wait(1.1); }
const hide = a => { a.root.visible = a.blob.visible = false; };
// 경기에 나설 12명을 세우고, 번갈아 뛸 미들 두 명은 만들어만 둔다. 이미 있는 선수는 다시 쓴다
const dress = (home, away, tell = () => {}) => queue(async () => {
  const pool = [...actors, ...spare], next = [], off = [], all = [home, away].reduce((n, t) => n + t.players.length + !!t.mid, 0); let n = 0;
  for (const [s, t] of [home, away].entries()) for (const p of t.mid ? [...t.players, t.mid] : t.players) {
    const k = pool.findIndex(a => a.team === s && a.p.id === p.id && a.wear === wearOf(p, s)); let a = k >= 0 ? pool.splice(k, 1)[0] : null;
    if (!a) { a = await makeActor(data, n, s, p); await new Promise(r => setTimeout(r)); } a.next = p; (p === t.mid ? off : next).push(a); tell(`${p.name} 입장`, .4 + ++n / all * .6, s ? null : { no: p.no, url: photos[photoKey(p)] });
  }
  actors.splice(0, actors.length, ...next); spare.splice(0, spare.length, ...off); [...actors, ...spare].forEach((a, i) => { a.i = i; a.p = a.next; }); spare.forEach(hide); cast = null; pool.forEach(dropActor); teams = [home, away]; home1();
});
export async function boot(home, away, tell) {
  const res = await fetch(globalThis.MODEL); if (!res.ok) throw new Error('모델 ' + res.status);
  const rd = res.body.getReader(), parts = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; tell('유니폼 챙기는 중', Math.min(.4, got / 2.7e6 * .4)); }
  data = await new Blob(parts).arrayBuffer(); size(); new ResizeObserver(size).observe($('stage')); await dress(home, away, tell);
  for (const a of [...actors, ...spare]) if (!a.team && !photos[photoKey(a.p)] && !(a.p.main && a.p.pos !== a.p.main)) { const on = actors.includes(a); if (!on) actors.push(a); keep(a.p, portrait(a)); if (!on) { actors.pop(); hide(a); } }
  globalThis.SCENE = { podium, face, beat, crowd: setCrowd, hall: setHall, boards: setBoards, info: () => ({ tri: R.info.render.triangles, calls: R.info.render.calls }), init: home1, dress, photo, cached: p => photos[photoKey(p)], wait, play: e => play[e.t](e), ready, setShake: v => { shakeOn = v; }, setRate: v => { rate = v; }, rest: on => { resting = on; }, pause: on => { paused = on; }, think: on => { thinking = on; $('vig').classList.toggle('on', on); } };
  home1(); speedLines();
  // 효과를 모두 켜고 한 번 그려 둔다. 첫 타격 때 준비하느라 멈칫하지 않게 한다
  R.compile(scene, cam); for (const m of [ring, ring2, ...trail, ...bits]) m.visible = true; R.render(scene, cam); render(0, 0);
  // 테스트용 ?manual: 시간을 밖에서 보낸다(tools/match3d.py)
  globalThis.S3 = { portrait, R, makeActor: async (i, t, p) => actors.push(await makeActor(data, i, t, p)), actors, spare, ball, advance, render, cam, canvas: R.domElement, clock: () => clock, cur: () => cur, segs: () => segs, phase: () => phase };
  if (!Q.has('manual')) requestAnimationFrame(loop);
}
