// 영입 설득: 한마디를 듣고 한마디로 답한다. 맞으면 반드시 합류, 틀려도 절반은 합류. 화면 코드 없음
(function (G) {
  // hint: 선수가 하는 말(바라는 것이 바로 보이게 쓴다), say: 그 마음에 맞는 감독의 말
  const WANT = {
    play: { hint: ['벤치에만 앉아 있었어요. 저도 경기에 나가고 싶어요.', '유니폼이 늘 깨끗했어요. 한 번도 못 뛰었거든요.'], say: ['너를 코트에 세우려고 왔다.', '우리 팀에서는 바로 뛰게 해 주겠다.'] },
    grow: { hint: ['혼자 연습하는데 늘지를 않아요. 더 잘하고 싶은데.', '제 자세, 어디가 틀렸는지 아무도 안 알려 줘요.'], say: ['내가 옆에서 하나씩 가르쳐 주겠다.', '고칠 곳이 보인다. 나와 연습하면 늘 거다.'] },
    team: { hint: ['늘 혼자 연습해요. 같이할 사람이 있으면 좋겠어요.', '잘하는 팀보다 사이좋은 팀이 부러웠어요.'], say: ['우리는 이겨도 져도 같이 밥을 먹는다.', '네가 넘어지면 다섯 명이 달려올 거다.'] },
    proof: { hint: ['다들 저는 안 된대요. 틀렸다는 걸 보여 주고 싶어요.', '저를 내보낸 팀, 꼭 한번 이겨 보고 싶어요.'], say: ['그 사람들이 틀렸다는 걸 같이 보여 주자.', '너를 놓친 걸 후회하게 만들자.'] },
    calm: { hint: ['또 다칠까 봐 무서워요. 아프다고 말도 못 했거든요.', '무릎이 가끔 아파요. 그래도 괜찮을까요?'], say: ['아프면 쉬어도 된다. 무리시키지 않겠다.', '몸부터 챙기자. 배구는 그다음이다.'] },
  };
  const YES = ['그 말, 믿어 볼게요!', '등번호, 제가 골라도 돼요?', '언제부터 나가면 돼요?'], NO = '마음은 고마운데, 지금은 아닌 것 같아요.', LUCK = .5;
  const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
  // 같은 선수는 늘 같은 대화가 나온다(나갔다 와도 바뀌지 않음)
  function open(seed, p) {
    const R = G.ENGINE.rng(seed + hash(p.id)), any = a => a[Math.floor(R() * a.length)], all = Object.keys(WANT), right = p.want || any(all), rest = all.filter(k => k !== right); rest.splice(Math.floor(R() * 4), 1); rest.splice(Math.floor(R() * 3), 1);
    rest.splice(Math.floor(R() * 3), 0, right); return { line: p.ask || any(WANT[right].hint), right, options: rest.map(id => ({ id, text: any(WANT[id].say) })), lucky: R() < LUCK && !p.hard, /* hard: 해외 선수는 마음에 맞는 말이라야만 온다 */ yes: any(YES) };
  }
  const answer = (t, id) => { const ok = t.right === id, yes = ok || t.lucky; return { ok, yes, line: yes ? t.yes : NO }; };
  G.TALK = { WANT, open, answer };
})(globalThis);
