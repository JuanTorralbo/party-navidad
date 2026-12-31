// La tele dentro del móvil: la misma pantalla grande, encogida, encima (o detrás) del mando.
// Así se puede jugar sin mirar a la tele, y también sin tener ninguna.
const Mini = {
  on: localStorage.getItem('mini') === '1', noTv: false, room: '', frame: null, ready: false, game: '', big: false, hide: false, sound: false, mode: '', top: 0,
  // Se juega con el mando encima de la imagen al tumbar el móvil: toda la pantalla es el botón.
  OVER: ['papa-noel', 'carrera-de-renos', 'apaga-la-llama', 'bolas-de-nieve', 'serpientes'],

  // Ha entrado en una sala. La página se deja cargada desde el principio para que no haga esperar.
  enter(room, noTv) {
    if (this.noTv !== noTv) { this.noTv = noTv; if (noTv) this.on = true; }
    const key = `${room}&me=${me.id}`; if (this.room !== key) { this.unload(); this.room = key; }
    if (this.noTv) this.load();
    this.labels(); this.layout();
  },
  leave() { this.unload(); this.room = ''; this.noTv = false; this.on = localStorage.getItem('mini') === '1'; this.layout(); },
  load() {
    if (this.frame || !this.room || !(this.on || this.noTv)) return;
    const f = this.frame = document.createElement('iframe'); f.title = 'Pantalla del juego'; f.tabIndex = -1; f.setAttribute('allow', 'autoplay'); f.src = `/?mini=${this.room}`; f.onload = () => { this.key = ''; this.layout(); };
    $('miniBox').append(f);
  },
  unload() { this.frame?.remove(); this.frame = null; this.key = ''; this.sound = false; },
  set(on) {
    this.on = on; this.hide = this.big = false; if (!this.noTv) localStorage.setItem('mini', on ? '1' : '0');
    if (on) this.load(); else if (!this.noTv) this.unload();
    this.labels(); this.layout(); if (on) this.menu(3500);
  },
  labels() {
    $('miniBtn').innerHTML = `📺 Ver el juego en este móvil<b>${this.on ? 'Sí' : 'No'}</b>`; $('miniBtn').setAttribute('aria-pressed', this.on);
    $('miniSound').textContent = this.sound ? '🔊 Sonido' : '🔇 Sonido';
  },
  menu(ms) { clearTimeout(this.menuT); document.body.classList.toggle('mini-menu', !!ms); if (ms) { const wide = this.game === 'karts' || this.OVER.includes(this.game); $('miniTip').hidden = !wide; $('miniBig').hidden = wide; $('miniQuit').hidden = !(this.noTv && boss); delete $('miniQuit').dataset.sure; $('miniQuit').textContent = '⏹ Terminar juego'; } if (ms) this.menuT = setTimeout(() => this.menu(0), ms); },

  // ---------- Dónde va ----------
  layout() {
    const vv = window.visualViewport;
    const W = Math.round(vv?.width || innerWidth), H = Math.round(vv?.height || innerHeight);
    const kbOpen = !!vv && innerHeight - vv.height > 140;
    const land = W > H, box = $('mini'), cl = document.body.classList, kart = this.game === 'karts';
    const can = !!me && !kbOpen && (showing('play') || showing('over')) && !(['duendes', 'caza-el-color'].includes(this.game) && showing('play')); // usan la cámara
    if (can && this.on && !this.frame) this.load();
    let mode = '';
    if (can && !this.on) mode = !land && H >= 640 && !(kart && pad?.turned) ? 'bar' : '';
    else if (can && !(this.hide && !land)) {
      if (kart && showing('play')) mode = land || Math.abs(pad?.turned || 0) === 90 ? 'under' : 'top';
      else if (land) mode = this.OVER.includes(this.game) && showing('play') ? 'under' : this.hide ? 'pill' : 'full';
      else mode = this.big ? 'full' : 'top';
    } else if (can) mode = 'bar';
    this.mode = mode;
    this.top = mode === 'top' ? Math.round(Math.min(W * 9 / 16, H * 0.42)) : mode === 'bar' ? 32 : 0;
    document.body.style.setProperty('--mini', `${this.top}px`);
    for (const m of ['top', 'bar', 'under', 'full', 'pill']) cl.toggle('mini-' + m, mode === m);
    const seen = ['top', 'under', 'full'].includes(mode); box.classList.toggle('on', seen); if (!seen) this.menu(0);
    this.squeeze(H - this.top);
    // Tamaño de la página de dentro: siempre como una pantalla de 720 líneas, encogida hasta su hueco.
    const turn = mode === 'under' && kart ? pad?.turned || 0 : mode === 'full' && !land ? 90 : 0, side = Math.abs(turn) === 90;
    const w = mode === 'top' || !seen ? W : side ? H : W, h = mode === 'top' || !seen ? (this.top || Math.round(W * 9 / 16)) : side ? W : H, s = Math.min(w / 1280, h / 720);
    const win = this.frame?.contentWindow; if (!win) return;
    const wasOff = !!win.miniOff;
    win.miniOff = !seen; win.miniScale = s;
    if (wasOff && seen) try { win.Stage?.wake?.(); } catch {}
    const key = [w, h, turn].join(); if (key === this.key) return; this.key = key;
    this.frame.style.cssText = `width:${Math.ceil(w / s)}px;height:${Math.ceil(h / s)}px;transform:translate(-50%,-50%) rotate(${turn}deg) scale(${s})`;
    try { win.dispatchEvent(new win.Event('resize')); } catch {}
  },
  // Al mando le queda menos alto: se le aplican las reglas que ya tiene para los móviles bajitos.
  squeeze(h) {
    const real = innerHeight, skey = `${h}|${real}`;
    if (skey === this._squeezeKey) return;
    this._squeezeKey = skey;
    let css = '';
    if (h < real) for (const sheet of document.styleSheets) { try { for (const r of sheet.cssRules) { const m = r.media && /^\(max-height:\s*(\d+)px\)$/.exec(r.media.mediaText); if (m && +m[1] > 460 && h <= +m[1] && real > +m[1]) for (const q of r.cssRules) css += q.cssText; } } catch {} }
    if (h < 470 && h < real) css += '#howto{font-size:13px;margin:0}#howto li{margin:3px 0}#icon{display:none!important}#tapTxt{font-size:36px}.btns button{padding:4px 14px;font-size:18px}.p-quiz{gap:6px}.p-quiz h2{font-size:18px}.p-quiz h2 b{display:inline;font-size:1.3em}';
    if ($('miniCss').textContent !== css) $('miniCss').textContent = css;
  },
};

$('miniBtn').onclick = () => { Mini.set(!Mini.on); buzz(15); };
$('miniTab').onclick = () => { if (Mini.on) { Mini.hide = false; Mini.layout(); Mini.menu(3500); } else Mini.set(true); buzz(15); };
$('mini').onclick = e => {
  if (e.target.closest('button')) return;
  if (Mini.mode === 'full' && innerWidth < innerHeight) { Mini.big = false; return Mini.layout(); }
  Mini.menu(document.body.classList.contains('mini-menu') ? 0 : 3500);
};
$('miniDots').onclick = () => Mini.menu(document.body.classList.contains('mini-menu') ? 0 : 3500);
// Sin tele no hay botón «Salir»: lo tiene aquí quien manda, y pregunta antes.
$('miniQuit').onclick = () => { const b = $('miniQuit'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '¿Seguro?'; Mini.menu(3500); b.textContent = '¿Seguro?'; setTimeout(() => { delete b.dataset.sure; }, 3500); return; } delete b.dataset.sure; Mini.menu(0); act({ do: 'quit' }); };
$('miniBig').onclick = () => { Mini.big = true; Mini.menu(0); Mini.layout(); };
$('miniPad').onclick = () => { Mini.hide = true; Mini.menu(0); Mini.layout(); };
$('miniHide').onclick = () => { Mini.hide = true; Mini.menu(0); Mini.layout(); };
$('miniSound').onclick = () => { try { Mini.sound = Mini.frame.contentWindow.miniSound(); } catch {} Mini.labels(); Mini.menu(3500); };
addEventListener('resize', () => Mini.layout());
window.visualViewport?.addEventListener('resize', () => Mini.layout());
addEventListener('orientationchange', () => setTimeout(() => Mini.layout(), 250));
