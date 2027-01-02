// 경기 중 선택 칸의 그림. 토스·교체는 선수 카드, 서브·블로킹은 코트 모양 자리, 공격은 공이 가는 길. 규칙은 engine.js, 누르는 처리는 ui.js에 있다
(function (G) {
  const KIND = { zone: ['srv', '서브'], serve: ['srv', '서브'], toss: ['atk', '토스'], shot: ['atk', '공격'], block: ['def', '수비'], sub: ['sub', '벤치'] };
  const X = { left: 9, mid: 20, right: 31, back: 20 };
  // 위가 상대 코트, 아래가 우리 코트. 화면의 왼쪽·오른쪽과 같다
  const court = inner => `<svg viewBox="0 0 40 44" aria-hidden="true"><rect x="3" y="3" width="34" height="38" rx="1.5" fill="#f0a35a" stroke="#fff" stroke-width="2"/>${inner}<path d="M1 27h38" stroke="#10292e" stroke-width="2.6"/></svg>`;
  const ball = (x, y) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#ffd23f" stroke="#10292e" stroke-width="1.4"/>`, hot = '#d3123c';
  const arrow = (d, x, y, a, dash = '') => `<path d="${d}" fill="none" stroke="${hot}" stroke-width="3" stroke-linecap="round" ${dash && `stroke-dasharray="${dash}"`}/><path d="M-4.5 4.5 0-3.5 4.5 4.5z" fill="${hot}" transform="translate(${x} ${y}) rotate(${a})"/>`;
  const way = (x, y, tx, ty, dash) => arrow(`M${x} ${y}L${tx} ${ty}`, tx, ty, Math.atan2(tx - x, y - ty) * 180 / Math.PI, dash);
  function shot(id, lane, n, deep) {
    const x = X[lane], y = lane === 'back' || deep ? 37 : 32, s = lane === 'left' ? 1 : -1, hands = Array.from({ length: n }, (_, i) => `<rect x="${x - 2.5 + (i - (n - 1) / 2) * 6}" y="21" width="5" height="5" rx="1.5" fill="#2f7de1" stroke="#fff"/>`).join('');
    const to = { cross: [x + s * (lane === 'left' || lane === 'right' ? 20 : 10), 9], line: [x + (lane === 'back' ? 3 : 0), 8], tip: [x + s * 3, 20] }[id];
    return court(hands + (to ? way(x, y, ...to, id === 'tip' ? '1 5' : '') : id === 'tool' ? `${arrow(`M${x} ${y}V24L${x < 20 ? 3 : 37} 13`, x < 20 ? 3 : 37, 13, x < 20 ? -45 : 45)}` : '') + ball(x, y));
  }
  const ICON = {
    safe: court(`${arrow('M30 40C32 16 20 6 12 13', 12, 13, 215, '4 4')}${ball(30, 39)}`), power: court(`${way(30, 39, 11, 9)}${ball(30, 39)}`),
    get dig() { return court([8, 20, 32].map(x => `<circle cx="${x}" cy="35" r="3.4" fill="${G.DATA.home.color}" stroke="#fff" stroke-width="1.3"/>`).join('')); }
  };
  // 네트 위로 올린 두 손
  const hands = `<svg viewBox="0 0 54 36" aria-hidden="true"><path d="M0 22h54M0 29h54M9 20v16M18 20v16M27 20v16M36 20v16M45 20v16" stroke="#0c2a5a55" fill="none"/><path d="M15 36V17M39 36V17" stroke="#2f7de1" stroke-width="7"/><path d="M15 17V9M11 15 9.5 8M19 15l1.500-7M39 17V9M35 15l-1.500-7M43 15l1.500-7" stroke="#e8a98a" stroke-width="4.500" stroke-linecap="round"/><path d="M0 20h54" stroke="#10292e" stroke-width="3"/></svg>`;
  const grade = p => { const g = PLAYERS.grade(p.pot), n = PLAYERS.GRADE.indexOf(g); return `<em class="g g-${g[0]}${n > 9 ? ' gold' : ''}${n > 11 ? ' ss' : ''}">${g}</em>`; };
  const face = p => { const u = G.SCENE.cached(p); return `<i class="f">${u ? `<img src="${u}" alt="">` : ''}${grade(p)}<abbr class="ps">${G.DATA.posCode[p.pos]}</abbr></i>`; };
  function body(c, o) {
    const sub = o.off ? o.offWhy : o.sub, text = (n = o.name, s = sub) => `<b>${n}</b><span>${s}</span>`;
    if (o.small) return text();
    if (c.kind === 'toss') return `${face(o.who)}<u>${o.tag}</u><b>${o.name}</b><span>${o.off ? '속공 불가' : `공격 <strong>${o.num}</strong>`}</span>`;
    if (c.kind === 'sub') return `${face(o.who)}${text()}`;
    if (c.kind === 'zone') { const weak = Math.min(...c.options.map(q => q.num)) === o.num; return `${weak ? '<em class="wk">약점</em>' : ''}<u>${o.name}</u><strong>${o.num}</strong><span>${o.who.name} 리시브</span>`; }
    if (c.kind === 'block' && o.id !== 'dig') return `${hands}${text()}`;
    if (c.kind === 'shot') return `${shot(o.id, c.lane, c.n, c.zero)}<div>${text()}</div>`;
    return ICON[o.id] ? `${ICON[o.id]}<div>${text()}</div>` : text();
  }
  G.CHOICE = { KIND, body };
})(globalThis);
