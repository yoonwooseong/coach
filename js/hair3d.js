// 머리 모양 만들기: 모델의 머리카락 가닥(앞머리 3, 옆머리 6, 뒷머리 20)을 고르고 줄이고, 묶은 머리는 새 가닥을 만들어 붙인다
// 좌표는 모델 기준(m): 정수리 1.61, 눈 1.44, 턱 1.37, 어깨 1.28. +z가 얼굴 쪽, +x가 선수의 왼쪽
import { THREE, V, clamp, ease, lerp } from './gym3d.js';

// back·side: 남길 길이(0이면 없앰), wide: 부풀리기, tail: 묶은 머리
const STYLE = {
  long: { back: 1, side: 1 }, hime: { back: 1, side: .48 }, semi: { back: .68, side: .62 }, bob: { back: .42, side: .42, wide: 1.1 }, short: { back: .29, side: .3, wide: 1.05 }, pixie: { side: .2 },
  pony: { side: .36, tail: t => t.pony(V(0, 1.56, -.1), V(0, .07, -.17), .5) }, lowpony: { side: .5, tail: t => t.pony(V(0, 1.42, -.11), V(0, 0, -.07), .36) }, sidepony: { side: .4, tail: t => t.pony(V(.085, 1.5, -.05), V(.13, .03, -.03), .42) },
  twin: { side: .34, tail: t => { for (const s of [1, -1]) t.pony(V(s * .095, 1.54, -.045), V(s * .15, .05, -.03), .44, .8); } }, lowtwin: { side: .4, tail: t => { for (const s of [1, -1]) t.pony(V(s * .085, 1.41, -.05), V(s * .06, 0, .01), .3, .75); } },
  bun: { side: .36, tail: t => t.bun(V(0, 1.6, -.085), .058) }, twinbun: { side: .42, tail: t => { for (const s of [1, -1]) t.bun(V(s * .085, 1.6, -.035), .043); } },
  braid: { side: .36, tail: t => t.braid(V(0, 1.43, -.115), V(0, -.02, -.06), .42) }, twinbraid: { side: .28, tail: t => { for (const s of [1, -1]) t.braid(V(s * .085, 1.4, -.03), V(s * .05, -.02, .06), .32, .75); } },
  half: { back: .82, side: .42, tail: t => t.pony(V(0, 1.55, -.115), V(0, .03, -.09), .26, .7) }
};
const TOP = 1.605;
let parts = null; // 가닥별 { kind, verts, tris }
function split(geo) {
  const p = geo.attributes.position, ix = geo.index, par = new Int32Array(p.count), seen = new Map(), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`; par[i] = seen.get(k) ?? i; if (!seen.has(k)) seen.set(k, i); }
  for (let i = 0; i < ix.count; i += 3) { const a = find(ix.getX(i)); par[find(ix.getX(i + 1))] = a; par[find(ix.getX(i + 2))] = find(a); }
  const m = new Map(); for (let i = 0; i < ix.count; i += 3) { const r = find(ix.getX(i)); if (!m.has(r)) m.set(r, []); m.get(r).push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)); }
  return [...m.values()].map(tris => {
    const verts = [...new Set(tris)]; let y = 9, z = -9, x0 = 9, x1 = -9; for (const i of verts) { y = Math.min(y, p.getY(i)); z = Math.max(z, p.getZ(i)); x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); }
    return { tris, verts, kind: y > 1.3 ? 'bangs' : z > .1 ? 'side' : 'back', x: (x0 + x1) / 2, w: x1 - x0 };
  });
}
// 앞머리: 가운데 가닥(가장 넓은 것)과 양옆 두 가닥의 모양을 바꾼다
const BANG = {
  full: (q, s) => q, mirror: (q, s) => q, long: (q, s) => { q.y = TOP - (TOP - q.y) * 1.1; return q; },
  swept: (q, s) => { const d = ease(clamp((1.585 - q.y) / .15)); q.x += d * .045; q.y += d * .012; q.z -= d * Math.max(0, q.x) * .25; return q; },
  parted: (q, s) => { const d = ease(clamp((1.59 - q.y) / .13)); q.x += Math.sign(s.x) * d * .008; return q; } // 가운데 가닥은 빼서 이마를 드러낸다
};
export function hairGeo(mesh, style, bangs) {
  const geo = mesh.geometry, src = geo.attributes, bones = mesh.skeleton.bones, S = STYLE[style]; parts ??= split(geo);
  const pos = [], nor = [], uv = [], si = [], sw = [], idx = [], along = [], ties = [], chains = new Set(), q = V(0, 0, 0), head = bones.findIndex(b => b.name === 'J_Bip_C_Head');
  const wide = parts.filter(s => s.kind === 'bangs').reduce((a, b) => a.w > b.w ? a : b); for (const s of parts) s.mid = s === wide;
  function strand(s, f, flip) {
    const to = new Map(), y0 = pos.length;
    for (const i of s.verts) {
      q.fromBufferAttribute(src.position, i); f(q, s); if (flip) q.x = -q.x; to.set(i, pos.length / 3); pos.push(q.x, q.y, q.z); nor.push(src.normal.getX(i) * (flip ? -1 : 1), src.normal.getY(i), src.normal.getZ(i)); uv.push(src.uv.getX(i), src.uv.getY(i));
      for (const g of ['getX', 'getY', 'getZ', 'getW']) { const b = src.skinIndex[g](i), w = src.skinWeight[g](i); si.push(b); sw.push(w); if (w > .05) { const n = /Hair\d_(\d+)/.exec(bones[b].name); if (n) chains.add(n[1]); } }
    }
    let hi = -9, lo = 9; for (let i = y0 + 1; i < pos.length; i += 3) { hi = Math.max(hi, pos[i]); lo = Math.min(lo, pos[i]); } for (let i = y0 + 1; i < pos.length; i += 3) along.push((hi - pos[i]) / (hi - lo), s.kind === 'side' ? 1 : s.kind === 'bangs' && !s.mid && (s.x > 0) !== !!flip ? 2 : 0);
    for (let i = 0; i < s.tris.length; i += 3) idx.push(to.get(s.tris[i]), to.get(s.tris[i + (flip ? 2 : 1)]), to.get(s.tris[i + (flip ? 1 : 2)]));
  }
  // 길이 줄이기: 가닥의 흐름은 그대로 두고 위쪽만 쓴다(그냥 눌러 줄이면 끝이 밖으로 뻗친다). 뒷머리가 없으면 두피에 붙인다
  const line = s => s.line ??= (() => { const a = Array.from({ length: 41 }, () => [0, 0, 0]); for (const i of s.verts) { const c = a[Math.round(clamp((TOP - src.position.getY(i)) / .6) * 40)]; c[0] += src.position.getX(i); c[1] += src.position.getZ(i); c[2]++; } let l = a.find(c => c[2]), m = a.map(c => { if (c[2]) l = c; return [l[0] / l[2], l[1] / l[2]]; }); for (let n = 0; n < 12; n++) m = m.map((c, i) => [0, 1].map(k => (m[Math.max(0, i - 1)][k] + c[k] * 2 + m[Math.min(40, i + 1)][k]) / 4)); return m; })(); // 여러 번 고르게 펴서 끝이 지그재그가 되지 않게 한다
  const mid = (s, y) => { const u = clamp((TOP - y) / .6) * 40, i = Math.min(39, Math.floor(u)), L = line(s); return [lerp(L[i][0], L[i + 1][0], u - i), lerp(L[i][1], L[i + 1][1], u - i)]; };
  const tight = S.back ? 1 : .945;
  const cut = (k, w = 1) => (p, s) => {
    const a = mid(s, p.y), y = p.y > 1.53 ? p.y : 1.53 - (1.53 - p.y) * Math.max(.05, (.575 * k - .075) / .5), b = mid(s, y), d = clamp((TOP - y) / .2); p.x = (b[0] + (p.x - a[0]) * lerp(1, .85, d)) * lerp(1, w, d); p.z = b[1] + (p.z - a[1]); p.z = lerp(p.z, (p.z + .03) * w - .03, d); p.y = y;
    if (tight < 1) { p.x *= tight; p.y = 1.5 + (p.y - 1.5) * lerp(tight, 1, clamp((1.56 - p.y) / .05)); p.z = -.02 + (p.z + .02) * tight; } return p;
  };
  for (const s of parts) {
    if (s.kind === 'bangs') { if (!(s.mid && bangs === 'parted')) strand(s, (p, s) => { BANG[bangs](p, s); if (tight < 1) p.y = 1.5 + (p.y - 1.5) * lerp(.965, 1, clamp((1.57 - p.y) / .05)); return p; }, bangs === 'mirror'); }
    else if (s.kind === 'side' && S.side) strand(s, cut(S.side, S.wide)); else if (s.kind === 'back' && S.back) strand(s, cut(S.back, S.wide));
  }
  // 묶은 머리의 점은 가까운 머리카락 뼈에 매달아 함께 흔들리게 한다
  const wp = bones.map(b => b.getWorldPosition(V(0, 0, 0))), chainOf = x => x > .05 ? '05' : x < -.05 ? '10' : '08';
  function weigh(p, hang, ch) { // hang 0이면 머리에 고정
    if (hang <= 0) { si.push(head, 0, 0, 0); sw.push(1, 0, 0, 0); return; }
    const c = bones.map((b, i) => [b, i]).filter(([b]) => new RegExp(`J_Sec_Hair\\d_${ch}$`).test(b.name)).map(x => x[1]), y = bones0.y(c, p.y); chains.add(ch); si.push(c[y.i], c[y.j], head, 0); sw.push((1 - y.f) * hang, y.f * hang, 1 - hang, 0);
  }
  const bones0 = { y(c, y) { let i = 0; while (i < c.length - 1 && restY(c[i + 1]) > y) i++; const j = Math.min(c.length - 1, i + 1), a = restY(c[i]), b = restY(c[j]); return { i, j, f: j === i ? 0 : clamp((a - y) / (a - b)) * .6 }; } };
  const inv = new THREE.Matrix4(), restY = i => inv.copy(mesh.skeleton.boneInverses[i]).invert().elements[13];
  // 납작한 가닥 하나: 길 c(t), 너비 w(t), 두께 h(t), 바깥 방향 o
  function lock(c, w, h, o, ch, hang, N = 9, M = 6) {
    const b = pos.length / 3, u0 = .06 + Math.random() * .4;
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = c(t), d = c(Math.min(1, t + .04)).sub(c(Math.max(0, t - .04))).normalize(), n = o.clone().addScaledVector(d, -o.dot(d)).normalize(), s = d.clone().cross(n);
      for (let k = 0; k <= M; k++) { const a = k / M * Math.PI * 2, r = s.clone().multiplyScalar(Math.cos(a) * w(t)).addScaledVector(n, Math.sin(a) * h(t)), m = s.clone().multiplyScalar(Math.cos(a) * h(t)).addScaledVector(n, Math.sin(a) * w(t)).normalize(), v = p.clone().add(r); pos.push(v.x, v.y, v.z); nor.push(m.x, m.y, m.z); uv.push(u0 + k / M * .12, .1 + t * .8); weigh(v, hang(t), ch); along.push(t, tails === 2 ? 2 : 0); }
    }
    tails++; for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = b + i * (M + 1) + k, c2 = a + M + 1; idx.push(a, c2, a + 1, a + 1, c2, c2 + 1); }
  }
  function ball(c, r, sq = V(1, 1, 1)) {
    const g = new THREE.SphereGeometry(r, 12, 9), b = pos.length / 3; for (let i = 0; i < g.attributes.position.count; i++) { const n = V(0, 0, 0).fromBufferAttribute(g.attributes.normal, i), v = V(0, 0, 0).fromBufferAttribute(g.attributes.position, i).multiply(sq).add(c); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(.06 + g.attributes.uv.getX(i) * .5, .95 - g.attributes.uv.getY(i) * .8); weigh(v, 0); along.push(.4, 0); }
    for (const i of g.index.array) idx.push(b + i);
  }
  let tails = 0; const hang = t => ease(clamp((t - .12) / .3)) * .9;
  const tail = {
    // a 묶은 곳, out 처음 뻗는 방향, L 늘어지는 길이
    pony(a, out, L, k = 1) {
      const ch = chainOf(a.x); ties.push({ p: a.clone().addScaledVector(out, .16), d: out.clone().normalize(), r: .024 * k });
      for (let i = 0; i < 8; i++) {
        const g = i / 7 * Math.PI * 2, e = i === 7 ? 0 : 1, o = V(Math.cos(g), 0, Math.sin(g)), l = L * (1 - (i % 3) * .09), sp = .036 * k * e;
        lock(t => { const s = Math.sin(Math.min(1, t * 1.15) * Math.PI) * sp + .004; return a.clone().addScaledVector(out, 1.25 * Math.sin(Math.min(1, t * 2.1) * Math.PI / 2)).add(V(o.x * s, -l * Math.max(0, t - .1) ** 1.35 * 1.15, o.z * s)); }, t => .028 * k * Math.sin(Math.PI * clamp(.12 + t * .88)) ** .6 + .0015, t => .015 * k * Math.sin(Math.PI * clamp(.12 + t * .88)) ** .6 + .001, e ? o : V(0, 0, -1), ch, hang, 10);
      }
    },
    bun(a, r) {
      ball(a, r * .86); const ax = a.clone().sub(V(0, 1.47, -.02)).normalize(), u = V(0, 0, 1).cross(ax).normalize(), w = ax.clone().cross(u); ties.push({ p: a.clone().addScaledVector(ax, -r * .72), d: ax, r: r * .72 });
      for (let i = 0; i < 4; i++) lock(t => { const g = i * Math.PI / 2 + t * 4.2, h = lerp(-.45, .75, t); return a.clone().addScaledVector(ax, h * r).addScaledVector(u, Math.cos(g) * r * .8 * Math.sqrt(1 - h * h * .8)).addScaledVector(w, Math.sin(g) * r * .8 * Math.sqrt(1 - h * h * .8)); }, t => r * .36 * Math.sin(Math.PI * clamp(.06 + t * .9)) ** .5, t => r * .24, ax, '08', () => 0, 12);
    },
    braid(a, out, L, k = 1) {
      const ch = chainOf(a.x), c = t => a.clone().addScaledVector(out, Math.sin(Math.min(1, t * 2.5) * Math.PI / 2)).add(V(0, -L * t, 0)); ties.push({ p: c(.9), d: V(0, 1, 0), r: .014 * k });
      const s = V(out.z, 0, -out.x).normalize(), n = V(out.x, 0, out.z).normalize();
      for (let i = 0; i < 3; i++) { const g = i * Math.PI * 2 / 3; lock(t => c(t * .9).addScaledVector(s, Math.sin(t * 21 + g) * .018 * k).addScaledVector(n, Math.sin(t * 42 + g * 2) * .009 * k), t => .02 * k * (1 - t * .35), t => .015 * k * (1 - t * .3), n, ch, hang, 30); }
      for (let i = 0; i < 3; i++) lock(t => c(.88 + t * .2).add(V((i - 1) * .012 * t * k, 0, 0)), t => .013 * k * Math.sin(Math.PI * clamp(.25 + t * .75)) + .001, t => .01 * k * (1 - t) + .001, n, ch, hang2, 5);
    }
  };
  const hang2 = () => .9; S.tail?.(tail);
  const g = new THREE.BufferGeometry(), set = (n, a, k, C = Float32Array) => g.setAttribute(n, new THREE.BufferAttribute(new C(a), k));
  set('position', pos, 3); set('normal', nor, 3); set('uv', uv, 2); set('skinIndex', si, 4, Uint16Array); set('skinWeight', sw, 4); g.setIndex(idx); for (const q of geo.groups) g.addGroup(0, idx.length, q.materialIndex);
  g.userData = { ties, chains, along }; return g;
}
// A 이상: 머리에 둘째 색과 윤기를 점마다 입힌다. 모양은 그대로 함께 쓰고 색만 따로 갖는다. 재질 색에 곱해지므로 비율로 적는다
export function dyeGeo(geo, base, { dye, hair2, tier }) {
  const a = geo.userData.along, p = geo.attributes.position, c = new Float32Array(p.count * 3), A = new THREE.Color(base), B = new THREE.Color(hair2), to = ['r', 'g', 'b'].map(k => Math.min(30, B[k] / Math.max(.004, A[k])));
  for (let i = 0; i < p.count; i++) {
    const t = a[i * 2], part = a[i * 2 + 1], x = p.getX(i), y = p.getY(i) + Math.sin(x * 130) * .004;
    const mix = dye === 'tips' ? ease(clamp((t - .5) / .45)) * .9 : dye === 'streak' ? (part === 2 ? .92 : 0) : dye === 'frame' ? (part === 1 ? ease(clamp((t - .1) / .3)) * .9 : 0) : 0;
    const shine = 1 + (.22 + tier * .1) * Math.exp(-(((y - 1.535) / .011) ** 2)); // 정수리를 두르는 윤기 띠
    for (let k = 0; k < 3; k++) c[i * 3 + k] = lerp(1, to[k], mix) * shine;
  }
  const g = new THREE.BufferGeometry(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(geo.index); for (const q of geo.groups) g.addGroup(q.start, q.count, q.materialIndex); g.userData = geo.userData; return g;
}
// 얼굴형: 같은 식을 얼굴의 모든 조각(피부·눈·눈썹·입)에 적용해 어긋나지 않게 한다
// 눈썹을 굵고 반듯하게: 좌우 위치마다 가운데를 찾아 위아래로 벌리고, 휜 정도를 줄인다
function thicken(p, index, k) {
  const ids = [...new Set(index.array)], old = p.slice(), all = ids.reduce((n, i) => n + old[i * 3 + 1], 0) / ids.length;
  for (const i of ids) { let t = 0, w = 0; for (const q of ids) { const d = (old[q * 3] - old[i * 3]) / .005, e = Math.exp(-d * d); t += old[q * 3 + 1] * e; w += e; } const m = t / w; p[i * 3 + 1] = lerp(m, all, .45) + (old[i * 3 + 1] - m) * k - .001; }
}
export function faceGeo(geo, [jaw, chin, cheek, ex, ey, tilt, gap, thick, iris], kind) {
  if (kind === 'iris' && iris) { ex = iris; ey = iris; tilt *= .3; } // 눈꺼풀만 낮추고 눈동자는 둥글게 둔다
  ex *= 1.1; ey *= 1.16; // 눈을 조금 키운다
  const src = geo.attributes.position, p = new Float32Array(src.count * 3), EX = .034, EY = 1.443;
  for (let i = 0; i < src.count; i++) {
    let x = src.getX(i), y = src.getY(i); const z = src.getZ(i), front = ease(clamp((z + .005) / .05)), s = Math.sign(x) || 1, u = Math.abs(x) - EX, v = y - EY, r = Math.hypot(u / .034, v / .03), k = ease(clamp((1.9 - r) / .9)) * ease(clamp((z - .01) / .025)) * ease(clamp((Math.abs(x) - .004) / .012)); // 콧등은 그대로 둔다(가운데를 넘어가면 접혀서 검은 줄이 된다)
    const nu = u * ex + gap, nv = v * ey + u * tilt; x = s * (EX + lerp(u, nu, k)); y = EY + lerp(v, nv, k);
    x *= 1 + front * (jaw * ease(clamp((1.425 - y) / .05)) + cheek * Math.exp(-(((y - 1.41) / .025) ** 2))); if (y < 1.4) y -= chin * (1.4 - y) * front; p.set([x, y, z], i * 3);
  }
  if (kind === 'brow' && thick) thicken(p, geo.index, thick);
  const g = new THREE.BufferGeometry(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(geo.index); for (const q of geo.groups) g.addGroup(q.start, q.count, q.materialIndex);
  g.morphAttributes = geo.morphAttributes; g.morphTargetsRelative = geo.morphTargetsRelative; return g;
}
