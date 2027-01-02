// 3D 선수: 관절 자세(P), 자세 섞기, 모델 만들기
import { THREE, V, lerp, clamp, ease, scene, ball } from './gym3d.js';
import { hairGeo, faceGeo, dyeGeo } from './hair3d.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

// ---------- 동작: 관절 각도 키프레임 ----------
// 다리 앞으로 = x음수, 무릎 굽힘 = x양수, 상체 숙임 = x양수. 오른팔 내림 z+, 올림 z- (왼팔은 반대)
const NAMES = ['hips', 'spine', 'chest', 'neck', 'head', 'rightUpperArm', 'rightLowerArm', 'rightHand', 'leftUpperArm', 'leftLowerArm', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot'];
const P = {
  ready: { spine: [.3, 0, 0], neck: [-.2, 0, 0], rightUpperArm: [-.1, .75, .95], rightLowerArm: [0, .5, 0], leftUpperArm: [-.1, -.75, -.95], leftLowerArm: [0, -.5, 0], rightUpperLeg: [-.7, 0, -.16], rightLowerLeg: [1.05, 0, 0], rightFoot: [-.35, 0, .1], leftUpperLeg: [-.7, 0, .16], leftLowerLeg: [1.05, 0, 0], leftFoot: [-.35, 0, -.1] },
  runL: { hips: [.1, -.12, 0], spine: [.2, .12, 0], rightUpperArm: [-.75, 0, 1.25], rightLowerArm: [0, 1.2, 0], leftUpperArm: [.55, 0, -1.25], leftLowerArm: [0, -1, 0], leftUpperLeg: [-.95, 0, 0], leftLowerLeg: [.7, 0, 0], rightUpperLeg: [.45, 0, 0], rightLowerLeg: [.75, 0, 0], rightFoot: [.4, 0, 0] },
  runR: { hips: [.1, .12, 0], spine: [.2, -.12, 0], leftUpperArm: [-.75, 0, -1.25], leftLowerArm: [0, -1.2, 0], rightUpperArm: [.55, 0, 1.25], rightLowerArm: [0, 1, 0], rightUpperLeg: [-.95, 0, 0], rightLowerLeg: [.7, 0, 0], leftUpperLeg: [.45, 0, 0], leftLowerLeg: [.75, 0, 0], leftFoot: [.4, 0, 0] },
  plant: { hips: [.2, -.25, 0], spine: [.42, 0, 0], neck: [-.5, 0, 0], rightUpperArm: [1.05, 0, 1.3], rightLowerArm: [0, .15, 0], leftUpperArm: [1.05, 0, -1.3], leftLowerArm: [0, -.15, 0], rightUpperLeg: [-1.15, 0, -.08], rightLowerLeg: [1.5, 0, 0], rightFoot: [-.45, 0, 0], leftUpperLeg: [-1.3, 0, .12], leftLowerLeg: [1.35, 0, 0], leftFoot: [-.2, 0, 0] },
  rise: { spine: [-.1, 0, 0], neck: [-.25, 0, 0], rightUpperArm: [-.1, .3, -1.15], rightLowerArm: [0, .5, 0], leftUpperArm: [.05, -.3, 1.3], leftLowerArm: [0, -.1, 0], rightUpperLeg: [.12, 0, 0], rightLowerLeg: [.15, 0, 0], rightFoot: [.7, 0, 0], leftUpperLeg: [.05, 0, 0], leftLowerLeg: [.15, 0, 0], leftFoot: [.7, 0, 0] },
  cock: { hips: [-.12, -.45, 0], spine: [-.28, -.25, .05], chest: [-.25, -.2, 0], neck: [.1, .4, 0], head: [0, .3, 0], rightUpperArm: [-.3, -.45, -.5], rightLowerArm: [0, 0, -1.75], rightHand: [0, 0, -.3], leftUpperArm: [.25, -.35, 1.2], leftLowerArm: [0, -.15, 0], rightUpperLeg: [.45, 0, -.08], rightLowerLeg: [1.45, 0, 0], rightFoot: [.6, 0, 0], leftUpperLeg: [.25, 0, .08], leftLowerLeg: [1.05, 0, 0], leftFoot: [.6, 0, 0] },
  hit: { hips: [.05, .2, 0], spine: [.16, .2, -.12], chest: [.12, .18, -.08], neck: [-.1, -.2, 0], rightUpperArm: [.22, .1, -1.38], rightLowerArm: [0, .05, 0], rightHand: [.35, 0, 0], leftUpperArm: [.2, -.5, -.85], leftLowerArm: [0, -1.4, 0], rightUpperLeg: [-.15, 0, 0], rightLowerLeg: [.55, 0, 0], rightFoot: [.6, 0, 0], leftUpperLeg: [-.3, 0, .06], leftLowerLeg: [.5, 0, 0], leftFoot: [.6, 0, 0] },
  follow: { hips: [.15, .35, 0], spine: [.45, .25, 0], chest: [.25, .15, 0], neck: [-.45, -.35, 0], rightUpperArm: [.6, 1.1, .75], rightLowerArm: [0, .35, 0], leftUpperArm: [.35, 0, -1.05], leftLowerArm: [0, -.9, 0], rightUpperLeg: [-.4, 0, -.05], rightLowerLeg: [.4, 0, 0], rightFoot: [.35, 0, 0], leftUpperLeg: [-.4, 0, .05], leftLowerLeg: [.4, 0, 0], leftFoot: [.35, 0, 0] },
  land: { spine: [.45, .1, 0], neck: [-.45, 0, 0], rightUpperArm: [.1, .5, .95], rightLowerArm: [0, .5, 0], leftUpperArm: [.1, -.5, -.95], leftLowerArm: [0, -.5, 0], rightUpperLeg: [-1.05, 0, -.12], rightLowerLeg: [1.45, 0, 0], rightFoot: [-.4, 0, 0], leftUpperLeg: [-1.05, 0, .12], leftLowerLeg: [1.45, 0, 0], leftFoot: [-.4, 0, 0] },
  joy: { spine: [-.12, 0, 0], neck: [-.1, 0, 0], rightUpperArm: [0, .2, -.75], rightLowerArm: [0, .4, -1.1], leftUpperArm: [.1, -.1, -1.15], leftLowerArm: [0, -1.6, 0], rightUpperLeg: [-.05, 0, -.14], leftUpperLeg: [-.05, 0, .14], rightLowerLeg: [.1, 0, 0], leftLowerLeg: [.1, 0, 0] },
  block: { spine: [.05, 0, 0], neck: [-.1, 0, 0], rightUpperArm: [.18, 0, -1.42], leftUpperArm: [.18, 0, 1.42], rightUpperLeg: [-.1, 0, 0], rightLowerLeg: [.3, 0, 0], rightFoot: [.5, 0, 0], leftUpperLeg: [-.1, 0, 0], leftLowerLeg: [.3, 0, 0], leftFoot: [.5, 0, 0] }
};
// 팔은 각도 대신 "어느 쪽으로 뻗는지"로 적는다. 오른팔 기준 [위팔 방향, 아래팔 방향, 손바닥 방향], x음수가 바깥쪽. 왼팔은 좌우를 뒤집는다
function arm(side, up, fore, palm) {
  const s = side === 'right' ? 1 : -1, v = d => V(d[0] * s, d[1], d[2]).normalize(), axis = V(-s, 0, 0);
  const U = new THREE.Quaternion().setFromUnitVectors(axis, v(up)), X = v(fore).multiplyScalar(-s), p = v(palm).negate();
  const Y = p.addScaledVector(X, -p.dot(X)).normalize(), F = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, X.clone().cross(Y)));
  return { [side + 'UpperArm']: U, [side + 'LowerArm']: U.clone().invert().multiply(F) };
}
const both = (...d) => ({ ...arm('right', ...d), ...arm('left', ...d) });
const legs = (thigh, knee, wide = .16) => ({ rightUpperLeg: [-thigh, 0, -wide], rightLowerLeg: [knee, 0, 0], rightFoot: [thigh - knee, 0, wide * .6], leftUpperLeg: [-thigh, 0, wide], leftLowerLeg: [knee, 0, 0], leftFoot: [thigh - knee, 0, -wide * .6] });
const stride = { rightUpperLeg: [.3, 0, -.06], rightLowerLeg: [.25, 0, 0], rightFoot: [-.1, 0, 0], leftUpperLeg: [-.35, 0, .06], leftLowerLeg: [.2, 0, 0], leftFoot: [.15, 0, 0] };
Object.assign(P, {
  calm: { spine: [.02, 0, 0], ...legs(.04, .06, .05), ...both([-.22, -.97, .02], [-.12, -.97, .2], [1, 0, 0]) },
  hold: { spine: [.12, 0, 0], neck: [.05, 0, 0], ...stride, ...arm('left', [-.1, -.8, .5], [.25, .05, 1], [0, 1, 0]), ...arm('right', [-.25, -.9, .2], [.35, -.1, .9], [.8, .3, 0]) },
  dip: { spine: [.28, 0, 0], neck: [-.1, 0, 0], ...stride, rightLowerLeg: [.55, 0, 0], leftUpperLeg: [-.6, 0, .06], leftLowerLeg: [.65, 0, 0], ...arm('left', [-.05, -.95, .3], [.1, -.35, .9], [0, 1, 0]), ...arm('right', [-.4, -.9, -.1], [-.1, -.7, .6], [.6, 0, .5]) },
  lift: { spine: [-.12, -.1, 0], neck: [-.3, 0, 0], ...stride, ...arm('left', [-.1, .55, .8], [0, .8, .6], [0, .6, -.8]), ...arm('right', [-.9, -.1, -.4], [-.5, .5, .4], [.3, 0, 1]) },
  standCock: { hips: [0, -.3, 0], spine: [-.16, -.2, 0], chest: [-.12, -.15, 0], neck: [-.1, .5, 0], ...stride, rightUpperArm: P.cock.rightUpperArm, rightLowerArm: P.cock.rightLowerArm, rightHand: P.cock.rightHand, ...arm('left', [-.1, .7, .7], [0, .85, .5], [0, .2, 1]) },
  standHit: { hips: [.03, .15, 0], spine: [.1, .15, -.1], chest: [.08, .12, -.06], neck: [-.15, -.2, 0], ...stride, rightUpperArm: P.hit.rightUpperArm, rightLowerArm: P.hit.rightLowerArm, rightHand: [.1, 0, 0], leftUpperArm: P.hit.leftUpperArm, leftLowerArm: P.hit.leftLowerArm },
  low: { spine: [.42, 0, 0], neck: [-.35, 0, 0], ...legs(1.0, 1.4, .24), ...both([-.35, -.7, .6], [.25, -.25, .95], [.7, .5, .2]) },
  dig: { spine: [.38, 0, 0], neck: [-.3, 0, 0], ...legs(.95, 1.35, .24), ...both([.3, -.35, .9], [.24, -.3, .92], [.75, .6, .1]) },
  digUp: { spine: [.22, 0, 0], neck: [-.3, 0, 0], ...legs(.55, .8, .2), ...both([.3, -.12, .95], [.24, -.05, .97], [.75, .6, .1]) },
  // 옆걸음(벌림, 모음), 블로킹 준비, 블로킹, 몸을 던지듯 받는 디그
  sideA: { spine: [.2, 0, 0], neck: [-.2, 0, 0], ...legs(.5, .85, .42), ...both([-.6, -.35, .7], [.1, .75, .6], [.1, 0, 1]) },
  sideB: { spine: [.15, 0, 0], neck: [-.2, 0, 0], ...legs(.4, .7, .03), ...both([-.6, -.35, .7], [.1, .75, .6], [.1, 0, 1]) },
  blockDip: { spine: [.25, 0, 0], neck: [-.4, 0, 0], ...legs(.95, 1.45, .14), ...both([-.6, -.2, .8], [.05, .9, .4], [.1, 0, 1]) },
  block: { spine: [.06, 0, 0], neck: [-.15, 0, 0], ...legs(.12, .3, .08), rightFoot: [.5, 0, 0], leftFoot: [.5, 0, 0], ...both([-.12, .95, .28], [.02, .95, .3], [0, -.2, 1]) },
  lunge: { hips: [.1, 0, 0], spine: [.5, .1, 0], neck: [-.5, 0, 0], leftUpperLeg: [-1.5, 0, .4], leftLowerLeg: [1.75, 0, 0], leftFoot: [-.3, 0, -.2], rightUpperLeg: [-.35, 0, -.85], rightLowerLeg: [.35, 0, 0], rightFoot: [0, 0, .5], ...both([.3, -.2, .95], [.24, -.12, .95], [.75, .6, .1]) },
  // 몸을 날려 받기: 몸이 바닥과 나란해지고 두 팔을 머리 앞으로 뻗는다
  dive: { hips: [1.32, 0, 0], spine: [-.12, 0, 0], chest: [-.1, 0, 0], neck: [-.7, 0, 0], ...legs(-.12, .25, .12), rightFoot: [.8, 0, 0], leftFoot: [.8, 0, 0], ...both([.2, .9, .35], [.26, .95, .2], [.5, .2, .85]) },
  slide: { hips: [1.42, 0, 0], spine: [-.2, 0, 0], chest: [-.1, 0, 0], neck: [-.8, 0, 0], ...legs(-.2, .5, .14), rightFoot: [.8, 0, 0], leftFoot: [.8, 0, 0], ...both([-.1, .9, .3], [.05, .95, .1], [.3, .2, .9]) },
  handsUp: { spine: [.05, 0, 0], neck: [-.4, 0, 0], ...legs(.45, .75, .12), ...both([-.6, .3, .75], [.42, .9, .02], [.25, .45, .85]) },
  pull: { spine: [.02, 0, 0], neck: [-.1, 0, 0], ...legs(.12, .3, .08), rightFoot: [.5, 0, 0], leftFoot: [.5, 0, 0], ...both([-.75, -.05, -.35], [-.55, .6, -.2], [0, -.2, 1]) },
  setLow: { spine: [.02, 0, 0], neck: [-.5, 0, 0], ...legs(.6, .95, .12), ...both([-.65, .22, .75], [.45, .85, -.1], [.25, .55, .8]) },
  tip: { ...P.hit, rightUpperLeg: [-.1, 0, 0], rightHand: [0, 0, 0], ...arm('right', [-.15, .95, .25], [-.05, .9, .45], [0, -.2, 1]) },
  setPush: { spine: [-.05, 0, 0], neck: [-.45, 0, 0], ...legs(.05, .1, .1), rightFoot: [.35, 0, 0], leftFoot: [.35, 0, 0], ...both([-.3, .85, .5], [.12, .98, .12], [.15, .3, .95]) }
});
const quat = {}; for (const n in P) { quat[n] = {}; for (const b of NAMES) quat[n][b] = P[n][b]?.isQuaternion ? P[n][b] : new THREE.Quaternion().setFromEuler(new THREE.Euler(...(P[n][b] || [0, 0, 0]))); }
function pose(a, keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, A] = keys[i], [t1, B] = keys[i + 1], f = clamp((t - t0) / (t1 - t0)), e = B === 'hit' ? f * f : ease(f);
  for (const b of NAMES) { const n = a.bones[b]; if (n) n.quaternion.slerpQuaternions(quat[A][b], quat[B][b], e); }
}
// 가장 낮은 발이 바닥에 닿도록 몸 높이를 맞춘 뒤 점프 높이를 더한다
const tmp = V(0, 0, 0);
function ground(a, h) {
  // 자세를 잡는 뼈대만 갱신한다. 실제 몸과 머리카락은 vrm.update 직전에 한 번만 갱신한다(scene3d.js refresh)
  const r = a.root, v = a.vrm.scene, n = a.vrm.humanoid.normalizedHumanBonesRoot, set = () => { r.updateMatrix(); r.matrixWorld.copy(r.matrix); v.updateMatrix(); v.matrixWorld.multiplyMatrices(r.matrixWorld, v.matrix); n.updateMatrixWorld(true); };
  r.position.y = 0; set(); let m = 9; for (const f of ['leftFoot', 'rightFoot', 'leftToes', 'rightToes']) { const b = a.bones[f]; if (b) m = Math.min(m, b.matrixWorld.elements[13] - a.rest[f]); }
  r.position.y = h - m; set();
}

const actors = [], shared = {};
// 멀리 있는 선수용: 가까운 꼭짓점을 칸 단위로 합쳐 삼각형을 줄인다. 표정(모프)도 뺀다
function farGeo(geo, cell, uvCell) {
  const p = geo.attributes.position, uv = geo.attributes.uv, seen = new Map(), to = new Uint32Array(p.count), out = [], ix = geo.index, r = Math.round;
  for (let i = 0; i < p.count; i++) { const key = `${r(p.getX(i) / cell)},${r(p.getY(i) / cell)},${r(p.getZ(i) / cell)}` + (uvCell && uv ? `,${r(uv.getX(i) * uvCell)},${r(uv.getY(i) * uvCell)}` : ''); if (!seen.has(key)) seen.set(key, i); to[i] = seen.get(key); }
  for (let i = 0; i < ix.count; i += 3) { const a = to[ix.getX(i)], b = to[ix.getX(i + 1)], c = to[ix.getX(i + 2)]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  const g = new THREE.BufferGeometry(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(out);
  for (const q of geo.groups) g.addGroup(0, out.length, q.materialIndex); return g;
}
const TINY = /Mouth|Eyeline|Brow|Highlight/, blobGeo = new THREE.CircleGeometry(.42, 20), blobMat = new THREE.MeshBasicMaterial({ color: '#3a1a00', transparent: true, opacity: .3, depthWrite: false });
// 그림 바꾸기: 머리·눈·눈썹은 무채색으로 만들어 두고 색을 곱한다
const picture = (tx, w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d', { willReadFrequently: true }), c); const t = tx.clone(); t.source = new THREE.Source(c); t.needsUpdate = true; return t; };
const gray = (tx, gain) => picture(tx, tx.image.width, tx.image.height, (g, c) => { g.drawImage(tx.image, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) { const v = Math.min(255, (a[i] * .5 + a[i + 1] * .35 + a[i + 2] * .15) * gain); a[i] = a[i + 1] = a[i + 2] = v; } g.putImageData(d, 0, 0); });
const PLAIN = { main: '#e4e9ea', dark: '#7d8c90', line: '#7d8c90', plain: true }; // 아직 우리 팀이 아닌 선수(team 2)
// 우리 팀 유니폼은 club.js, 상대 팀은 선수마다 적힌 kit
const KIT = { main: '#3f8ef5', dark: '#1f4a94', line: '#ffffff' }, LIB = { main: '#f4f6fa', dark: '#1f4a94', line: '#1f4a94' };
const kitOf = (p, team) => p.kit || (team === 0 ? globalThis.CLUB.kit(p.pos === 'L') : team === 1 ? p.pos === 'L' ? LIB : KIT : PLAIN), wearOf = (p, team) => { const k = kitOf(p, team); return 'kit' + team + p.id + (p.pos === 'L') + k.main + (k.pat || 0); };
// 유니폼: 앞뒤가 펼쳐진 옷 그림에 등번호와 이름을 그린다. 가로 .5가 몸 가운데, 앞판 .11~.43, 뒤판 .60~.92
const jersey = (tx, k, p) => picture(tx, 768, 768, g => {
  g.scale(.75, .75); // 좌표는 1024 기준
  g.fillStyle = k.main; g.fillRect(0, 0, 1024, 1024); g.fillStyle = k.dark;
  // 무늬: 1 세로줄, 2 사선, 3 반반. 몸판 앞(위쪽)과 뒤(아래쪽)에 그린다
  if (k.pat) for (const [y, h] of [[100, 350], [595, 360]]) { g.save(); g.beginPath(); g.rect(270, y, 484, h); g.clip(); g.globalAlpha = k.pat === 1 ? .55 : .8; if (k.pat === 1) for (let x = 284; x < 754; x += 76) g.fillRect(x, y, 34, h); if (k.pat === 2) { g.beginPath(); g.moveTo(270, y + h * .55); g.lineTo(754, y - h * .1); g.lineTo(754, y + h * .3); g.lineTo(270, y + h * .95); g.fill(); } if (k.pat === 3) g.fillRect(512, y, 250, h); g.restore(); }
  for (const y of [380, 885]) { g.fillRect(300, y, 424, 12); } for (const y of [100, 590]) for (const x of [0, 870]) g.fillRect(x, y, 154, 420 * .28);
  g.fillStyle = k.line; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = k.dark === k.line ? k.main : k.dark;
  const t = (s, x, y, px, w) => { g.font = `${px}px "Black Han Sans",-apple-system,sans-serif`; g.lineWidth = w; g.strokeText(s, x, y); g.fillText(s, x, y); };
  if (!k.plain) { t(p.no, 512, 300, 92, 10); t(p.no, 512, 830, 168, 14); t(p.name, 512, 690, 40, 6); }
  g.globalCompositeOperation = 'multiply'; g.drawImage(tx.image, 0, 0, 1024, 1024);
});
// 아기자기한 비율: 머리는 크게, 몸은 조금 작게
const BIG = 1.35, SMALL = .93;
// 볼터치: 얼굴 그림의 두 볼 자리에 옅은 분홍을 얹는다. 피부색은 나중에 곱해진다
const blush = (tx, k = 1) => picture(tx, tx.image.width, tx.image.height, (g, c) => { const W = c.width; g.drawImage(tx.image, 0, 0); g.globalCompositeOperation = 'multiply'; for (const u of [.33, .67]) { const x = u * W, y = .665 * W, r = .05 * W, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,120,125,${.6 * k})`); q.addColorStop(.45, `rgba(255,130,135,${.4 * k})`); q.addColorStop(1, 'rgba(255,140,140,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } });
// 또렷한 얼굴(FACE.clear)만: 쌍꺼풀, 콧날, 입술을 얼굴 그림에 더 그린다. 좌표는 그림 너비를 1000으로 본다
const makeup = tx => picture(tx, tx.image.width, tx.image.height, (g, c) => {
  g.drawImage(tx.image, 0, 0); g.scale(c.width / 1000, c.width / 1000); g.lineCap = 'round';
  for (const s of [-1, 1]) { g.save(); g.translate(500, 0); g.scale(s, 1); g.strokeStyle = 'rgba(140,78,62,.75)'; g.lineWidth = 4; g.beginPath(); g.moveTo(104, 515); g.quadraticCurveTo(160, 484, 222, 519); g.stroke(); g.restore(); }
  const n = g.createLinearGradient(488, 0, 512, 0); n.addColorStop(0, 'rgba(205,140,115,0)'); n.addColorStop(.5, 'rgba(255,255,255,.55)'); n.addColorStop(1, 'rgba(205,140,115,0)'); g.fillStyle = n; g.fillRect(488, 560, 24, 92);
  g.fillStyle = '#e39186'; g.beginPath(); g.moveTo(446, 757); g.quadraticCurveTo(478, 741, 490, 741); g.quadraticCurveTo(500, 746, 510, 741); g.quadraticCurveTo(522, 741, 554, 757); g.closePath(); g.fill();
  g.fillStyle = '#ec9f94'; g.beginPath(); g.moveTo(446, 757); g.quadraticCurveTo(500, 798, 554, 757); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(500, 769, 20, 4, 0, 0, 7); g.fill();
  g.strokeStyle = '#a8524c'; g.lineWidth = 4; g.beginPath(); g.moveTo(440, 754); g.quadraticCurveTo(470, 760, 500, 757); g.quadraticCurveTo(530, 760, 560, 754); g.stroke();
});
// ---------- A 이상의 디테일(looks.js detail) ----------
// 감독의 눈으로 보기 전의 후보(team 2)는 숨긴다. 얼굴만 보고 등급을 알면 안 된다
const detailOf = (p, team) => team === 2 && !p.seen ? null : globalThis.LOOKS.detail(p), sigOf = d => d ? Object.values(d).join('') : '';
// 얼굴 그림: 눈두덩, 쌍꺼풀, 속눈썹 꼬리, 콧등 빛, 입술, 점. 좌표는 그림 너비를 1000으로 본다. 바탕은 볼터치까지 그린 그림
const adorn = (tx, d, clear) => picture(tx, 768, 768, (g, c) => {
  g.drawImage(tx.image, 0, 0, c.width, c.height); g.scale(c.width / 1000, c.width / 1000); g.lineCap = 'round'; const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  for (const s of [-1, 1]) {
    g.save(); g.translate(500, 0); g.scale(s, 1); g.save(); g.globalCompositeOperation = 'multiply'; g.translate(166, 520); g.scale(1, .42); const q = g.createRadialGradient(0, 0, 20, 0, 0, 82); q.addColorStop(0, d.shade); q.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = .45 + d.tier * .1; g.fillStyle = q; g.fillRect(-90, -90, 180, 180); g.restore();
    if (!clear) { g.strokeStyle = 'rgba(140,78,62,.7)'; g.lineWidth = 3.6; g.beginPath(); g.moveTo(110, 511); g.quadraticCurveTo(160, 482, 218, 512); g.stroke(); }
    g.fillStyle = '#2a1512'; for (const [x, y, l] of d.tier > 1 ? [[208, 531, 30], [200, 521, 24]] : [[208, 530, 25]]) { g.beginPath(); g.moveTo(x - 6, y - 5); g.quadraticCurveTo(x + l * .6, y - 3, x + l, y - l * .62); g.quadraticCurveTo(x + l * .6, y + 5, x - 4, y + 7); g.fill(); } g.restore();
  }
  if (!clear) {
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(500, 640, 5, 11, 0, 0, 7); g.fill();
    g.globalAlpha = .75; g.fillStyle = d.lip; g.beginPath(); g.moveTo(456, 757); g.quadraticCurveTo(482, 745, 500, 749); g.quadraticCurveTo(518, 745, 544, 757); g.quadraticCurveTo(500, 788, 456, 757); g.fill(); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(500, 768, 13, 3, 0, 0, 7); g.fill(); g.strokeStyle = '#a8524c'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(442, 755); g.quadraticCurveTo(500, 761, 558, 755); g.stroke();
  }
  const mole = '#5a3028'; if (d.mark === 'eye') dot(694, 604, 5.5, mole); if (d.mark === 'eye2') { dot(690, 602, 5.5, mole); dot(706, 617, 4.2, mole); } if (d.mark === 'mouth') dot(572, 782, 5.5, mole);
  if (d.mark === 'freckle') for (const [x, y, r] of [[418, 636, 4], [396, 652, 5], [372, 640, 4], [350, 660, 4.5], [404, 674, 4], [470, 634, 3.5], [530, 636, 3.5], [582, 638, 4], [604, 654, 5], [628, 641, 4], [650, 662, 4.5], [596, 675, 4]]) dot(x, y, r, 'rgba(176,104,72,.7)');
  if (d.mark === 'tape') { g.save(); g.translate(650, 668); g.rotate(.3); g.fillStyle = '#ffe9c6'; g.strokeStyle = '#c08a5c'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(-40, -13, 80, 26, 12); g.fill(); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(-15, -12, 30, 24); for (const x of [-30, -23, 23, 30]) dot(x, 0, 2, '#c08a5c'); g.restore(); }
});
// 눈동자 그림: 무채색 눈동자(base)에 색을 입히고 아래쪽에 둘째 색, 동공 둘레에 무늬를 그린다. 색이 이미 들어 있으므로 재질은 흰색
const iris = (base, d, eye) => picture(base, 1024, 512, (g, c) => {
  g.drawImage(base.image, 0, 0, 1024, 512); g.globalCompositeOperation = 'multiply'; g.fillStyle = eye; g.fillRect(0, 0, 1024, 512);
  for (const X of [259, 763]) {
    g.save(); g.translate(X, 260); g.scale(1, 1.16); g.beginPath(); g.arc(0, 0, 103, 0, 7); g.clip(); g.globalCompositeOperation = 'screen';
    const q = g.createRadialGradient(0, 62, 6, 0, 46, 98); q.addColorStop(0, d.eye2); q.addColorStop(.55, d.eye2 + '88'); q.addColorStop(1, d.eye2 + '00'); g.fillStyle = q; g.globalAlpha = .6 + d.tier * .1; g.fillRect(-110, -60, 220, 180); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = g.strokeStyle = d.eye2; g.lineCap = 'round';
    const spin = (n, f) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * Math.PI * 2); f(i); g.restore(); } };
    if (d.iris === 'ray') { g.globalAlpha = .8; g.lineWidth = 5; spin(14, i => { g.beginPath(); g.moveTo(0, 46); g.lineTo(0, i % 2 ? 66 : 82); g.stroke(); }); }
    if (d.iris === 'petal') { g.globalAlpha = .7; spin(6, () => { g.beginPath(); g.ellipse(0, 60, 13, 22, 0, 0, 7); g.fill(); }); }
    if (d.iris === 'ring') { g.globalAlpha = .85; for (const [r, w] of [[52, 6], [74, 4]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } }
    if (d.iris === 'clock') { g.globalAlpha = .9; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 78, 0, 7); g.stroke(); spin(12, i => { g.lineWidth = i % 3 ? 4 : 8; g.beginPath(); g.moveTo(0, 60); g.lineTo(0, 74); g.stroke(); }); }
    if (d.iris === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 21 : 48, t = i * Math.PI / 5; g.lineTo(Math.sin(t) * r, -Math.cos(t) * r); } g.closePath(); g.fill(); }
    if (d.tier > 2) { g.globalAlpha = .95; g.strokeStyle = '#ffd766'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 88, .25, Math.PI - .25); g.stroke(); }
    g.globalAlpha = .95; g.fillStyle = '#fff'; for (const [x, y, r] of d.tier > 1 ? [[46, 50, 11], [-50, 38, 7], [30, 70, 5]] : [[44, 52, 9]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.restore();
  }
});
const tieGeo = new THREE.TorusGeometry(1, .38, 6, 12);
// 만들기만 하고 actors에는 넣지 않는다. 버릴 때는 dropActor
// 모델 그림은 한 번만 풀어서 모두가 나눠 쓴다(loads). still이 켜진 가지는 행렬 계산을 건너뛴다(쉬는 선수, 자세만 정하는 보조 뼈대)
const loads = {}, rest = o => { const up = o.updateMatrixWorld; o.updateMatrixWorld = function (f) { if (!this.still) up.call(this, f); }; return o; };
async function makeActor(data, i, team, player) {
  await document.fonts?.load('40px "Black Han Sans"', player.name + player.no).catch(() => {});
  const L = new GLTFLoader(); L.register(p => { p.sourceCache = loads; return new VRMLoaderPlugin(p); }); const K = globalThis.LOOKS, look = player.look, kit = kitOf(player, team), worn = wearOf(player, team), det = detailOf(player, team), own = det ? 'own' + sigOf(det) + look.face + look.eye : '';
  const vrm = (await L.parseAsync(data.slice(0), '')).userData.vrm; VRMUtils.removeUnnecessaryVertices(vrm.scene); VRMUtils.combineSkeletons(vrm.scene);
  const root = new THREE.Group(); root.add(vrm.scene); root.rotation.y = team ? Math.PI : 0; root.updateMatrixWorld(true);
  const tint = (m, c, s = c) => { m.color?.set(c); m.shadeColorFactor?.set(s); }, dim = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString(); let ties = [], chains = null;
  vrm.scene.traverse(n => {
    if (!n.isMesh) return; const mats = [].concat(n.material), name = mats[0].name, face = /^Face/.test(n.name) || /^Face/.test(n.parent.name); n.castShadow = !face; n.frustumCulled = false;
    // 모양은 머리 모양·얼굴형이 같은 선수끼리 함께 쓴다
    const hair = /^Hair_/.test(name), id = 'geo' + n.name + (hair ? look.hair + look.bangs : face ? look.face : ''), old = n.geometry;
    shared['src' + n.name] ??= old; const src = shared['src' + n.name];
    if (!shared[id]) { n.geometry = src; const near = hair ? hairGeo(n, look.hair, look.bangs) : face ? faceGeo(src, K.FACE[look.face], /Brow/.test(name) ? 'brow' : /Iris|Highlight/.test(name) ? 'iris' : '') : src; shared[id] = { near, far: farGeo(near, face ? .012 : hair ? .022 : .025, /HAIR/.test(name) ? 0 : 6) }; }
    let shape = shared[id]; if (hair && det) { const near = shape.near; shape = shared[id + det.dye + det.hair2 + det.tier + look.color] ??= (g => ({ near: g, far: farGeo(g, .022, 0) }))(dyeGeo(near, K.COLOR[look.color], det)); for (const m of mats) if (!m.isOutline) { m.vertexColors = true; m.ignoreVertexColor = false; m.needsUpdate = true; } }
    if (old !== src) old.dispose(); n.geometry = shape.near; (vrm.parts ??= []).push({ n, ...shape, tiny: TINY.test(name) });
    if (hair) ({ ties, chains } = shape.near.userData);
    if (face && n.morphTargetDictionary) for (const k in K.MOOD[look.mood]) n.morphTargetInfluences[n.morphTargetDictionary[k]] = K.MOOD[look.mood][k];
    for (const m of mats) {
      if (m.isOutline) (vrm.lines ??= []).push(m); const wear = /Tops/.test(m.name) ? worn : '', plain = /HAIR|Brow/.test(m.name) ? 1 : /Iris/.test(m.name) ? 2 : 0;
      for (const key of ['map', 'normalMap', 'shadeMultiplyTexture', 'emissiveMap', 'matcapTexture', 'rimMultiplyTexture', 'outlineWidthMultiplyTexture', 'shadingShiftTexture', 'uvAnimationMaskTexture']) {
        const tx = m[key]; if (!tx) continue; const pic = key === 'map' || key === 'shadeMultiplyTexture', id = m.name.replace(/ \(Outline\)/, '') + (pic ? 'pic' + wear : key) + (pic && /^clear/.test(look.face) && /Face_00_SKIN/.test(m.name) ? 'clear' : '');
        shared[id] ??= pic && wear ? jersey(tx, kit, player) : pic && /Face_00_SKIN/.test(m.name) ? (/^clear/.test(look.face) ? blush(makeup(tx), .45) : blush(tx)) : pic && plain ? gray(tx, plain === 2 ? 1.5 : /HairBack/.test(m.name) ? 1.7 : 1.75) : tx; if (shared[id] !== tx) { m[key] = shared[id]; tx.dispose(); }
        if (pic && own && /Face_00_SKIN|Iris/.test(m.name)) m[key] = shared[m.name.replace(/ \(Outline\)/, '') + own] ??= plain === 2 ? iris(shared[id], det, K.EYE[look.eye]) : adorn(shared[id], det, /^clear/.test(look.face));
      }
      const h = K.COLOR[look.color];
      if (/HAIR/.test(m.name)) { tint(m, h, dim(h, .62)); m.emissive?.set(dim(h, .5)); } if (/Brow/.test(m.name)) tint(m, dim(h, .55)); if (/Iris/.test(m.name)) tint(m, det ? '#ffffff' : K.EYE[look.eye]);
      if (/SKIN/.test(m.name)) { const [c, s] = K.SKIN[look.skin]; m.color?.set(c); m.shadeColorFactor?.multiply(new THREE.Color(s)); }
      if (wear) tint(m, '#ffffff', '#b9b4cc'); if (/Bottoms/.test(m.name)) tint(m, kit.dark, dim(kit.dark, .6));
    }
  });
  const a = { vrm, root, team, i, wear: worn, own, p: player, plan: [], bones: {}, rest: {} };
  rest(root); a.guide = rest(vrm.humanoid.normalizedHumanBonesRoot);
  for (const b of [...NAMES, 'leftToes', 'rightToes']) a.bones[b] = vrm.humanoid.getNormalizedBoneNode(b);
  // 머리끈. 쓰지 않는 머리카락 뼈는 흔들림 계산에서 뺀다
  const head = vrm.humanoid.getRawBoneNode('head'); for (const t of ties) { const m = new THREE.Mesh(tieGeo, new THREE.MeshLambertMaterial({ color: team ? '#ffffff' : '#ffd23f' })); m.scale.setScalar(t.r); m.position.copy(t.p); m.quaternion.setFromUnitVectors(V(0, 0, 1), t.d); root.add(m); m.updateMatrixWorld(); let bone = head; if (t.p.y < 1.3) bone = vrm.scene.getObjectByName(`J_Sec_Hair${t.p.y < 1.15 ? 4 : 3}_${t.p.x > .05 ? '05' : t.p.x < -.05 ? '10' : '08'}`) || head; bone.attach(m); }
  const sb = vrm.springBoneManager; if (sb && chains) for (const j of [...sb.joints]) { const n = /Hair\d_(\d+)/.exec(j.bone.name); if (n && !chains.has(n[1])) sb.deleteJoint(j); }
  if (sb) for (const j of sb.joints) if (/Hair/.test(j.bone.name)) { const t = j.settings; t.stiffness *= 1.4; t.dragForce = Math.min(.85, t.dragForce + .25); t.gravityPower += .1; const n = /Hair\d_(\d+)/.exec(j.bone.name)?.[1]; (vrm.locks ??= []).push({ b: j.bone, q: j.bone.quaternion.clone(), max: n < 5 ? .05 : n > 10 ? .09 : .2 }); }
  // 위의 max: 마디가 꺾이는 한계(라디안). 앞머리(01~04)와 옆머리(11, 12)는 거의 안 꺾이고 뒷머리와 묶은 머리만 흔들린다. scene3d.js refresh가 지킨다
  // 키와 체형. 키가 작을수록 머리가 조금 커 보이게 한다
  const s = SMALL * player.h / 100 / (a.bones.head.getWorldPosition(tmp).y + .2), w = K.BUILD[look.build], hd = BIG * (182 / player.h) ** .5; vrm.scene.scale.set(s * w, s, s * w); head.scale.set(hd / w, hd, hd / w); root.updateMatrixWorld(true);
  for (const f of ['leftFoot', 'rightFoot', 'leftToes', 'rightToes']) if (a.bones[f]) a.rest[f] = a.bones[f].getWorldPosition(tmp).y;
  for (const b of ['rightHand', 'leftHand', 'rightMiddleProximal', 'leftMiddleProximal']) a.bones[b] = vrm.humanoid.getNormalizedBoneNode(b) || a.bones[b];
  a.blob = new THREE.Mesh(blobGeo, blobMat); a.blob.rotation.x = -Math.PI / 2; a.blob.position.y = .012; root.visible = a.blob.visible = false; scene.add(a.blob); scene.add(root); return a;
}
// 그 선수만 쓰던 것(유니폼 그림, 재질, 뼈 그림)만 지운다. 머리·얼굴 모양과 그림은 다른 선수도 쓴다
function dropActor(a) {
  scene.remove(a.root, a.blob); a.root.traverse(n => { if (!n.isMesh) return; n.skeleton?.dispose(); for (const m of [].concat(n.material)) m.dispose(); });
  const wear = a.wear; for (const k in shared) if (k.endsWith('pic' + wear)) { shared[k].dispose(); delete shared[k]; }
  if (a.own && ![...actors, ...spare].some(b => b.own === a.own)) for (const k in shared) if (k.endsWith(a.own)) { shared[k].dispose(); delete shared[k]; }
}
const place = (a, x, z, yaw = a.team ? Math.PI : 0) => { a.root.position.x = x; a.root.position.z = z; a.root.rotation.y = yaw; };
// 공을 쳐다본다(몸 기준 각도로 목을 돌린다)
function watch(a) {
  const dx = ball.position.x - a.root.position.x, dz = ball.position.z - a.root.position.z, dy = ball.position.y - a.root.position.y - 1.6;
  let y = Math.atan2(dx, dz) - a.root.rotation.y; y = clamp(Math.atan2(Math.sin(y), Math.cos(y)), -1, 1);
  a.bones.neck.quaternion.setFromEuler(new THREE.Euler(clamp(-Math.atan2(dy, Math.hypot(dx, dz) + .3), -.65, .3) - .2, y * .7, 0, 'YXZ'));
}
const at = (a, ...names) => { const p = V(0, 0, 0); for (const n of names) p.add(a.bones[n].getWorldPosition(tmp)); return p.divideScalar(names.length); };
const spare = []; // 지금 쉬고 있는 미들(팀마다 한 명). 모델은 만들어 두고 보이지만 않게 한다
export { spare, wearOf, detailOf, sigOf, NAMES, actors, pose, ground, makeActor, dropActor, place, watch, at };
