// 3D 경기장: 렌더러, 조명, 코트, 관중, 공, 효과 재료. 좌표(m): x 좌우(+x가 화면 왼쪽), y 높이, z 앞뒤(우리 -9 ~ 상대 +9)
import * as THREE from 'three';
const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);

const R = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#06343d'); scene.fog = new THREE.Fog('#06343d', 22, 48);
const cam = new THREE.PerspectiveCamera(40, 1, .1, 90);
scene.add(new THREE.HemisphereLight('#eefaff', '#d9a77c', 1.9));
const sun = new THREE.DirectionalLight('#fff4e0', 2.2); sun.position.set(5, 13, -6); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 32 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true; scene.add(sun);

// ---------- 체육관 ----------
function floorTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const g = c.getContext('2d');
  g.fillStyle = '#f0a35a'; g.fillRect(0, 0, 1024, 2048); g.fillStyle = '#e58d42'; g.fillRect(0, 683, 1024, 682);
  for (let x = 0; x < 1024; x += 32) for (let y = -200; y < 2048; y += 256) { g.fillStyle = `rgba(${Math.random() < .5 ? '90,40,0' : '255,240,210'},${Math.random() * .09})`; g.fillRect(x, y + (x * 7) % 256, 31, 255); }
  g.strokeStyle = '#fff'; g.lineWidth = 12; g.strokeRect(6, 6, 1012, 2036); g.lineWidth = 9; for (const y of [683, 1024, 1365]) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function add(geo, mat, x, y, z, shadow) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = !!shadow; scene.add(m); return m; }
const std = (color, roughness = .6) => new THREE.MeshStandardMaterial({ color, roughness });
const ground = std('#0b6a78', .5), step = std('#12707e', .9), beam = new THREE.MeshBasicMaterial({ color: '#0d4c58' });
add(new THREE.PlaneGeometry(60, 60), ground, 0, -.01, 0).rotation.x = -Math.PI / 2;
add(new THREE.PlaneGeometry(9, 18), new THREE.MeshStandardMaterial({ map: floorTex(), roughness: .38 }), 0, 0, 0).rotation.x = -Math.PI / 2;
{
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#ffffffcc'; g.lineWidth = 2;
  for (let x = 0; x <= 1024; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); } for (let y = 0; y <= 128; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 12); g.fillRect(0, 120, 1024, 8);
  const net = add(new THREE.PlaneGeometry(9.6, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, side: 2, depthWrite: false }), 0, 1.74, 0); net.receiveShadow = false;
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(.06, .06, 2.45), std('#ffd23f'), s * 5, 1.22, 0, 1); add(new THREE.CylinderGeometry(.015, .015, 1.8), std('#e5264b'), s * 4.5, 2.14, 0); }
}
// 작은 체육관의 벽 그림: 아래는 나무판, 위는 창문
const wallPic = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#e8dcc2'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#b98550'; g.fillRect(0, 300, 1024, 212); g.fillStyle = '#8d5f33'; g.fillRect(0, 294, 1024, 10);
  g.strokeStyle = '#00000018'; g.lineWidth = 3; for (let x = 0; x <= 1024; x += 64) { g.beginPath(); g.moveTo(x, 304); g.lineTo(x, 512); g.stroke(); }
  for (let x = 40; x < 1024; x += 256) { g.fillStyle = '#fff'; g.fillRect(x, 60, 176, 128); g.fillStyle = '#a9d8ea'; g.fillRect(x + 8, 68, 76, 112); g.fillRect(x + 92, 68, 76, 112); g.fillStyle = '#ffffff70'; g.beginPath(); g.moveTo(x + 20, 180); g.lineTo(x + 60, 68); g.lineTo(x + 78, 68); g.lineTo(x + 38, 180); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2; return t;
})(), wallMat = new THREE.MeshBasicMaterial({ map: wallPic, fog: false });
// 리그가 올라갈수록 경기장이 커진다. rows: 관중석 줄 수, 나머지는 색
const HALLS = [
  { rows: 2, wall: '#d9d2c4', back: '#4a3a28', ground: '#4f8a63', step: '#9c7247', beam: '#7d6a52' },
  { rows: 4, wall: '#b9ccd6', back: '#22384a', ground: '#2f6f9a', step: '#5d7f95', beam: '#4a6274' },
  { rows: 9, back: '#06343d', ground: '#0b6a78', step: '#12707e', beam: '#0d4c58' },
  { rows: 9, back: '#0b1030', ground: '#2a2f7a', step: '#323a86', beam: '#ffd23f' }
];
let hall = HALLS[2];
function setHall(lv) {
  hall = HALLS[lv] || HALLS[2]; scene.background.set(hall.back); scene.fog.color.set(hall.back); ground.color.set(hall.ground); step.color.set(hall.step); beam.color.set(hall.beam); wallMat.color.set(hall.wall || '#fff');
  for (const [r, m] of rows) m.visible = r < hall.rows; for (const w of walls) { w.visible = !!hall.wall; w.position.z = .75 + hall.rows; }
}
// 관중: setCrowd(찬 정도 0~1, 인기 0~1, 상대 색)으로 다시 앉힌다. 모양은 아주 단순하게(한 사람 28면) 해서 만석이어도 가볍다
const boards = [[0, 13, 0, 30], [0, -13, Math.PI, 30], [11, 0, Math.PI / 2, 26], [-11, 0, -Math.PI / 2, 26]];
const cols = ['#0d5663', '#e5264b', '#f3f0e6', '#2f7de1', '#0f6b78', '#ffd23f'].map(c => new THREE.Color(c));
const per = 297, bodyGeo = new THREE.CylinderGeometry(.17, .29, .88, 4, 1, true), headGeo = new THREE.IcosahedronGeometry(.19, 0), bodyMat = new THREE.MeshLambertMaterial(), headMat = new THREE.MeshLambertMaterial({ color: '#e9b595' });
const o = new THREE.Object3D(), stands = [], rows = [], walls = [];
for (const [bx, bz, ry, w] of boards) {
  const g = new THREE.Group(); g.position.set(bx, 0, bz); g.rotation.y = ry; scene.add(g);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1, .1), std('#f3f0e6')); wall.position.y = .5; g.add(wall);
  for (let r = 0; r < 9; r++) { const st = new THREE.Mesh(new THREE.BoxGeometry(w, .75, 1), step); st.position.set(0, .4 + r * .7, 1.2 + r); g.add(st); rows.push([r, st]); }
  g.updateMatrixWorld(); const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, per), heads = new THREE.InstancedMesh(headGeo, headMat, per); scene.add(bodies, heads);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w + 14, 10.6), wallMat); back.position.y = 5.3; back.rotation.y = Math.PI; g.add(back); walls.push(back); // 작은 체육관의 벽. 안쪽에서만 보인다
  stands.push({ g, bx, bz, w, bodies, heads });
}
// 플래카드: 그림 한 장(여덟 칸)을 나눠 쓰고 모두 한 번에 그린다. 두 줄을 가리므로 뒤에 숨는 관중은 만들지 않는다
const SPOT = [[0, 0, 3], [3, 4.5, 2], [2, -4.5, 2], [0, -7.5, 1], [3, -3.5, 4], [2, 3.5, 4], [0, 0, 6], [0, 7.5, 1]], MORE = [[0, -7.5, 5], [3, 9.5, 3], [2, -9.5, 3], [0, 7.5, 5], [3, 4.5, 6], [2, -4.5, 6], [3, -9.5, 1]], BW = 5.6, BH = 1.4; // [관중석, 가로 자리, 줄]. 마지막은 상대 팀. MORE는 관중이 많을 때 같은 그림으로 더 거는 자리
const bc = document.createElement('canvas'); bc.width = bc.height = 1024; const btx = new THREE.CanvasTexture(bc); btx.colorSpace = THREE.SRGBColorSpace; btx.anisotropy = 4;
const flags = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: btx })); scene.add(flags);
// words: 중요한 것부터 일곱 개까지, foeWord: 상대 팀 플래카드 글
function setFlags(fill, words, foeWord, foe) {
  const show = SPOT.map((a, i) => i === 7 ? foeWord && fill > .15 && [a, foeWord] : i < Math.min(words.length, 2 + Math.round(fill * 7)) && [a, words[i]]), g = bc.getContext('2d'), pos = [], uv = [], held = [], v = V(0, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
  show.forEach((x, i) => {
    if (!x) return; const text = x[1], [bg, ink] = i === 7 ? [foe, '#ffffff'] : [[DATA.home.color, '#ffffff'], ['#fff6dc', DATA.home.color], ['#ffd23f', DATA.home.dark]][i % 3], px = i % 2 * 512, py = (i >> 1) * 256;
    g.save(); g.translate(px, py); g.scale(1, 2); g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.strokeStyle = ink; g.lineWidth = 5; g.strokeRect(9, 9, 494, 110); g.fillStyle = ink; g.font = '74px "Gamdok Big",sans-serif'; g.fillText(text, 256, 68, 460); g.restore();
    const q = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]; // 코트 쪽을 보게 좌우를 뒤집는다
    for (const [k, cx, r0] of fill > .45 && MORE[i] ? [x[0], MORE[i]] : [x[0]]) { const r = Math.min(r0, hall.rows - 2); if (held.some(h => h[0] === k && Math.abs(h[1] - cx) < BW && Math.abs(h[2] - r) < 2)) continue; held.push([k, cx, r]); for (const [sx, sy] of q) { v.set(cx - sx * BW / 2, .74 + r * .7 + sy * BH, .64 + r).applyMatrix4(stands[k].g.matrixWorld); pos.push(v.x, v.y, v.z); uv.push((px + 4 + (sx + 1) * 252) / 1024, 1 - (py + 4 + (1 - sy) * 248) / 1024); } }
  });
  const G = flags.geometry; G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.computeBoundingSphere(); flags.visible = pos.length > 0; btx.needsUpdate = true;
  return held;
}
// 코트를 두른 광고판. 네 면을 한 번에 그린다. 팀 이름이나 색이 바뀌면 setBoards로 다시 그린다
let setBoards;
{
  const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  const words = ['', '한 번 더!', '오늘도 체육관', '끝까지 간다'], bg = [[], ['#f3f0e6', '#0d4c58'], ['#0d5663', '#ffd23f'], []], font = '78px "Gamdok Big"', draw = () => { words[0] = DATA.home.name; bg[0] = [DATA.home.color, '#fff']; bg[3] = ['#ffd23f', DATA.home.dark]; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; words.forEach((w, i) => { g.fillStyle = bg[i][0]; g.fillRect(i * 512, 0, 512, 128); g.fillStyle = bg[i][1]; g.font = font + ',sans-serif'; g.fillText(w, i * 512 + 256, 70, 470); }); t.needsUpdate = true; };
  setBoards = () => { draw(); document.fonts?.load(font, words.join('')).then(draw, () => {}); }; setBoards(); const pos = [], uv = [], v = V(0, 0, 0);
  for (const { g, w } of stands) for (const [sx, sy] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { v.set(-sx * w / 2, .06 + sy * .88, -.07).applyMatrix4(g.matrixWorld); pos.push(v.x, v.y, v.z); uv.push((sx + 1) / 2 * w / 14, sy); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); scene.add(new THREE.Mesh(q, new THREE.MeshBasicMaterial({ map: t, color: '#d8d8d8' })));
}
// 심판: 네트 옆 높은 의자. 카메라가 가까이 오면 가리지 않게 숨긴다
const judge = new THREE.Group(); judge.position.set(6.1, 0, 0); scene.add(judge);
for (const [geo, color, x, y, z, rz = 0] of [[new THREE.BoxGeometry(.06, 1.5, .5), '#f3f0e6', -.3, .75, 0, .12], [new THREE.BoxGeometry(.06, 1.5, .5), '#f3f0e6', .32, .75, 0, -.12], [new THREE.BoxGeometry(.62, .07, .56), '#e5264b', 0, 1.5, 0], [new THREE.CylinderGeometry(.19, .17, .62, 8), '#f7f7f2', .02, 1.92, 0], [new THREE.SphereGeometry(.15, 12, 8), '#e9b595', 0, 2.38, 0], [new THREE.SphereGeometry(.16, 12, 6, 0, 7, 0, 1.5), '#2c2a35', .02, 2.41, 0], [new THREE.BoxGeometry(.46, .14, .3), '#1d2b3a', -.2, 1.6, 0], [new THREE.BoxGeometry(.13, .5, .28), '#1d2b3a', -.4, 1.32, 0]]) { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true; judge.add(m); }
function setCrowd(fill, fan = 0, foe = '#2f7de1', words = [], foeWord = '') {
  const red = new THREE.Color(DATA.home.color), other = new THREE.Color(foe), held = setFlags(fill, words, foeWord, foe); document.fonts?.load('74px "Gamdok Big"', words.join('') + foeWord).then(() => setFlags(fill, words, foeWord, foe), () => {}); // 글꼴은 글자마다 따로 받으므로, 다 받으면 다시 그린다
  stands.forEach(({ g, bx, bz, w, bodies, heads }, k) => {
    let n = 0, m = 0; const mine = held.filter(f => f[0] === k);
    for (let i = 0; i < per; i++) {
      // 앞줄부터 차고, 적을 때는 서너 명씩 모여 앉는다. 플래카드 바로 뒷줄은 들고 있는 사람들이라 머리만 그린다
      const r = i % 9, c = Math.floor(i / 9); if (r >= hall.rows) continue; const x0 = (c - 16) * w / 33, by = mine.find(f => Math.abs(x0 - f[1]) < BW / 2 - .1 && (r === f[2] || r === f[2] + 1)); if (by && r === by[2]) continue;
      const group = Math.sin(c * 1.7 + bx + bz * 2 + r * .9) > .35 ? 1.8 : .35, near = lerp(group, 1.25, clamp(fill * 1.3, 0, 1)); if (Math.random() > (by ? .85 : fill * near * (1.9 - r * .22 * (1.15 - fill)))) continue;
      o.position.set(x0 + Math.random() * .25, 1.15 + r * .7, 1.2 + r); o.position.applyMatrix4(g.matrixWorld); o.updateMatrix(); const x = Math.random();
      if (!by) { bodies.setMatrixAt(n, o.matrix); bodies.setColorAt(n++, x < .15 + fan * .55 ? red : x > .9 ? other : cols[Math.floor(Math.random() * 6)]); } o.position.y += .58; o.updateMatrix(); heads.setMatrixAt(m++, o.matrix);
    }
    bodies.count = n; heads.count = m; for (const q of [bodies, heads]) { q.instanceMatrix.needsUpdate = true; q.computeBoundingSphere(); } if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  });
}
// 천장: 트러스와 조명
for (const z of [-9, -3, 3, 9]) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(30, .25, .25), beam); bar.position.set(0, 10.4, z); scene.add(bar);
  for (const x of [-9, -5.4, -1.8, 1.8, 5.4, 9]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.5, .1, .6), new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false })); l.position.set(x, 10.2, z); scene.add(l); }
}

// ---------- 시상식 ---------- 우승컵과 꽃가루. 쓸 때만 보인다
const prize = new THREE.Group(); prize.visible = false; scene.add(prize);
const metal = new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: .28, metalness: .35, emissive: '#7a4a00', emissiveIntensity: .45 });
{
  const v = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 24), put = (geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; prize.add(m); return m; };
  put(v([[0, .12], [.03, .12], [.035, .2], [.09, .24], [.15, .34], [.17, .5], [.155, .5], [.12, .33], [0, .27]]), metal); put(new THREE.CylinderGeometry(.09, .11, .1, 20), std('#3a2412'), .05);
  for (const s of [-1, 1]) { const h = put(new THREE.TorusGeometry(.075, .014, 8, 18, Math.PI), metal, .4); h.position.x = s * .15; h.rotation.z = -s * Math.PI / 2; }
}
const PAPER = 170, paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(.085, .05), new THREE.MeshBasicMaterial({ side: 2 }), PAPER), flakes = Array.from({ length: PAPER }, () => [(Math.random() - .5) * 7, Math.random() * 5, -8.6 + Math.random() * 4.5, .7 + Math.random() * .8, Math.random() * 9]); paper.visible = false; paper.frustumCulled = false; scene.add(paper);
flakes.forEach((f, i) => paper.setColorAt(i, new THREE.Color(['#ffd23f', '#ff3d61', '#3f8ef5', '#ffffff', '#2fb467', '#ff8fd0'][i % 6])));
function setPrize(lv) { prize.visible = paper.visible = lv >= 0; if (lv >= 0) { metal.color.set(['#d98a4a', '#dbe4ec', '#ffd23f', '#ffe27a'][lv]); metal.emissive.set(['#5a2a08', '#3a4652', '#7a4a00', '#8a5a00'][lv]); prize.scale.setScalar(1 + lv * .16); } }
function snow(t) { flakes.forEach(([x, y, z, v, a], i) => { o.position.set(x + Math.sin(t * 1.4 + a) * .25, 4.8 - ((t * v + y) % 4.8), z); o.rotation.set(t * 3 + a, t * 2 * v + a, a); o.updateMatrix(); paper.setMatrixAt(i, o.matrix); }); o.rotation.set(0, 0, 0); paper.instanceMatrix.needsUpdate = true; }

// ---------- 공과 효과 ----------
function ballTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#2163b8';
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.bezierCurveTo(i * 64 + 50, 40, i * 64 - 20, 90, i * 64 + 30, 128); g.lineTo(i * 64 + 62, 128); g.bezierCurveTo(i * 64 + 12, 90, i * 64 + 82, 40, i * 64 + 32, 0); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const ball = add(new THREE.SphereGeometry(.12, 24, 16), new THREE.MeshStandardMaterial({ map: ballTex(), roughness: .5 }), 0, 2, 0, 1);
const glow = (color, geo) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: 2 }));
const trail = Array.from({ length: 14 }, () => { const m = glow('#ffb347', new THREE.SphereGeometry(.11, 10, 8)); scene.add(m); return m; });
const ring = glow('#ffffff', new THREE.RingGeometry(.82, 1, 40)), ring2 = glow('#ffffff', new THREE.RingGeometry(.86, 1, 40)); ring2.rotation.x = -Math.PI / 2; scene.add(ring, ring2);
const bits = Array.from({ length: 26 }, () => { const m = glow('#ffe9a8', new THREE.PlaneGeometry(.06, .06)); m.userData.v = V(Math.random() - .5, Math.random() * .8, Math.random() - .3).multiplyScalar(5); scene.add(m); return m; });
export { prize, setPrize, snow, judge, setCrowd, setHall, setBoards, THREE, $, V, calm, lerp, clamp, ease, R, scene, cam, sun, ball, trail, ring, ring2, bits };
