// Modelos 3D de los karts: circuito, decorado navideño, coches, personajes y objetos. Todo se construye con código.
const KART_LOOK = {
  aldea: { skyH: [0.93, 0.62, 0.55], skyZ: [0.1, 0.13, 0.36], glow: [1, 0.55, 0.25], sun: [-0.62, 0.36, -0.7], sunC: [0.95, 0.68, 0.48], amb: [0.42, 0.42, 0.72], gnd: [0.32, 0.24, 0.34], hillA: [0.42, 0.34, 0.6], hillB: [0.2, 0.18, 0.4], fog: 0.0052, stars: 0.5, aurora: 0, road: '#6d7391', road2: '#666c8a', night: 0.75 },
  lago: { skyH: [0.8, 0.92, 1], skyZ: [0.16, 0.42, 0.82], glow: [1, 0.95, 0.75], sun: [0.5, 0.62, -0.6], sunC: [0.92, 0.88, 0.76], amb: [0.5, 0.62, 0.86], gnd: [0.38, 0.44, 0.55], hillA: [0.5, 0.64, 0.86], hillB: [0.24, 0.42, 0.5], fog: 0.0044, stars: 0, aurora: 0, road: '#7fa6cc', road2: '#779fc6', night: 0.25, ice: true },
  aurora: { skyH: [0.13, 0.24, 0.44], skyZ: [0.012, 0.025, 0.1], glow: [0.35, 0.55, 0.9], sun: [0.45, 0.6, 0.66], sunC: [0.5, 0.62, 0.95], amb: [0.26, 0.38, 0.66], gnd: [0.16, 0.18, 0.32], hillA: [0.12, 0.2, 0.42], hillB: [0.05, 0.1, 0.2], fog: 0.0056, stars: 1, aurora: 1, road: '#4d5a86', road2: '#475380', night: 1 },
};
// Altura del suelo según lo lejos que se esté del centro: pista, nieve blanda y muro.
const KART_CUT = [[0, 0], [0.01, 0.02], [4.3, 0.16], [5.7, 1.3], [7.3, 0.95], [9.6, -1.8]];
const kartBank = (lat, w) => { const d = Math.abs(lat) - w; if (d <= 0) return 0; for (let i = 1; i < KART_CUT.length; i++) if (d < KART_CUT[i][0]) { const [a, p] = KART_CUT[i - 1], [b, q] = KART_CUT[i]; return p + (q - p) * (d - a) / (b - a); } return 0; };

function buildKartWorld(T) {
  const look = KART_LOOK[T.id], rnd = seeded(T.id.length * 97 + 5), chunks = new Map(), lamps = [], M = KGL.Mesh;
  const at = (x, z) => { const k = `${Math.floor(x / 64)},${Math.floor(z / 64)}`; if (!chunks.has(k)) chunks.set(k, new M()); return chunks.get(k); };
  const { S, N } = T, P = (i, lat, dy = 0) => { const s = S[(i % N + N) % N]; return [s.x - s.tz * lat, s.y + dy, s.z + s.tx * lat]; };
  const near = (x, z) => { let d = 1e9, j = 0; for (let i = 0; i < N; i += 2) { const q = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (q < d) { d = q; j = i; } } return { d: Math.sqrt(d), i: j }; };

  // Pista: franjas a lo largo, con piano rojo y blanco, línea central y taludes de nieve.
  const snowA = '#eef3ff', snowB = '#dbe5fb', bank = '#f7faff';
  for (let i = 0; i < N; i++) {
    const w = S[i].w, w2 = S[(i + 1) % N].w, B = at(S[i].x, S[i].z), strip = (a, b, c, k, ya = 0, yb = 0, a2 = a, b2 = b) => B.quad(P(i, a, ya), P(i, b, yb), P(i + 1, b2, yb), P(i + 1, a2, ya), c, k, true);
    const c = look.ice ? 4 : 0, tone = i % 2 ? look.road : look.road2;
    for (const [a, b] of [[-1, -0.5], [-0.5, 0], [0, 0.5], [0.5, 1]]) strip(a * (w - 0.9), b * (w - 0.9), tone, c, 0, 0, a * (w2 - 0.9), b * (w2 - 0.9));
    if (i % 4 < 2) strip(-0.13, 0.13, '#f2f5ff', 0, 0.02, 0.02);
    const curb = i % 4 < 2 ? '#d3283a' : '#fbfbff';
    for (const s of [-1, 1]) {
      strip(s * (w - 0.9), s * w, curb, 6, 0.03, 0.05, s * (w2 - 0.9), s * w2);
      for (let q = 1; q < KART_CUT.length; q++) { const [a, ya] = KART_CUT[q - 1], [b, yb] = KART_CUT[q]; strip(s * (w + a), s * (w + b), q > 2 ? bank : (i >> 1) % 2 ? snowA : snowB, 5, ya, yb, s * (w2 + a), s * (w2 + b)); }
    }
  }
  // Línea de salida a cuadros y aceleradores.
  { const w = S[0].w, B = at(S[0].x, S[0].z), n = 14; for (let r = 0; r < 3; r++) for (let q = 0; q < n; q++) { const a = -w + q * 2 * w / n, b = a + 2 * w / n, y = 0.05, p = (l, f) => { const s = S[0]; return [s.x - s.tz * l + s.tx * f, s.y + y, s.z + s.tx * l + s.tz * f]; }; B.quad(p(a, r * 0.9), p(b, r * 0.9), p(b, r * 0.9 + 0.9), p(a, r * 0.9 + 0.9), (r + q) % 2 ? '#15161f' : '#ffffff', 0, true); } }
  for (const p of T.pads) for (let q = 0; q < 4; q++) {
    const B = at(p.x, p.z), f = z => T.point(p.s + z), pt = (l, z) => { const s = f(z), r = [-Math.cos(s.h), Math.sin(s.h)]; return [s.x + r[0] * (p.lat + l), s.y + 0.06, s.z + r[1] * (p.lat + l)]; }, z = -3 + q * 1.6, c = [255, 200 - q * 40, 40];
    B.quad(pt(-2, z), pt(0, z + 1.3), pt(0, z + 2.3), pt(-2, z + 1), c, 3, true); B.quad(pt(0, z + 1.3), pt(2, z), pt(2, z + 1), pt(0, z + 2.3), c, 3, true);
  }

  // Terreno: sigue la altura de la pista y se levanta en colinas al alejarse.
  const xs = S.map(s => s.x), zs = S.map(s => s.z), x0 = Math.min(...xs) - 150, x1 = Math.max(...xs) + 150, z0 = Math.min(...zs) - 150, z1 = Math.max(...zs) + 150, C = 7, nx = Math.ceil((x1 - x0) / C), nz = Math.ceil((z1 - z0) / C);
  const h2 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
  let lake = null;
  if (T.def.lake) { const [lx, lz] = T.def.lake; let r = 1e9; for (const s of S) r = Math.min(r, Math.hypot(s.x - lx, s.z - lz) - s.w); lake = { x: lx, z: lz, r: r - 15, y: 0.1 }; }
  const ground = (x, z) => {
    let sw = 0, sy = 0, d = 1e9, w = 7; for (let i = 0; i < N; i += 4) { const q = (S[i].x - x) ** 2 + (S[i].z - z) ** 2, k = 1 / (q * q + 1); sw += k; sy += S[i].y * k; if (q < d) { d = q; w = S[i].w; } }
    d = Math.sqrt(d); let y = sy / sw - 1.9 * (1 - smooth(w + 6, w + 12, d)) + smooth(w + 9, w + 15, d) * 0.6 + smooth(w + 14, w + 80, d) * (3 + 15 * noise(x / 38 + 9, z / 38)) + smooth(w + 10, w + 20, d) * noise(x / 11, z / 11) * 1.5;
    if (lake) { const q = Math.hypot(x - lake.x, z - lake.z); y = lerp(y, q < lake.r ? -1.6 : Math.min(y, 1.2), smooth(lake.r + 16, lake.r - 3, q)); }
    return y;
  };
  const H = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H.push(ground(x0 + i * C, z0 + j * C));
  const nrm = (i, j) => { const q = (a, b) => H[clamp(b, 0, nz) * (nx + 1) + clamp(a, 0, nx)]; return [q(i - 1, j) - q(i + 1, j), 2 * C, q(i, j - 1) - q(i, j + 1)]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const B = at(x0 + (i + 0.5) * C, z0 + (j + 0.5) * C), c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => { const y = H[b * (nx + 1) + a], t = noise(a * 0.7, b * 0.7) * 18; return B.v(x0 + a * C, y, z0 + b * C, ...nrm(a, b), [226 + t, 233 + t * 0.8, 250], 5); });
    B.i.push(c[0], c[1], c[2], c[0], c[2], c[3]);
  }
  if (lake) { const n = 48, B = at(lake.x, lake.z), m = B.v(lake.x, lake.y, lake.z, 0, 1, 0, [150, 198, 232], 4), s = B.count; for (let i = 0; i <= n; i++) { const a = i / n * TAU; B.v(lake.x + Math.cos(a) * (lake.r + 3), lake.y, lake.z + Math.sin(a) * (lake.r + 3), 0, 1, 0, [176, 214, 240], 4); } for (let i = 0; i < n; i++) B.i.push(m, s + i, s + i + 1); }

  // ---------- Decorado ----------
  const free = (x, z, d) => { const q = near(x, z); return q.d > S[q.i].w + d && (!lake || Math.hypot(x - lake.x, z - lake.z) > lake.r + 6); };
  const spot = (min, max, tries = 40) => { for (let k = 0; k < tries; k++) { const i = rnd() * N | 0, sd = rnd() < 0.5 ? -1 : 1, d = S[i].w + min + rnd() * (max - min), [x, , z] = P(i, sd * d); if (free(x, z, min - 1)) return { x, z, y: ground(x, z), yaw: Math.atan2(S[i].x - x, S[i].z - z) }; } return null; };
  const greens = T.id === 'aurora' ? ['#1d4a48', '#1a4142', '#245650'] : ['#2b6b4a', '#24603f', '#357a54'];
  const pine = (B, x, y, z, h) => { const c = greens[rnd() * 3 | 0], k = rnd() < 0.75; B.at(x, y - 0.2, z, rnd() * TAU, h, m => { m.tube([0, 0, 0], [0, 0.2, 0], 0.05, 0.045, '#5b3a22', 0, 5, false); for (let q = 0; q < 3; q++) { const a = 0.14 + q * 0.24, r = 0.29 - q * 0.075; m.tube([0, a, 0], [0, a + 0.4, 0], r, 0.01, c, 0, 7, false); if (k) m.tube([0, a + 0.17, 0], [0, a + 0.41, 0], r * 0.66, 0.01, '#f2f6ff', 0, 7, false); } }); };
  for (let i = 0; i < 330; i++) { const p = spot(10, i < 200 ? 34 : 110); if (p) pine(at(p.x, p.z), p.x, p.y, p.z, 4.5 + rnd() * 6); }
  const cabin = (B, p, s) => {
    const wall = ['#8a4b2a', '#a45a34', '#74402a', '#9c3f3a', '#4f6b8a'][rnd() * 5 | 0], win = [255, 196, 96];
    B.at(p.x, p.y - 0.3, p.z, p.yaw, s, m => {
      m.box(0, 1.5, 0, 2.3, 1.6, 1.9, wall); for (let q = 0; q < 5; q++) m.box(0, 0.35 + q * 0.6, 0, 2.36, 0.05, 1.96, '#5d3520');
      for (const k of [-1, 1]) { m.quad([k * 2.9, 2.7, 2.4], [0, 4.6, 2.4], [0, 4.6, -2.4], [k * 2.9, 2.7, -2.4], '#f6f9ff', 5, true); m.quad([k * 2.9, 2.45, 2.4], [k * 2.9, 2.7, 2.4], [0, 4.6, 2.4], [0, 4.3, 2.4], '#e4ecff', 5); }
      m.quad([-2.3, 3.1, 1.9], [2.3, 3.1, 1.9], [0.05, 4.4, 1.9], [-0.05, 4.4, 1.9], wall); m.quad([-2.3, 3.1, -1.9], [2.3, 3.1, -1.9], [0.05, 4.4, -1.9], [-0.05, 4.4, -1.9], wall);
      m.box(0, 1, 1.93, 0.5, 1, 0.06, '#5b2f1c'); m.ring(0, 1.5, 2.04, 0.28, 0.09, '#2f8f55', 0, 9); for (const k of [-1.35, 1.35]) { m.box(k, 1.7, 1.93, 0.45, 0.5, 0.05, win, 2); m.box(k, 1.7, 1.97, 0.04, 0.5, 0.04, '#5d3520'); m.box(k, 1.7, 1.97, 0.45, 0.04, 0.04, '#5d3520'); } for (const k of [-1, 1]) m.box(k * 2.33, 1.7, 0, 0.04, 0.5, 0.6, win, 2);
      m.box(1.3, 4.2, -0.7, 0.35, 0.9, 0.35, '#7a4636'); m.box(1.3, 5.15, -0.7, 0.42, 0.1, 0.42, '#f6f9ff', 5);
      for (let q = 0; q <= 8; q++) { const f = q / 8 * 2 - 1; m.ball(f * 2.8, 4.45 - Math.abs(f) * 1.85, 2.46, 0.09, 0.09, 0.09, [[255, 90, 90], [120, 255, 150], [255, 214, 110], [120, 190, 255]][q % 4], 2, 5, 4); }
    });
    const c = Math.cos(p.yaw), q = Math.sin(p.yaw); lamps.push([p.x + q * 2.6 * s, p.y + 1.6 * s, p.z + c * 2.6 * s, 3.2 * s, 1, 0.62, 0.25]);
  };
  for (let i = 0; i < (T.id === 'aldea' ? 26 : 9); i++) { const p = spot(12.5, 24); if (p && free(p.x, p.z, 11.5)) cabin(at(p.x, p.z), p, 1.15 + rnd() * 0.5); }
  const tree = (x, y, z, h) => { const B = at(x, z), cs = [[255, 90, 80], [255, 210, 90], [120, 200, 255], [255, 130, 210]]; B.at(x, y, z, 0, h, m => { m.tube([0, 0, 0], [0, 0.15, 0], 0.04, 0.04, '#5b3a22', 0, 8, false); for (let q = 0; q < 5; q++) m.tube([0, 0.1 + q * 0.165, 0], [0, 0.36 + q * 0.165, 0], 0.3 - q * 0.052, 0.02, q % 2 ? '#1f7a4a' : '#23854f', 0, 14, false); for (let q = 0; q < 90; q++) { const f = q / 90, a = q * 0.9, r = 0.3 * (1 - f) + 0.02; m.ball(Math.cos(a) * r, 0.13 + f * 0.82, Math.sin(a) * r, 0.013, 0.013, 0.013, cs[q % 4], 2, 5, 4); } m.ball(0, 1.01, 0, 0.045, 0.045, 0.045, [255, 226, 120], 2, 6, 4); }); lamps.push([x, y + h, z, h * 0.35, 1, 0.8, 0.35], [x, y + h * 0.45, z, h * 0.6, 0.5, 0.3, 0.12]); };
  if (lake) tree(lake.x, lake.y, lake.z, 26); else { const p = spot(20, 30, 200); if (p) tree(p.x, p.y, p.z, 22); }
  const snowman = p => at(p.x, p.z).at(p.x, p.y - 0.15, p.z, p.yaw, 1.5, m => { m.ball(0, 0.6, 0, 0.75, 0.68, 0.75, '#fbfdff', 5); m.ball(0, 1.55, 0, 0.54, 0.5, 0.54, '#fbfdff', 5); m.ball(0, 2.3, 0, 0.4, 0.4, 0.4, '#fbfdff', 5); m.tube([0, 2.3, 0.36], [0, 2.26, 0.85], 0.08, 0.01, '#ff8a2a', 0, 6); for (const k of [-1, 1]) { m.ball(k * 0.15, 2.4, 0.35, 0.05, 0.05, 0.05, '#15151c', 6, 6, 4); m.tube([k * 0.45, 1.7, 0], [k * 1.15, 2.15, 0.1], 0.04, 0.025, '#5b3a22', 0, 5); } m.tube([0, 2.6, 0], [0, 2.66, 0], 0.5, 0.5, '#20222e', 0, 12); m.tube([0, 2.62, 0], [0, 3.15, 0], 0.32, 0.32, '#20222e', 0, 12); m.tube([0, 2.68, 0], [0, 2.8, 0], 0.335, 0.335, '#d3283a', 0, 12); m.ring(0, 1.98, 0, 0.36, 0.11, '#d3283a', 0, 12, Math.PI / 2); });
  for (let i = 0; i < 12; i++) { const p = spot(9.6, 13); if (p) snowman(p); }
  const gift = (B, x, y, z, s, yaw, a, b) => B.at(x, y, z, yaw, s, m => { m.box(0, 0.5, 0, 0.5, 0.5, 0.5, a, 6); m.box(0, 0.5, 0, 0.1, 0.515, 0.515, b, 6); m.box(0, 0.5, 0, 0.515, 0.515, 0.1, b, 6); for (const k of [-1, 1]) m.ball(k * 0.2, 1.1, 0, 0.2, 0.12, 0.1, b, 6, 7, 5); });
  for (let i = 0; i < 16; i++) { const p = spot(9.6, 14); if (p) for (let k = 0; k < 3; k++) { const c = [['#d3283a', '#ffd166'], ['#2f9e62', '#ffffff'], ['#2f6fd0', '#ffd166'], ['#8a4fd0', '#ffe9b0']][rnd() * 4 | 0]; gift(at(p.x, p.z), p.x + (k - 1) * 1.7, ground(p.x + (k - 1) * 1.7, p.z) - 0.1, p.z + rnd() * 1.6, 1 + rnd() * 0.7, rnd() * 3, c[0], c[1]); } }
  if (lake) for (let i = 0; i < 5; i++) { const p = spot(12, 18); if (p) at(p.x, p.z).at(p.x, p.y - 0.4, p.z, p.yaw, 1.8, m => { m.ball(0, 0, 0, 2, 2, 2, '#e9f3ff', 5, 14, 9); m.tube([0, 0.4, 1.4], [0, 0.4, 2.6], 0.95, 0.95, '#d5e6fb', 5, 12, false); m.ball(0, 0.4, 2.45, 0.8, 0.8, 0.05, '#22385c', 0, 10, 6); }); }

  // Bastones de caramelo con farol a los dos lados y guirnaldas de luces entre ellos.
  const gap = Math.round(24 / T.step), bulbs = [[255, 92, 84], [255, 208, 92], [110, 230, 140], [110, 180, 255]];
  for (const sd of [-1, 1]) for (let i = 0; i < N - gap / 2; i += gap) {
    const s = S[i], lat = sd * (s.w + 6.4), [x, y, z] = P(i, lat, 1.1), B = at(x, z), yaw = s.h + (sd > 0 ? Math.PI / 2 : -Math.PI / 2);
    B.at(x, y - 0.3, z, yaw, 1, m => { for (let q = 0; q < 8; q++) m.tube([0, q * 0.5, 0], [0, q * 0.5 + 0.5, 0], 0.15, 0.15, q % 2 ? '#fbfbff' : '#d3283a', 6, 8, false); for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI, b = (q + 1) / 6 * Math.PI, f = t => [0, 4 + Math.sin(t) * 0.75, 0.75 - Math.cos(t) * 0.75]; m.tube(f(a), f(b), 0.15, 0.15, q % 2 ? '#fbfbff' : '#d3283a', 6, 8, false); } m.ball(0, 3.55, 1.5, 0.26, 0.32, 0.26, [255, 214, 130], 2, 8, 6); });
    const lx = x + Math.sin(yaw) * 1.5, lz = z + Math.cos(yaw) * 1.5; lamps.push([lx, y + 3.25, lz, 2.6, 1, 0.68, 0.3]); lamps.push([lx, s.y + 0.12, lz, -6.5, 0.55, 0.32, 0.12]);
    let last = null; if (i + gap < N) for (let q = 0; q <= 6; q++) { const f = q / 6, a = T.point(i * T.step + f * gap * T.step), l = sd * (a.w + 6.4 - 0.75), bx = a.x - Math.cos(a.h) * l, bz = a.z + Math.sin(a.h) * l, y = a.y + 4.85 - Math.sin(f * Math.PI) * 1.2, m = at(bx, bz); if (sd * a.k * (a.w + 6.4) > 0.55) { last = null; continue; } if (last) m.tube(last, [bx, y, bz], 0.025, 0.025, '#2a3350', 0, 3, false); if (q && q < 6) m.ball(bx, y - 0.15, bz, 0.12, 0.17, 0.12, bulbs[q % 4], 2, 5, 4); last = [bx, y, bz]; }
  }
  // Paneles con flechas por fuera de las curvas cerradas.
  for (let i = 0; i < N; i += Math.round(8 / T.step)) {
    const k = S[i].k; if (Math.abs(k) < 1 / 42) continue;
    const sd = k > 0 ? -1 : 1, [x, y, z] = P(i, sd * (S[i].w + 5.4), 1.2), yaw = S[i].h + Math.PI + sd * 0.75; // la flecha apunta hacia donde gira la pista
    at(x, z).at(x, y, z, yaw, 1, m => { m.box(0, 0.75, 0, 1.15, 0.62, 0.06, '#20264d'); for (const f of [-0.45, 0.35]) { const g = -sd; for (const [a, b] of [[0.5, 0], [-0.5, 0]]) m.quad([g * (f - 0.28), 0.75 + a, 0.08], [g * (f + 0.28), 0.75 + b, 0.08], [g * (f + 0.56), 0.75 + b, 0.08], [g * f, 0.75 + a, 0.08], [255, 206, 70], 2); } for (const q of [-0.8, 0.8]) m.box(q, 0, 0, 0.06, 0.8, 0.05, '#5b3a22'); });
  }
  // Arco de salida.
  { const s = S[0], w = s.w + 5.4; at(s.x, s.z).at(s.x, s.y, s.z, s.h, 1, m => { for (const k of [-1, 1]) { for (let q = 0; q < 9; q++) m.tube([k * w, q * 0.9, 0], [k * w, q * 0.9 + 0.9, 0], 0.5, 0.5, q % 2 ? '#fbfbff' : '#d3283a', 6, 12, false); m.ball(k * w, 8.5, 0, 0.85, 0.85, 0.85, [255, 214, 110], 2, 10, 8); } m.box(0, 7, 0, w, 0.85, 0.2, '#b51f30', 6); for (let q = 0; q < 26; q++) for (let r = 0; r < 2; r++) m.box(-w + 1.3 + q * (2 * w - 2.6) / 25, 6.75 + r * 0.5, 0, (w - 1.3) / 26, 0.25, 0.24, (q + r) % 2 ? '#15161f' : '#ffffff'); for (let q = 0; q <= 22; q++) { m.ball(-w + q * w / 11, 7.98, 0, 0.16, 0.16, 0.16, bulbs[q % 4], 2, 6, 5); m.ball(-w + q * w / 11, 6.02, 0, 0.16, 0.16, 0.16, bulbs[(q + 2) % 4], 2, 6, 5); } }); for (const k of [-1, 1]) { const [x, y, z] = P(0, k * w, 8.5); lamps.push([x, y, z, 4, 1, 0.75, 0.3]); } }
  return { chunks: [...chunks.values()], lamps, look };
}

// Kart: mira hacia +z. Mide unos 2,6 m. El tipo 1 coge el color de cada jugador.
function buildKartBody() {
  const m = new KGL.Mesh(), W = [255, 255, 255], dark = '#1c1e2a', gold = '#f0b83c';
  m.ball(0, 0.42, 0, 0.62, 0.2, 1.2, W, 1, 16, 8, 0.45, 0.4); m.ball(0, 0.5, 0.95, 0.46, 0.2, 0.55, W, 1, 14, 8, 0.7, 0.7);
  for (const k of [-1, 1]) {
    m.ball(k * 0.68, 0.4, -0.05, 0.2, 0.17, 0.6, W, 1, 10, 6, 0.5); m.ball(k * 0.3, 0.55, 1.38, 0.12, 0.11, 0.09, [255, 240, 200], 2, 8, 6); m.tube([k * 0.3, 0.5, -1.05], [k * 0.36, 0.62, -1.5], 0.09, 0.12, '#9aa3b8', 6, 8, false);
    m.box(k * 0.5, 0.95, -1.12, 0.04, 0.28, 0.06, dark, 6); m.ball(k * 0.72, 1.26, -1.18, 0.05, 0.16, 0.26, W, 1, 8, 6, 0.4); m.ball(k * 0.42, 0.46, -1.22, 0.11, 0.08, 0.06, [255, 60, 50], 2, 7, 5);
  }
  m.ball(0, 1.24, -1.18, 0.72, 0.05, 0.22, W, 1, 12, 6, 0.4); m.ball(0, 0.62, -0.95, 0.4, 0.22, 0.24, '#6b7388', 6, 10, 6, 0.6); m.ball(0, 0.85, -0.62, 0.42, 0.42, 0.13, dark, 0, 12, 8, 0.6);
  m.tube([-0.55, 0.32, 1.5], [0.55, 0.32, 1.5], 0.07, 0.07, gold, 6, 8); m.ring(0, 0.62, 1.5, 0.17, 0.065, '#2f9e55', 0, 10); m.ball(0, 0.47, 1.57, 0.08, 0.05, 0.05, '#d3283a', 6, 7, 5);
  m.tube([0, 0.55, 0.62], [0, 0.98, 0.36], 0.04, 0.04, dark, 0, 6); m.ring(0, 1.02, 0.34, 0.24, 0.045, dark, 6, 12, 0.7); m.box(0, 0.64, 0.55, 0.1, 0.012, 0.52, '#ffffff', 6);
  return m;
}
function buildKartWheel() { const m = new KGL.Mesh(); m.at(0, 0, 0, 0, 1, q => { q.ball(0, 0, 0, 0.36, 0.17, 0.36, '#17181f', 0, 16, 8, 0.35, 1); q.ball(0, 0, 0, 0.2, 0.19, 0.2, '#f0b83c', 6, 10, 6, 0.4, 1); for (let a = 0; a < 5; a++) q.box(Math.cos(a * TAU / 5) * 0.12, 0, Math.sin(a * TAU / 5) * 0.12, 0.035, 0.195, 0.035, '#8a5a12'); }, 0, Math.PI / 2); return m; }

// Los seis personajes de la sala, en el mismo orden que LOOKS. Cuerpo en (0, 0,95, −0,2) y cabeza a 1,55 m.
function buildKartDriver(look) {
  const m = new KGL.Mesh(), eye = (x, y, z, r = 0.055) => { for (const k of [-1, 1]) { m.ball(k * x, y, z, r, r * 1.2, r * 0.7, '#15131c', 6, 8, 6); m.ball(k * x + 0.02, y + r * 0.5, z + r * 0.6, r * 0.35, r * 0.35, r * 0.3, '#ffffff', 2, 5, 4); } };
  const body = (c, k = 0) => m.ball(0, 0.95, -0.2, 0.33, 0.4, 0.29, c, k), head = (c, r = 0.37) => m.ball(0, 1.55, -0.15, r, r, r * 0.95, c, 0, 16, 11), arms = (c, hand) => { for (const k of [-1, 1]) { m.tube([k * 0.3, 1.12, -0.18], [k * 0.38, 0.92, 0.1], 0.1, 0.09, c, 0, 8); m.tube([k * 0.38, 0.92, 0.1], [k * 0.22, 1.02, 0.34], 0.09, 0.08, c, 0, 8); m.ball(k * 0.22, 1.02, 0.34, 0.105, 0.105, 0.105, hand, 0, 8, 6); } };
  const scarf = c => { m.ring(0, 1.24, -0.18, 0.25, 0.085, c, 0, 12, Math.PI / 2); m.tube([0.14, 1.22, 0.06], [0.2, 0.92, 0.12], 0.08, 0.09, c, 0, 6); }, hat = (c, band, y = 1.8) => { m.tube([0, y, -0.18], [0, y + 0.34, -0.26], 0.33, 0.17, c, 0, 14, false); m.tube([0, y + 0.33, -0.26], [0, y + 0.44, -0.6], 0.175, 0.06, c, 0, 10, false); m.ball(0, y + 0.44, -0.66, 0.11, 0.11, 0.11, '#ffffff', 0, 9, 7); m.ring(0, y, -0.18, 0.31, 0.085, band, 0, 14, Math.PI / 2); };
  if (look === 0) { body('#1f9a55'); m.ring(0, 0.82, -0.2, 0.29, 0.05, '#5b2f1c', 0, 12, Math.PI / 2); arms('#1f9a55', '#f6c9a4'); head('#f6c9a4'); for (const k of [-1, 1]) m.tube([k * 0.32, 1.55, -0.18], [k * 0.68, 1.72, -0.28], 0.12, 0.015, '#f0b98f', 0, 8); eye(0.14, 1.58, 0.19); m.ball(0, 1.5, 0.22, 0.055, 0.05, 0.06, '#ee9a78', 0, 7, 5); hat('#1f9a55', '#d3283a'); }
  else if (look === 1) { body('#f4f8ff'); arms('#f4f8ff', '#d3283a'); head('#fbfdff'); eye(0.13, 1.62, 0.18); m.tube([0, 1.53, 0.18], [0, 1.5, 0.56], 0.07, 0.01, '#ff8a2a', 0, 8); m.tube([0, 1.84, -0.15], [0, 1.88, -0.15], 0.44, 0.44, '#1e202c', 0, 16); m.tube([0, 1.86, -0.15], [0, 2.32, -0.17], 0.28, 0.3, '#1e202c', 0, 16); m.tube([0, 1.89, -0.15], [0, 2, -0.155], 0.295, 0.297, '#d3283a', 0, 16, false); scarf('#d3283a'); }
  else if (look === 2) { body('#8a5a34'); m.ball(0, 0.92, -0.06, 0.23, 0.3, 0.2, '#d9b088'); arms('#8a5a34', '#5b3a22'); head('#9a6840'); m.ball(0, 1.45, 0.15, 0.22, 0.17, 0.2, '#e0bd98'); m.ball(0, 1.5, 0.34, 0.095, 0.09, 0.08, '#ff3b3b', 2, 9, 7); eye(0.15, 1.66, 0.17); for (const k of [-1, 1]) { m.ball(k * 0.42, 1.68, -0.2, 0.16, 0.08, 0.06, '#8a5a34', 0, 8, 6); m.tube([k * 0.14, 1.86, -0.18], [k * 0.34, 2.28, -0.24], 0.045, 0.035, '#e3cda4', 0, 6); m.tube([k * 0.24, 2.06, -0.2], [k * 0.48, 2.12, -0.12], 0.035, 0.025, '#e3cda4', 0, 6); m.tube([k * 0.34, 2.26, -0.24], [k * 0.5, 2.42, -0.2], 0.035, 0.02, '#e3cda4', 0, 6); } scarf('#2f9e62'); }
  else if (look === 3) { body('#26304f'); m.ball(0, 0.92, -0.08, 0.25, 0.33, 0.2, '#ffffff'); arms('#26304f', '#26304f'); head('#26304f'); for (const k of [-1, 1]) { m.ball(k * 0.13, 1.55, 0.06, 0.17, 0.21, 0.14, '#ffffff'); m.ball(k * 0.38, 1.56, -0.15, 0.11, 0.17, 0.17, '#e23a4a', 0, 10, 8); } eye(0.13, 1.6, 0.19); m.tube([0, 1.49, 0.17], [0, 1.47, 0.42], 0.09, 0.01, '#ffab2e', 0, 8); for (let q = 0; q < 8; q++) { const a = q / 8 * Math.PI, b = (q + 1) / 8 * Math.PI; m.tube([Math.cos(a) * 0.41, 1.56 + Math.sin(a) * 0.42, -0.15], [Math.cos(b) * 0.41, 1.56 + Math.sin(b) * 0.42, -0.15], 0.035, 0.035, '#e23a4a', 0, 6, false); } }
  else if (look === 4) { body('#c07a3a'); arms('#c07a3a', '#c07a3a'); m.ball(0, 1.55, -0.15, 0.4, 0.38, 0.27, '#c98544', 0, 16, 11); for (let q = 0; q < 22; q++) { const a = q / 22 * TAU; m.ball(Math.cos(a) * 0.36, 1.55 + Math.sin(a) * 0.34, -0.02 + (q % 2) * 0.03, 0.035, 0.035, 0.03, '#fff7ec', 0, 5, 4); } eye(0.14, 1.62, 0.1); for (let q = -3; q <= 3; q++) m.ball(q * 0.055, 1.42 + q * q * 0.008, 0.1, 0.03, 0.025, 0.025, '#fff7ec', 0, 5, 4); for (const [y, c] of [[1.05, '#d3283a'], [0.9, '#2f9e62']]) m.ball(0, y, 0.08, 0.06, 0.06, 0.04, c, 6, 7, 5); for (const k of [-1, 1]) m.ball(k * 0.12, 1.24, 0.06, 0.12, 0.08, 0.05, '#d3283a', 6, 8, 6); }
  else { body('#eef1f6'); arms('#eef1f6', '#dfe4ee'); head('#f6f8fc', 0.39); for (const k of [-1, 1]) { m.ball(k * 0.28, 1.86, -0.16, 0.13, 0.13, 0.08, '#eef1f6', 0, 9, 7); m.ball(k * 0.28, 1.86, -0.1, 0.075, 0.075, 0.05, '#f3b9c4', 0, 7, 5); } m.ball(0, 1.45, 0.17, 0.2, 0.16, 0.18, '#ffffff'); m.ball(0, 1.52, 0.34, 0.075, 0.055, 0.05, '#1b1a24', 6, 8, 6); eye(0.15, 1.64, 0.18); scarf('#2f6fd0'); }
  return m;
}
const kartGift = () => { const m = new KGL.Mesh(); m.box(0, 0, 0, 0.62, 0.62, 0.62, [255, 255, 255], 1); m.box(0, 0, 0, 0.13, 0.64, 0.64, '#fff3cf', 6); m.box(0, 0, 0, 0.64, 0.64, 0.13, '#fff3cf', 6); m.box(0, 0.6, 0, 0.68, 0.1, 0.68, [255, 255, 255], 1); for (const k of [-1, 1]) m.ball(k * 0.26, 0.84, 0, 0.26, 0.16, 0.12, '#fff3cf', 6, 9, 6); return m; };
const kartCoal = () => { const m = new KGL.Mesh(); for (const [x, y, z, r] of [[0, 0.35, 0, 0.5], [0.42, 0.24, 0.2, 0.32], [-0.38, 0.26, 0.16, 0.34], [0.05, 0.25, -0.42, 0.34], [-0.1, 0.72, 0.05, 0.27]]) m.ball(x, y, z, r, r * 0.85, r, '#23222b', 6, 6, 4, 0.8); for (const [x, y, z] of [[0.22, 0.55, 0.38], [-0.3, 0.5, 0.36], [0.4, 0.45, -0.1], [-0.05, 0.42, 0.5]]) m.ball(x, y, z, 0.07, 0.07, 0.05, [255, 110, 40], 2, 5, 4); return m; };
const kartSnowball = () => new KGL.Mesh().ball(0, 0, 0, 0.6, 0.6, 0.6, '#f4f8ff', 5, 9, 7);
