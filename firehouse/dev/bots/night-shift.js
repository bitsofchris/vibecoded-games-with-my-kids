require('./player.js');
(async () => {
  const E = await require('./load.js')();
  for (const [n, s, k] of [
    ['chapter 3 station', 'crew:2:2 brush engine:2', { saw: 1 }],
    ['full station', 'crew:3:3 brush:3 engine:3 tender heli:3 plane:2', { saw: 2, tower: 2, foam: 1 }],
  ])
    for (let seed = 1; seed < 4; seed++) {
      const st = B_(s);
      st.kit = k;
      let o = [];
      for (let i = 0; i < 16; i++) {
        const C = shiftCall(i, seed * 37),
          r = playRound(E, C, st, 'boss');
        o.push(C.kind + ' ' + r.saved + '/' + r.counted.length + ' ' + (r.outAt | 0) + 's $' + r.pay);
        if (!r.won) break;
      }
      console.log(n, 'calls cleared', o.length - 1 + (o.length == 16), o.slice(-3).join(' ; '));
    }
})();
