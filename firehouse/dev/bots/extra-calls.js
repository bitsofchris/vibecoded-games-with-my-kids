// are the extra and the tough calls fair, and how long do they last? node extra-calls.js [chapter 1 to 5] [how many of each] [tough calls won before]
require('./player.js');
(async () => {
  const E = await require('./load.js')(),
    ch = +(process.argv[2] || 3),
    N = +(process.argv[3] || 8),
    HARD = +(process.argv[4] || 0), // tough calls won before
    // what a player owns by then: the three cards in turn, with the money of that part of the story
    S = { crews: ['crew'], train: 1, bays: [null], kit: {}, me: {} };
  let money = [0, 700, 3000, 6500, 10000, 14500][ch];
  for (let i = 0; i < 60; i++) {
    const q = nextStep(S, Object.keys(TRACKS)[i % 3], ch);
    if (q.cost && q.cost <= money) (money -= q.cost), takeStep(S, q);
  }
  for (const level of [1, 2]) {
    let won = 0,
      stars = 0,
      t = 0,
      pay = 0;
    const lost = [];
    for (let i = 0; i < N; i++) {
      const h = LEVELS[ch * 5 - 1 - (i % 4)].h,
        C = extraCall(level, h, i * 37 + 11 + ch, HARD),
        r = playRound(E, C, S, 'boss', i + 1);
      won += r.won;
      stars += r.stars;
      t += r.t;
      pay += r.pay;
      if (!r.won) lost.push(C.kind + ': ' + C.twists.join(' + '));
    }
    console.log(`chapter ${ch}`, level > 1 ? 'tough' : 'extra', `won ${won}/${N}`, `stars ${(stars / N).toFixed(1)}`, `${(t / N).toFixed(0)} s`, `$${(pay / N).toFixed(0)}`, lost.join(', '));
  }
})();
