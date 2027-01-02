// 소리. 짧은 효과음은 Web Audio(미리 풀어 둬서 낼 때 화면이 멈추지 않는다), 계속 나는 배경음과 관중은 <audio>. 파일은 tools/make_sound.py가 만든다(노래 song1~7은 따로).
// 아이폰은 첫 손길 전에는 소리를 못 낸다. Web Audio가 안 켜지는 폰에서는 효과음도 <audio>로 낸다
(function (G) {
  const SFX = ['spike', 'power', 'bump', 'set', 'floor', 'block', 'whistle', 'start', 'tap', 'pick', 'ask', 'knock', 'reveal', 'up', 'skill', 'bloom', 'win', 'lose', 'cheer1', 'cheer2', 'cheer3', 'aww1', 'aww2'];
  const LONG = ['reveal', 'up', 'skill', 'bloom', 'win', 'lose', 'cheer1', 'cheer2', 'cheer3', 'aww1', 'aww2'], LOOP = ['match', 'crowd1', 'crowd2', 'crowd3'], MUSIC = ['match'];
  const on = { sfx: true, bgm: true }, loops = {}, raw = {}, buf = {}, spare = {}, live = new Set(), count = {}, want = new Set(); let level = 1, touched = false, old = false, ctx = null, first = 0;
  try { ctx = new (G.AudioContext || G.webkitAudioContext)(); } catch { old = true; }
  const get = async name => { const wav = !LONG.includes(name) && !LOOP.includes(name) && !name.startsWith('song'), r = await fetch(`snd/${name}.${wav ? 'wav' : 'm4a'}`); if (!r.ok) throw Error(name + ' ' + r.status); return new Blob([await r.arrayBuffer()], { type: wav ? 'audio/wav' : 'audio/mp4' }); };
  const fail = e => console.warn('소리를 못 받음', e.message);
  const ready = () => Promise.all(SFX.map(async n => { const b = raw[n] = await get(n); if (ctx) buf[n] = await new Promise(async (ok, no) => ctx.decodeAudioData(await b.arrayBuffer(), ok, no)); }).map(p => p.catch(fail)));
  // 배경음은 통째로 받아서 쓴다(아이폰이 요구하는 나눠 받기를 지원하지 않는 서버에서도 된다)
  async function load(n) { if (loops[n] !== undefined) return; loops[n] = null; try { const a = new Audio(); a.preload = 'auto'; a.loop = true; a.src = URL.createObjectURL(await get(n)); loops[n] = a; sync(); } catch (e) { delete loops[n]; fail(e); } }
  function unlock() {
    touched = true; if (ctx && ctx.state !== 'running' && !old) { ctx.resume().catch(() => {}); first ||= setTimeout(() => { first = 0; if (ctx.state !== 'running' && !document.hidden) old = true; }, 1500); } // 전화가 온 뒤처럼 멈춰 있으면 다시 깨운다
    sync();
  }
  for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, unlock, { capture: true, passive: true });
  function play(n) {
    if (!on.sfx || document.hidden) return; count[n] = (count[n] || 0) + 1; if (!touched) return;
    if (old) { if (!raw[n]) return; const a = spare[n] ||= new Audio(URL.createObjectURL(raw[n])); if (a.paused || a.ended) a.play()?.catch(() => {}); return; }
    if (!buf[n]) return; const s = ctx.createBufferSource(); s.buffer = buf[n]; s.connect(ctx.destination); s.onended = () => live.delete(s); live.add(s); s.start();
  }
  // 노래: 경기가 아닐 때 여섯 곡이 차례로 나온다. 한 곡씩만 받고, 경기에 다녀오면 멈춘 데부터 잇고, 다음에 접속하면 다음 곡부터 나온다
  const TITLES = ['불 끄지 마', '여섯 점이면 돼', '이름을 불러 줘', '불 끄지 마 2', '여섯 점이면 돼 2', '이름을 불러 줘 2', '어제보다 위에'], SONGS = TITLES.length, NO = 'wonseok.song'; let song = null, no = 0, busy = false, next = null; try { no = (+localStorage.getItem(NO) || 0) % SONGS; } catch {}
  const grab = i => get('song' + (i + 1)), singing = () => want.has('song') && on.bgm && !document.hidden;
  async function sing() {
    if (!song) { song = new Audio(); song.onended = () => { no = (no + 1) % SONGS; change(); }; song.ontimeupdate = () => { if (!next && song.duration - song.currentTime < 25) { const i = (no + 1) % SONGS; next = { i, b: grab(i).catch(e => { fail(e); return null; }) }; } }; } // 끝나기 조금 전에 다음 곡을 받아 둔다
    if (!song.src) return singing() && change(); if (singing()) { if (song.paused && touched) song.play()?.catch(() => {}); } else if (!song.paused) song.pause();
  }
  async function change() {
    if (busy) return; busy = true; const i = no; G.SOUND.changed?.(); try { const b = (next?.i === i && await next.b) || await grab(i); next = null; if (i !== no) { busy = false; return change(); } /* 받는 동안 다른 곡을 골랐다 */ const was = song.src; song.src = URL.createObjectURL(b); if (was) URL.revokeObjectURL(was); try { localStorage.setItem(NO, (no + 1) % SONGS); } catch {} busy = false; sing(); } catch (e) { busy = false; next = null; fail(e); setTimeout(() => { if (singing()) change(); }, 20000); }
  }
  // 설정에서 고른 노래를 바로 튼다. 끝나면 그다음 곡으로 이어진다
  function choose(i) { no = i; if (!song) sing(); else change(); G.SOUND.changed?.(); }
  const hush = () => { for (const s of live) try { s.stop(); } catch {} for (const n in spare) spare[n].pause(); };
  // 계속 나는 소리는 지금 있어야 할 것만 남긴다
  function sync() { if (song || singing()) sing(); for (const n of LOOP) { const a = loops[n]; if (!a) continue; const yes = want.has(n) && !document.hidden && (MUSIC.includes(n) ? on.bgm : on.sfx); if (yes && a.paused && touched) a.play()?.catch(() => {}); else if (!yes && !a.paused) a.pause(); } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); sync(); }); // 다른 앱으로 가면 나던 효과음도 바로 끊는다 addEventListener('pagehide', () => { song?.pause(); for (const n of LOOP) loops[n]?.pause(); });
  // 장면: 'desk' 경기가 아닐 때(노래), 'match' 경기(관중이 찬 정도 0~1), 없으면 조용히
  function scene(name, fill = 0) {
    if (name === 'match') level = fill < .28 ? 1 : fill < .62 ? 2 : 3; const now = name === 'match' ? ['match', 'crowd' + level] : name ? ['song'] : []; if (now.join() === [...want].join()) return;
    want.clear(); for (const n of now) { want.add(n); if (n !== 'song') load(n); } sync();
  }
  const set = o => { Object.assign(on, o); if (!on.sfx) hush(); sync(); };
  G.SOUND = { TITLES, choose, changed: null, play, scene, set, on, count, want, loops, buf, cheer: () => play('cheer' + level), aww: () => play('aww' + Math.min(2, level)), ready, song: () => ({ no: no + 1, at: song?.currentTime || 0, len: song?.duration || 0, on: !!song && !song.paused, el: song }), state: () => `${old ? 'audio' : ctx.state}` };
})(globalThis);
