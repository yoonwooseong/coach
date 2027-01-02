// 고유 스킬: S 이상이거나 개화한 선수가 한 경기에 한 번 쓴다. 효과는 열 종류이고 이름은 선수마다 다르다(한 팀 안에서는 겹치지 않는다). 화면 코드 없음
(function (G) {
  // kind는 짧은 분류 이름, sub는 경기 중 단추 설명, text는 선수 설명
  const TYPE = {
    smash: { kind: '강타', sub: '막기 힘든 한 방', text: '공격할 때, 블록과 수비를 뚫는 한 방' },
    wipe: { kind: '손끝 치기', sub: '블록 손끝을 맞혀 밖으로', text: '블록이 떴을 때, 손끝을 맞혀 공을 밖으로 보낸다' },
    feather: { kind: '연타', sub: '빈자리에 살짝 떨군다', text: '공격할 때, 강하게 치는 척 빈자리에 떨군다' },
    quick: { kind: '속공', sub: '블록보다 먼저 때린다', text: '토스할 때, 리시브가 흔들려도 블록보다 먼저 때린다' },
    pipe: { kind: '후위 공격', sub: '뒤에서 날아올라 때린다', text: '토스할 때, 뒷줄에서 날아올라 블록 없이 때린다' },
    magic: { kind: '토스', sub: '블록을 모두 속인다', text: '토스할 때, 가장 좋은 공격수 앞을 비운다' },
    sneak: { kind: '기습', sub: '아무도 모르게 넘긴다', text: '토스할 때, 올리는 척 빈 곳으로 바로 넘긴다' },
    wall: { kind: '블로킹', sub: '어디로 와도 막아선다', text: '블로킹할 때, 어느 쪽이든 따라가 막고, 못 막아도 힘을 뺀다' },
    guard: { kind: '수비', sub: '무엇이든 받아낸다', text: '수비할 때, 공을 반드시 살리고 바로 강하게 되받아친다' },
    ace: { kind: '서브', sub: '받기 힘든 서브', text: '첫 서브부터, 범실이 거의 없는 강한 서브' }
  };
  // 자리마다 가질 수 있는 종류
  const BY = { S: ['magic', 'sneak', 'ace'], OH: ['smash', 'wipe', 'feather', 'ace'], OP: ['smash', 'feather', 'wipe', 'ace'], OH2: ['guard', 'pipe', 'ace'], MB: ['quick', 'wall'], L: ['guard'] };
  // 정해진 40명: [종류, 이름]
  const OWN = { h1: ['sneak', '두 번째 손끝'], h2: ['smash', '높이 든 손'], h3: ['guard', '퇴근 없는 수비'], h4: ['wall', '바 너머의 손'], h5: ['smash', '정면 돌파'], h6: ['guard', '마지막 한 뼘'],
    s1: ['magic', '새벽의 토스'], s2: ['quick', '문틀 너머'], s3: ['guard', '떨어지기 전에'], s4: ['smash', '소나기'], s5: ['smash', '용접 불꽃'], s6: ['guard', '막차 수비'], s7: ['magic', '지름길 토스'], s8: ['wall', '철벽 배식'], s9: ['smash', '별똥별'], s10: ['guard', '다 적어 둔 공'], s11: ['ace', '10초 서브'], s12: ['quick', '소등'], s13: ['wall', '상자 속의 벽'], s14: ['magic', '외치면 온다'], s15: ['guard', '퇴근 도장'], s16: ['ace', '눈보라'], s17: ['sneak', '한 박자 쉼'], s18: ['pipe', '처음 쥔 공'], s19: ['wipe', '벽 너머의 소리'], s20: ['wall', '끓는 벽'], s21: ['feather', '바닷바람'], s22: ['smash', '한 그릇 더'], s23: ['guard', '마주친 손'], s24: ['magic', '첫 불'], s25: ['magic', '세 수 앞'], s26: ['sneak', '깜짝 선곡'], s27: ['feather', '초원의 바람'], s28: ['guard', '멈춘 초침'], s29: ['smash', '직역 한 방'], s30: ['smash', '얼음 깨기'], s31: ['magic', '여섯 번째 공'], s32: ['wall', '등대 불빛'], s33: ['ace', '뱃고동 서브'], s34: ['guard', '젖은 바닥'] };
  const NAME = {
    smash: ['대포알', '번개 스파이크', '전력 강타', '외길 강타', '마지막 도약', '한 방 승부', '땅울림', '천장 스파이크'],
    wipe: ['손끝 사냥', '튕겨내기', '벽 타기', '스치는 칼날', '한 뼘 밖', '바깥으로 난 길'],
    feather: ['깃털 연타', '빈자리 낙하', '솜사탕', '낙엽 떨구기', '살금살금', '멈춘 공'],
    quick: ['초속공', '0.1초 속공', '번쩍 속공', '제자리 로켓', '먼저 뜬 사람', '그림자 속공', '눈 깜짝 속공'],
    pipe: ['후위 폭격', '3미터 비행', '중앙 돌파', '숨은 공격수', '뒤에서 온 바람', '긴 도움닫기'],
    magic: ['빈손 마술', '눈속임 토스', '등 뒤의 길', '보이지 않는 실', '거꾸로 토스', '세 갈래 길'],
    sneak: ['몰래 넘기기', '시치미 떼기', '왼손의 비밀', '기습 한 점', '두 번째 공', '모른 척'],
    wall: ['열 손가락 벽', '하늘 뚜껑', '그림자 벽', '네트 위 성문', '닫힌 문', '철커덕', '산 그림자'],
    guard: ['바닥 위 1cm', '끈질긴 손', '닿으면 산다', '미끄럼 구조', '공의 그림자', '빗자루 수비', '안 떨어진 공', '마지막 손등'],
    ace: ['한 줄기 서브', '무회전 서브', '코너 저격', '돌풍 서브', '휘는 별', '흔들리는 공', '직구 서브']
  };
  const hash = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  // p.sk에 정해 둔 것이 있으면 그것, 없으면 id로 정한다(늘 같은 답)
  const own = p => { if (OWN[p.id]) return OWN[p.id]; if (p.sk && TYPE[p.sk[0]]) return p.sk; const h = hash(p.id), b = BY[p.main || p.pos], t = b[h % b.length]; return [t, NAME[t][(h >>> 4) % NAME[t].length]]; };
  // 선수단 안에서 이름이 겹치지 않고 종류도 고르게, 아직 정하지 않은 선수에게 하나씩 정해 준다
  function deal(list) {
    const free = p => !OWN[p.id] && !(p.sk && TYPE[p.sk[0]]), used = list.filter(p => !free(p)).map(own);
    for (const p of list.filter(free)) { const h = hash(p.id), b = BY[p.main || p.pos], cnt = t => used.filter(u => u[0] === t).length, types = b.slice().sort((x, y) => cnt(x) - cnt(y) || (b.indexOf(x) + h) % b.length - (b.indexOf(y) + h) % b.length);
      for (const t of types) { const left = NAME[t].filter(n => !used.some(u => u[1] === n)); if (left.length) { p.sk = [t, left[(h >>> 4) % left.length]]; break; } } used.push(own(p)); }
  }
  const of = p => { const [type, name] = own(p); return { type, name, ...TYPE[type], open: !!p.bloom || p.pot >= 85 }; };
  // 제로 라이트 백어택: 잠재력 A 이상이고 공격 ZERO 이상인 아포짓만. 경기에서는 리시브가 완벽할 때 두 번까지(engine.js). talent는 자라면 쓸 수 있는 선수
  const ZERO = 70, zero = p => { const talent = p.pot >= 75 && (p.main || p.pos) === 'OP'; return { talent, open: talent && p.sp >= ZERO, need: ZERO }; };
  const give = p => { const k = of(p), z = p.pos === 'OP' && zero(p).open; return k.open || z ? { ...p, ...(k.open && { skill: k }), ...(z && { zero: true }) } : p; };
  G.SKILLS = { TYPE, BY, OWN, NAME, of, zero, give, deal };
})(globalThis);
