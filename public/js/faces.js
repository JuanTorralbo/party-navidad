// Las caras de «¿Quién es quién?». Cada rasgo es uno de los que se pueden preguntar (games/quien.js).
const HAIR_COLORS = [['#33292e', '#1a1418'], ['#8a5530', '#5a3218'], ['#f5cf62', '#cf9c2e'], ['#e0662a', '#a83e12'], ['#f2f2f4', '#c3c8d2']];
const SKIN = [['#ffe0c8', '#f0b995'], ['#f8d0a8', '#dfa472'], ['#dba97c', '#b97f50'], ['#a9734a', '#80502e'], ['#7c5034', '#563420']];
const FACE_BACK = ['#cfe6ff', '#ffe1c9', '#d9f2dc', '#f1ddff', '#fff0bf', '#ffd9e2', '#d5f3f3', '#e6e6fa'];

// Cabeza y hombros en un cuadro de 100 x 116.
function drawFace(x, f) {
  const [hair, hairDark] = HAIR_COLORS[f.hair], [skin, skinDark] = SKIN[f.skin];
  x.save(); x.lineCap = x.lineJoin = 'round';
  const g = x.createLinearGradient(0, 0, 0, 116); g.addColorStop(0, FACE_BACK[f.coat]); g.addColorStop(1, '#ffffff'); x.fillStyle = g; x.fillRect(0, 0, 100, 116);
  const curls = (pts, r) => { for (const [a, b] of pts) ball3d(x, a, b, r, hair, hairDark); };
  // Melena por detrás
  if (f.long) { x.fillStyle = hairDark; if (f.curly) curls([[20, 46], [17, 58], [17, 70], [20, 82], [80, 46], [83, 58], [83, 70], [80, 82], [28, 88], [72, 88]], 10); else { path(x, [[21, 44], [12, 66, 14, 84, 18, 94], [34, 96, 66, 96, 82, 94], [86, 84, 88, 66, 79, 44]], true); x.fill(); } }
  // Cuello y ropa
  x.fillStyle = skinDark; x.fillRect(40, 74, 20, 20);
  const coat = runnerColor(f.coat === 6 ? 3 : f.coat); x.fillStyle = coat; path(x, [[8, 118], [10, 96, 26, 90, 40, 88], [46, 94, 54, 94, 60, 88], [74, 90, 90, 96, 92, 118]], true); x.fill(); x.fillStyle = 'rgba(0,0,0,.14)'; x.fill(); x.fillStyle = coat; path(x, [[12, 118], [14, 99, 28, 93, 41, 91], [46, 97, 54, 97, 59, 91], [72, 93, 86, 99, 88, 118]], true); x.fill();
  // Orejas y cabeza
  for (const k of [-1, 1]) { oval(x, 50 + k * 29, 55, 5.5, 8, skinDark); oval(x, 50 + k * 28, 55, 4.5, 6.5, skin); }
  const h = x.createRadialGradient(42, 40, 4, 50, 54, 38); h.addColorStop(0, skin); h.addColorStop(0.75, skin); h.addColorStop(1, skinDark); oval(x, 50, 54, 28, 32, h);
  // Pelo
  if (!f.bald) {
    if (f.curly) curls([[26, 38], [33, 28], [43, 23], [54, 22], [64, 26], [72, 34], [76, 43], [24, 47], ...(f.hat ? [] : [[38, 34], [50, 31], [61, 35]])], 9);
    else { const t = x.createLinearGradient(0, 18, 0, 52); t.addColorStop(0, hair); t.addColorStop(1, hairDark); x.fillStyle = t; path(x, [[20, 54], [16, 30, 32, 16, 52, 17], [72, 17, 85, 32, 80, 54], [77, 44, 72, 40, 66, 37], [54, 42, 38, 42, 30, 37], [25, 42, 22, 47, 20, 54]], true); x.fill(); }
  } else { x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 4; x.beginPath(); x.arc(46, 46, 20, Math.PI * 1.2, Math.PI * 1.45); x.stroke(); }
  // Mejillas, cejas, ojos
  for (const k of [-1, 1]) {
    oval(x, 50 + k * 17, 64, 5.5, 3.6, 'rgba(235,90,90,.28)');
    x.strokeStyle = f.bald || f.hair === 4 || f.hair === 2 ? '#8a6a4a' : hairDark; x.lineWidth = 2.6; x.beginPath(); x.moveTo(50 + k * 7, 45); x.quadraticCurveTo(50 + k * 12, 42, 50 + k * 17, 45.5); x.stroke();
    oval(x, 50 + k * 12, 53, 6, 5.4, '#fff'); dot(x, 50 + k * 11.5, 53.4, 4, f.blue ? '#2f8df0' : '#5a3417'); dot(x, 50 + k * 11.5, 53.4, 1.9, '#140c10'); dot(x, 50 + k * 10.4, 52, 1.1, '#fff');
  }
  // Barba, pecas, bigote y boca
  const beard = f.bald || f.hair === 4 ? (f.hair === 4 ? ['#ececf0', '#c0c5cf'] : [hair, hairDark]) : [hair, hairDark];
  if (f.beard) { const b = x.createLinearGradient(0, 60, 0, 92); b.addColorStop(0, beard[0]); b.addColorStop(1, beard[1]); x.fillStyle = b; path(x, [[22, 60], [24, 82, 36, 93, 50, 93], [64, 93, 76, 82, 78, 60], [74, 68, 66, 68, 60, 68], [54, 66, 46, 66, 40, 68], [34, 68, 26, 68, 22, 60]], true); x.fill(); }
  if (f.freckles) { const fc = f.skin === 4 ? 'rgba(38,16,8,.95)' : f.skin === 3 ? 'rgba(74,34,14,.9)' : 'rgba(148,66,26,.88)'; for (const [a, b] of [[31, 60], [35, 62.5], [38, 59.5], [41, 63.5], [69, 60], [65, 62.5], [62, 59.5], [59, 63.5]]) dot(x, a, b, 1.45, fc); }
  const my = 74;
  if (f.teeth) { x.fillStyle = '#8c2430'; path(x, [[40, my - 2], [44, my + 9, 56, my + 9, 60, my - 2]], true); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(41.5, my - 2, 17, 4.6, 1.4); x.fill(); } else { x.strokeStyle = '#a8423c'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(43, my); x.quadraticCurveTo(50, my + 4.5, 57, my); x.stroke(); }
  if (f.moustache) { x.fillStyle = f.beard ? beard[1] : beard[0]; path(x, [[50, 67.5], [44, 64.5, 36, 66, 32, 71.5], [39, 73.5, 46, 72.5, 50, 70], [54, 72.5, 61, 73.5, 68, 71.5], [64, 66, 56, 64.5, 50, 67.5]], true); x.fill(); x.strokeStyle = f.hair === 0 ? 'rgba(255,255,255,.5)' : 'rgba(40,16,8,.75)'; x.lineWidth = 1.1; x.stroke(); }
  // Nariz
  if (f.rednose) ball3d(x, 50, 62, 5.6, '#ff8a8f', '#e0182c'); else oval(x, 50, 62, 4, 3.4, skinDark);
  if (f.glasses) { x.strokeStyle = '#1d2a52'; x.lineWidth = 2.6; for (const k of [-1, 1]) { x.fillStyle = 'rgba(200,230,255,.12)'; x.beginPath(); x.roundRect(50 + k * 12 - 9, 45.5, 18, 15.5, 6.5); x.fill(); x.stroke(); x.beginPath(); x.moveTo(50 + k * 21, 52); x.lineTo(50 + k * 28, 50); x.stroke(); } x.beginPath(); x.moveTo(47, 51.5); x.quadraticCurveTo(50, 49.5, 53, 51.5); x.stroke(); }
  if (f.earrings) for (const k of [-1, 1]) { ball3d(x, 50 + k * 30, 66, 3.6, '#fff0b0', '#e0a21a'); }
  if (f.scarf) { x.strokeStyle = '#c2243a'; x.lineWidth = 11; x.beginPath(); x.moveTo(31, 92); x.quadraticCurveTo(50, 101, 69, 92); x.stroke(); x.lineWidth = 9; x.beginPath(); x.moveTo(63, 96); x.lineTo(67, 115); x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 2; for (const [a, b, c, d] of [[40, 90, 38, 99], [52, 92, 52, 102], [62, 103, 70, 101]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); } }
  if (f.hat === 1) { x.fillStyle = '#d92a3e'; path(x, [[22, 34], [24, 12, 42, 2, 60, 5], [76, 8, 88, 20, 88, 34], [82, 26, 78, 25, 76, 34]], true); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(18, 29, 62, 11, 5.5); x.fill(); ball3d(x, 88, 36, 6, '#fff', '#d8dce6'); }
  if (f.hat === 2) { x.fillStyle = '#2c6fd1'; path(x, [[21, 36], [21, 12, 36, 6, 50, 6], [64, 6, 79, 12, 79, 36]], true); x.fill(); x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 2.4; x.beginPath(); for (let i = 0; i <= 8; i++) x.lineTo(24 + i * 6.5, i % 2 ? 18 : 24); x.stroke(); x.fillStyle = '#1b4c98'; x.beginPath(); x.roundRect(18, 29, 64, 10, 5); x.fill(); ball3d(x, 50, 5, 6.5, '#fff', '#c9d8ee'); }
  x.restore();
}
const faceUrls = new Map();
function faceUrl(f, w = 150) {
  const key = `${f.hair}|${f.skin}|${f.coat}|${f.long ? 1 : 0}|${f.curly ? 1 : 0}|${f.bald ? 1 : 0}|${f.hat | 0}|${f.blue ? 1 : 0}|${f.beard ? 1 : 0}|${f.freckles ? 1 : 0}|${f.teeth ? 1 : 0}|${f.moustache ? 1 : 0}|${f.rednose ? 1 : 0}|${f.glasses ? 1 : 0}|${f.earrings ? 1 : 0}|${f.scarf ? 1 : 0}|${w}`;
  let url = faceUrls.get(key);
  if (!url) {
    if (faceUrls.size > 160) faceUrls.clear();
    url = layer(100, 116, w / 100, x => drawFace(x, f)).toDataURL('image/webp', 0.9);
    faceUrls.set(key, url);
  }
  return url;
}
