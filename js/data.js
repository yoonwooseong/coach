(function (G) {
  // 능력치: sv 서브, rc 리시브, st 토스, sp 공격, bl 블로킹 / pot 잠재력(감독의 눈에만 보임), h 키(cm), look 생김새(looks.js)
  const p = (id, name, pos, no, from, st, pot, h, look, line) =>
    ({ id, name, pos, no, from, sv: st[0], rc: st[1], st: st[2], sp: st[3], bl: st[4], pot, h, look, line });
  G.DATA = {
    posCode: { S: 'S', OH: 'OH', OH2: 'OH', MB: 'MB', MB2: 'MB', OP: 'OP', L: 'L' },
    posName: { S: '세터', OH: '아웃사이드', OH2: '아웃사이드', MB: '미들', MB2: '미들', OP: '아포짓', L: '리베로' },
    title: '오늘부터 배구감독', // 바꿀 때는 index.html의 title도 함께
    home: { name: '원석 배구단', color: '#e5264b', dark: '#8f1230', players: [
      p('h1', '서하람', 'S', 3, '프로 방출', [52, 50, 64, 38, 44], 67, 173, { hair: 'lowpony', bangs: 'parted', color: 'black', eye: 'violet', skin: 'fair', face: 'slim', mood: 'cool', build: 'slim' }, '이번엔 내가 고른다'),
      p('h2', '문지오', 'OH', 10, '고교 무명', [54, 50, 40, 60, 48], 87, 178, { hair: 'short', bangs: 'swept', color: 'brown', eye: 'amber', skin: 'warm', face: 'round', mood: 'bright', build: 'normal' }, '저한테 주세요!'),
      p('h3', '한도경', 'OH2', 7, '실업팀', [58, 60, 45, 55, 46], 62, 176, { hair: 'bob', bangs: 'full', color: 'navy', eye: 'gray', skin: 'fair', face: 'calm', mood: 'plain', build: 'solid' }, '받는 건 맡겨'),
      p('h4', '배루리', 'MB', 15, '높이뛰기 출신', [40, 32, 34, 58, 62], 77, 187, { hair: 'bun', bangs: 'full', color: 'honey', eye: 'green', skin: 'tan', face: 'baby', mood: 'bright', build: 'normal' }, '높이는 안 져요'),
      p('h5', '차은솔', 'OP', 11, '실업팀', [62, 42, 38, 62, 54], 72, 183, { hair: 'pony', bangs: 'long', color: 'violet', eye: 'red', skin: 'fair', face: 'sharp', mood: 'bold', build: 'strong' }, '뚫는다'),
      p('h6', '오단비', 'L', 1, '동네 배구교실', [40, 66, 46, 20, 20], 82, 162, { hair: 'twinbraid', bangs: 'mirror', color: 'dark', eye: 'brown', skin: 'warm', face: 'baby', mood: 'shy', build: 'slim' }, '안 떨어졌어요!')] },
    away: { name: '청림여고', color: '#2f7de1', dark: '#174a94', players: [
      p('a1', '윤세라', 'S', 2, '', [52, 48, 62, 38, 46], 70, 175, { hair: 'hime', bangs: 'mirror', color: 'black', eye: 'blue', skin: 'fair', face: 'sharp', mood: 'cool', build: 'slim' }, '읽혔어'),
      p('a2', '강이든', 'OH', 9, '', [56, 52, 40, 62, 50], 75, 180, { hair: 'sidepony', bangs: 'swept', color: 'red', eye: 'amber', skin: 'warm', face: 'wide', mood: 'bold', build: 'solid' }, '막아 봐'),
      p('a3', '노하진', 'OH2', 6, '', [54, 56, 42, 56, 46], 70, 177, { hair: 'pixie', bangs: 'swept', color: 'ash', eye: 'teal', skin: 'fair', face: 'slim', mood: 'plain', build: 'normal' }, '하나 더'),
      p('a4', '임도은', 'MB', 14, '', [44, 34, 34, 60, 64], 72, 189, { hair: 'braid', bangs: 'parted', color: 'dark', eye: 'brown', skin: 'tan', face: 'calm', mood: 'soft', build: 'strong' }, '빠르게'),
      p('a5', '구아린', 'OP', 12, '', [60, 40, 36, 63, 56], 76, 184, { hair: 'twin', bangs: 'long', color: 'pink', eye: 'violet', skin: 'fair', face: 'round', mood: 'bold', build: 'normal' }, '끝낸다'),
      p('a6', '심유나', 'L', 5, '', [40, 62, 44, 20, 20], 70, 165, { hair: 'twinbun', bangs: 'full', color: 'navy', eye: 'brown', skin: 'brown', face: 'base', mood: 'bright', build: 'normal' }, '살렸다')] },
    lane: { left: '왼쪽', mid: '가운데', right: '오른쪽', back: '후위' },
    cover: { cross: '대각선', line: '직선', front: '네트 앞' }
  };
})(globalThis);
