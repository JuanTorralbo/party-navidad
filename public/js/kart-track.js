// Circuitos de «Karts de Navidad». Lo usan el servidor (física) y la tele (dibujo): así coinciden al milímetro.
// Metros. x y z son el suelo, y la altura. Rumbo h: se avanza hacia (sin h, cos h) y la derecha es (−cos h, sin h).
(function (root) {
  // points: [x, z, altura, medio ancho]. boxes: filas de regalos y pads: aceleradores [vuelta 0..1, lado −1..1].
  const TRACKS = {
    aldea: {
      name: '🏘️ Aldea de Papá Noel', grip: 6.5,
      points: [[0, 0, 0, 7.5], [70, 0, 0, 7.5], [122, 12, 1, 7], [142, 52, 3, 7], [120, 92, 4, 6.5], [78, 94, 4, 6.5], [58, 122, 3, 6.5], [80, 158, 2, 7], [62, 196, 1, 7], [10, 198, 1, 7], [-26, 166, 3, 6.5], [-22, 122, 5, 6.5], [-54, 92, 6, 6.5], [-100, 104, 5, 7], [-134, 74, 3, 7], [-122, 26, 1, 7], [-66, 2, 0, 7.5]],
      boxes: [0.1, 0.36, 0.6, 0.85], pads: [[0.03, -0.45], [0.47, 0.4], [0.78, 0]],
    },
    lago: {
      name: '🧊 Lago helado', grip: 3.4, lake: [20, 70, 74],
      points: [[0, 0, 0, 8], [84, -6, 0, 8], [146, 20, 0, 8], [166, 78, 1, 7.5], [132, 128, 1, 7.5], [78, 142, 0, 7.5], [36, 172, 0, 7.5], [-20, 190, 0, 7.5], [-78, 172, 1, 7.5], [-108, 126, 2, 7], [-88, 82, 2, 7], [-120, 44, 1, 7], [-104, 6, 0, 7.5], [-52, -4, 0, 8]],
      boxes: [0.08, 0.33, 0.58, 0.84], pads: [[0.2, 0.4], [0.45, -0.4], [0.93, 0]],
    },
    aurora: {
      name: '🌌 Monte Aurora', grip: 6,
      points: [[0, 0, 0, 7], [66, 0, 1, 7], [112, 20, 4, 6.5], [108, 62, 8, 6.5], [62, 72, 11, 6.2], [42, 104, 13, 6.2], [72, 134, 15, 6.5], [122, 142, 16, 6.5], [138, 184, 16, 6.5], [98, 216, 14, 6.5], [36, 204, 11, 6.5], [0, 162, 8, 6.5], [-34, 124, 6, 6.2], [-86, 130, 7, 6.2], [-118, 96, 7, 6.2], [-98, 58, 4, 6.2], [-108, 18, 1, 6.5], [-60, -4, 0, 7]],
      boxes: [0.09, 0.35, 0.59, 0.82], pads: [[0.04, 0.4], [0.52, 0], [0.7, -0.4]],
    },
  };
  const STEP = 2, WALL = 4.5; // m entre muestras; nieve blanda a cada lado antes del muro
  const wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };

  function buildTrack(id) {
    const def = TRACKS[id], P = def.points, n = P.length, fine = [];
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < n; i++) for (let j = 0; j < 40; j++) { const q = [-1, 0, 1, 2].map(o => P[(i + o + n) % n]); fine.push([0, 1, 2, 3].map(k => cr(q[0][k], q[1][k], q[2][k], q[3][k], j / 40))); }
    const at = [0]; for (let i = 0; i < fine.length; i++) { const a = fine[i], b = fine[(i + 1) % fine.length]; at.push(at[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = at[fine.length], N = Math.round(L / STEP), S = [];
    for (let i = 0, j = 0; i < N; i++) {
      const d = i / N * L; while (at[j + 1] < d) j++;
      const f = (d - at[j]) / (at[j + 1] - at[j]), a = fine[j], b = fine[(j + 1) % fine.length], m = k => a[k] + (b[k] - a[k]) * f;
      S.push({ x: m(0), z: m(1), y: m(2), w: m(3) });
    }
    const step = L / N;
    S.forEach((s, i) => { const a = S[(i - 1 + N) % N], b = S[(i + 1) % N], l = Math.hypot(b.x - a.x, b.z - a.z); s.tx = (b.x - a.x) / l; s.tz = (b.z - a.z) / l; s.h = Math.atan2(s.tx, s.tz); s.g = (b.y - a.y) / l; });
    // Curvatura (1/radio), positiva a la derecha, suavizada.
    const raw = S.map((s, i) => wrap(S[(i - 1 + N) % N].h - S[(i + 1) % N].h) / (2 * step));
    S.forEach((s, i) => { s.k = [-2, -1, 0, 1, 2].reduce((t, o) => t + raw[(i + o + N) % N], 0) / 5; });
    const T = {
      id, name: def.name, def, S, N, L, step, wall: WALL, grip: def.grip,
      // Tramo más cercano a (x, z) buscando cerca de `hint` (o en todo el circuito si no se da).
      find(x, z, hint) {
        let best = -1, bd = 1e9; const from = hint === undefined ? 0 : hint - 8, to = hint === undefined ? N - 1 : hint + 8;
        for (let i = from; i <= to; i++) { const j = (i + N) % N, d = (S[j].x - x) ** 2 + (S[j].z - z) ** 2; if (d < bd) { bd = d; best = j; } }
        return best;
      },
      // Posición sobre el circuito: s = metros desde la salida, lat = metros a la derecha del centro.
      where(x, z, hint) {
        const i = T.find(x, z, hint), c = S[i], dx = x - c.x, dz = z - c.z, along = dx * c.tx + dz * c.tz;
        return { i, s: i * step + along, lat: -dx * c.tz + dz * c.tx, c };
      },
      point(s, lat = 0) {
        const q = ((s % L) + L) % L / step, i = Math.floor(q) % N, f = q - Math.floor(q), a = S[i], b = S[(i + 1) % N], m = k => a[k] + (b[k] - a[k]) * f, tx = m('tx'), tz = m('tz');
        return { x: m('x') - tz * lat, z: m('z') + tx * lat, y: m('y'), w: m('w'), h: Math.atan2(tx, tz), k: m('k'), g: m('g'), i };
      },
    };
    T.boxes = def.boxes.flatMap(f => [-0.72, -0.36, 0, 0.36, 0.72].map(l => { const p = T.point(f * L); return T.point(f * L, l * p.w); })).map(({ x, y, z }) => ({ x, y, z }));
    T.pads = def.pads.map(([f, l]) => { const p = T.point(f * L); return { ...T.point(f * L, l * p.w), s: f * L, lat: l * p.w }; });
    return T;
  }
  const api = { TRACKS, buildTrack, wrap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KartTrack = api;
})(typeof window === 'undefined' ? globalThis : window);
