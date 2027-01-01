// 생김새 목록과 뽑기. 화면 코드 없음. look = { hair, bangs, color, eye, skin, face, mood, build }, 키(cm)는 선수의 h
(function (G) {
  const HAIR = ['long', 'hime', 'semi', 'bob', 'short', 'pixie', 'pony', 'lowpony', 'sidepony', 'twin', 'lowtwin', 'bun', 'twinbun', 'braid', 'twinbraid', 'half'];
  const BANGS = ['full', 'mirror', 'swept', 'parted', 'long'];
  const COLOR = { black: '#2c2a35', navy: '#39456e', dark: '#4a3128', brown: '#7d4f33', ash: '#8f8378', honey: '#c98f45', blond: '#ecc978', red: '#a63d2c', wine: '#74304a', pink: '#dd8d9f', violet: '#6a5196', teal: '#3b7f83' };
  const EYE = { brown: '#9a5a2c', amber: '#dc9228', green: '#4d9a58', teal: '#2f9f9f', blue: '#4583d6', violet: '#8a62c4', red: '#c8474b', gray: '#7d8794' };
  const SKIN = { fair: ['#ffffff', '#ffffff'], warm: ['#fbe3cd', '#f5dccb'], tan: ['#e6bf9c', '#dcb295'], brown: ['#bd8c68', '#ad7d5f'] };
  // 얼굴형: 턱 너비, 턱 길이, 볼, 눈 가로·세로 크기, 눈꼬리, 눈 사이
  const FACE = {
    base: [0, 0, 0, 1, 1, 0, 0], round: [.1, -.14, .07, 1.04, 1.08, -.04, 0], slim: [-.12, .1, -.05, .96, .94, .07, 0],
    sharp: [-.05, .14, -.02, 1, .8, .15, .001], baby: [.05, -.2, .05, 1.12, 1.16, -.09, .0015], calm: [.04, .06, 0, 1.02, .78, -.1, .001], wide: [.14, .02, .04, .92, .9, .03, .002],
    clear2: [-.04, -.03, -.03, 1.15, .68, .09, 0, 1.4, 1.02] // 갸름한 턱, 옆으로 긴 눈. 여덟째는 눈썹 굵기, 아홉째는 눈동자 크기, 쌍꺼풀과 입술은 body3d.js makeup. 정해진 선수만 쓴다. 모양을 고치면 이름의 숫자를 올려야 저장된 사진을 새로 찍는다
  };
  // 평소 표정에 조금 섞는 모양
  const MOOD = { plain: {}, bold: { BRW_Angry: .45, MTH_Up: .3 }, soft: { BRW_Sorrow: .4, EYE_Sorrow: .2 }, bright: { BRW_Fun: .5, MTH_Fun: .45, EYE_Spread: .2 }, cool: { EYE_Angry: .35, MTH_Small: .4, BRW_Angry: .2 }, shy: { EYE_Sorrow: .35, MTH_Small: .55, BRW_Fun: .2 } };
  // 잠깐 짓는 표정. 무작위로는 나오지 않는다
  const FEEL = { joy: { BRW_Fun: .9, EYE_Fun: .75, MTH_Fun: 1 }, sad: { BRW_Sorrow: 1, EYE_Sorrow: .7, MTH_Down: .9 } };
  const BUILD = { slim: .95, normal: 1, solid: 1.055, strong: 1.1 };
  const HEIGHT = { L: [158, 170], S: [168, 180], OH: [172, 184], OH2: [172, 184], OP: [175, 188], MB: [180, 192] };
  // 눈에 잘 띄는 네 가지 중 둘 이상이 달라야 다른 사람으로 보인다
  const MAIN = ['hair', 'color', 'face', 'bangs'];
  const similar = (a, b) => MAIN.filter(k => a[k] !== b[k]).length < 2 || (a.hair === b.hair && a.color === b.color);
  // R: 0~1 난수 함수, taken: 이미 뽑힌 look 목록
  function make(R, taken = []) {
    const any = o => { const k = Array.isArray(o) ? o : Object.keys(o); return k[Math.floor(R() * k.length)]; }; let l;
    for (let i = 0; i < 400; i++) {
      // 자연스러운 머리색이 더 자주 나온다
      l = { hair: any(HAIR), bangs: any(BANGS), color: R() < .6 ? any(['black', 'dark', 'brown', 'navy', 'ash', 'honey']) : any(COLOR), eye: R() < .45 ? 'brown' : any(EYE), skin: any(['fair', 'fair', 'fair', 'warm', 'warm', 'tan', 'brown']), face: any(Object.keys(FACE).slice(0, 7)), mood: any(MOOD), build: any(['slim', 'normal', 'normal', 'solid', 'strong']) };
      // 같은 머리 모양이 몰리지 않게 한다
      if (!taken.some(t => similar(l, t)) && taken.filter(t => t.hair === l.hair).length <= 1 + taken.length / 10) return l;
    }
    return l;
  }
  const height = (R, pos) => { const [a, b] = HEIGHT[pos]; return Math.round(a + (b - a) * (R() + R()) / 2); };
  G.LOOKS = { HAIR, BANGS, COLOR, EYE, SKIN, FACE, MOOD, FEEL, BUILD, HEIGHT, make, height, similar };
})(globalThis);
