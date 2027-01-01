// 대기실에 놓이는 종이: 어제 이기면 신문, 지면 선수가 붙인 쪽지. 화면 코드 없음
(function (G) {
  // 받침이 있으면 앞, 없으면 뒤
  const J = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c % 28 ? a : b); };
  const WIN = [
    c => [`${c.team}, ${c.foe} 꺾었다`, `관중 ${c.crowd}명이 마지막 점수까지 자리를 지켰다.`],
    c => [`체육관을 울린 이름, ${c.star}`, `${J(c.star, '은', '는')} 경기 뒤 “내일도 연습해요”라는 말만 남겼다.`],
    c => [`${c.foe} 감독 “우리가 읽혔다”`, `상대 감독은 한참 동안 작전판을 덮지 못했다.`],
    c => [`${c.title} ${c.coach}, 또 맞혔다`, `벤치에서 나온 손짓 하나가 경기를 바꿨다는 평가다.`],
    c => [`작은 체육관의 큰 저녁`, `이긴 선수들은 코트를 직접 닦고 가장 늦게 불을 껐다.`]
  ];
  const CLOSE = c => [`끝까지 몰랐다, ${c.diff}점 차 승리`, `마지막 공이 떨어진 뒤에야 관중은 숨을 내쉬었다.`];
  const BIG = c => [`${c.team} 완승`, `${J(c.foe, '은', '는')} 끝내 답을 찾지 못했다.`];
  const RUN = c => [`${c.streak}연승! 막을 팀이 없다`, `표를 구하려는 줄이 체육관 밖까지 이어졌다.`];
  const LOSE = ['오늘 진 건 제 탓도 있어요. 내일 더 할게요.', '감독님, 밥은 드셨어요? 저희는 괜찮아요.', '한 점만 더 있었으면 됐는데! 내일은 이겨요.', '아까 그 공, 머릿속으로 백 번 다시 받았어요.', '불은 제가 끄고 갈게요. 먼저 들어가세요.', '지는 것도 연습이래요. 이제 그만 연습해요, 우리.'];
  // R 난수, c { win, foe, diff, streak, star, crowd, team, coach, title 직함, from: 쪽지를 쓴 선수 이름 }
  function make(R, c) {
    if (!c.win) return { win: false, text: LOSE[Math.floor(R() * LOSE.length)], from: c.from };
    const f = c.streak >= 3 && R() < .7 ? RUN : c.diff <= 2 && R() < .6 ? CLOSE : c.diff >= 5 && R() < .6 ? BIG : WIN.filter((_, i) => c.star || i !== 1)[Math.floor(R() * (c.star ? 5 : 4))], [title, text] = f(c); return { win: true, title, text };
  }
  G.PAPER = { make, LOSE };
})(globalThis);
