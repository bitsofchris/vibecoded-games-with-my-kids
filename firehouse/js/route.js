// ways across the map: a search over 1.33 m squares that goes round houses, trees and flames
const GX = 45,
  GZ = 72,
  GS = 4 / 3,
  N8 = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.42],
    [1, -1, 1.42],
    [-1, 1, 1.42],
    [-1, -1, 1.42],
  ];
function route(R, x0, z0, x1, z1, car) {
  const E = R.E,
    L = R.L,
    n = GX * GZ,
    cost = new Float32Array(n);
  for (let k = 0; k < GZ; k++)
    for (let i = 0; i < GX; i++) {
      const x = (i + 0.5) * GS,
        z = (k + 0.5) * GS,
        road = !L.wild && Math.abs(L.rx(z) - x) < 2.1;
      let c = road ? (car ? 0.45 : 0.9) : 1.1;
      if (E.cellLit(x, z) || E.cellLit(x + 0.6, z + 0.6) || E.cellLit(x - 0.6, z - 0.6)) c += car ? 7 : 14;
      else c += Math.max(0, E.heatAt(x, z) - 6) * (car ? 0.05 : 0.35);
      cost[k * GX + i] = c;
    }
  const block = (x, z, r) => {
    for (let k = Math.max(0, ((z - r) / GS) | 0); k <= Math.min(GZ - 1, ((z + r) / GS) | 0); k++)
      for (let i = Math.max(0, ((x - r) / GS) | 0); i <= Math.min(GX - 1, ((x + r) / GS) | 0); i++)
        if (Math.hypot((i + 0.5) * GS - x, (k + 0.5) * GS - z) < r) cost[k * GX + i] = 1e6;
  };
  L.b.forEach((b, q) => {
    const m = car ? 1.7 : 0.7;
    if (R.state[q] == 3) return;
    for (let k = 0; k < GZ; k++)
      for (let i = 0; i < GX; i++)
        if (Math.abs((i + 0.5) * GS - b[1]) < b[3] / 2 + m && Math.abs((k + 0.5) * GS - b[2]) < b[4] / 2 + m) cost[k * GX + i] = 1e6;
  });
  if (car) for (const t of L.trees) if (!E.treeCut(t[4]) && E.treeFuel(t[4]) > 0.3) block(t[0], t[1], 1.35);
  for (const g of L.gasAt) block(g[0], g[1], 1.2);
  const at = (x, z) => Math.max(0, Math.min(GZ - 1, (z / GS) | 0)) * GX + Math.max(0, Math.min(GX - 1, (x / GS) | 0));
  let s = at(x0, z0),
    g = at(x1, z1);
  if (cost[g] >= 1e6) {
    let b = 1e9,
      q = g;
    for (let i = 0; i < n; i++)
      if (cost[i] < 1e6) {
        const d = Math.hypot((i % GX) - (g % GX), ((i / GX) | 0) - ((g / GX) | 0));
        if (d < b) (b = d), (q = i);
      }
    g = q;
  }
  const D = new Float32Array(n).fill(1e9),
    P = new Int32Array(n).fill(-1),
    heap = [[0, s]];
  D[s] = 0;
  const h = (i) => Math.hypot((i % GX) - (g % GX), ((i / GX) | 0) - ((g / GX) | 0)) * 0.45;
  while (heap.length) {
    const [, c] = heap[0],
      l = heap.pop();
    if (heap.length) {
      heap[0] = l;
      let i = 0;
      for (;;) {
        let a = i * 2 + 1;
        if (a >= heap.length) break;
        if (a + 1 < heap.length && heap[a + 1][0] < heap[a][0]) a++;
        if (heap[a][0] >= heap[i][0]) break;
        [heap[a], heap[i]] = [heap[i], heap[a]];
        i = a;
      }
    }
    if (c == g) break;
    if (P[c] == -2) continue;
    const cx = c % GX,
      cz = (c / GX) | 0;
    for (const [a, b, w] of N8) {
      const X = cx + a,
        Z = cz + b;
      if (X < 0 || Z < 0 || X >= GX || Z >= GZ) continue;
      const q = Z * GX + X;
      if (cost[q] >= 1e6) continue;
      if (a && b && (cost[cz * GX + X] >= 1e6 || cost[Z * GX + cx] >= 1e6)) continue;
      const d = D[c] + w * cost[q];
      if (d < D[q] - 1e-4) {
        D[q] = d;
        P[q] = c;
        let i = heap.length;
        heap.push([d + h(q), q]);
        while (i) {
          const u = (i - 1) >> 1;
          if (heap[u][0] <= heap[i][0]) break;
          [heap[u], heap[i]] = [heap[i], heap[u]];
          i = u;
        }
      }
    }
  }
  if (D[g] >= 1e9) return null;
  const way = [];
  for (let c = g; c >= 0 && c != s; c = P[c]) way.push([((c % GX) + 0.5) * GS, (((c / GX) | 0) + 0.5) * GS]);
  way.reverse();
  // straighten the staircase where nothing is in the way
  const ok = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      m = Math.ceil(l / 0.6);
    let base = 0;
    for (let i = 0; i <= m; i++) {
      const c = cost[at(a[0] + ((b[0] - a[0]) * i) / m, a[1] + ((b[1] - a[1]) * i) / m)];
      if (c >= 5) return false;
      if (car && c < 0.5) base++;
    }
    return !car || base == 0 || base == m + 1;
  };
  const out = [];
  let p = [x0, z0],
    i = 0;
  while (i < way.length) {
    let j = Math.min(way.length - 1, i + 14);
    while (j > i && !ok(p, way[j])) j--;
    p = way[j];
    out.push(p);
    i = j + 1;
  }
  if (Math.hypot(x1 - p[0], z1 - p[1]) < 1.6 && cost[at(x1, z1)] < 1e6) out.push([x1, z1]);
  return out;
}
self.route = route;
