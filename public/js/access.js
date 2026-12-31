// Accesibilidad: tamaño del texto y alto contraste. Cada móvil guarda lo suyo y la tele, lo suyo.
// Solo crecen las letras (variable --tx), no la página: así los juegos que se tocan con el dedo no se descolocan.
const Access = {
  SIZES: [[1, 'normal'], [1.25, 'grande'], [1.5, 'muy grande']],
  tv: !!document.getElementById('lobby'),
  off: !!new URLSearchParams(location.search).get('mini'), // la imagen de la tele dentro de un móvil no se toca
  size: 1, contrast: false, last: 0, timer: 0, sigs: new Map(),
  get roots() { return [...document.querySelectorAll(this.tv ? '#panel,#lobby .card' : '#play,#over,#pauseScreen')]; },
  read(k) { try { return localStorage.getItem((this.tv ? 'tv' : 'my') + k); } catch { return null; } },
  save(k, v) { try { localStorage.setItem((this.tv ? 'tv' : 'my') + k, v); } catch {} },
  init() {
    if (this.off) return;
    const s = +this.read('Text'); this.size = this.SIZES.some(x => x[0] === s) ? s : 1;
    this.contrast = this.read('Contrast') === '1';
    document.querySelectorAll('[data-access]').forEach(box => {
      box.innerHTML = this.tv
        ? '<button class="btn ghost" type="button" data-next></button><button class="btn ghost" type="button" data-hc>◐ Contraste</button>'
        : `${this.SIZES.map(([v, n]) => `<button type="button" data-tx="${v}" aria-label="Texto ${n}" style="font-size:${Math.round(17 * v)}px">A</button>`).join('')}<button type="button" data-hc>◐ Contraste</button>`;
      box.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.tx) this.size = +b.dataset.tx;
        else if ('next' in b.dataset) this.size = this.SIZES[(this.SIZES.findIndex(x => x[0] === this.size) + 1) % this.SIZES.length][0];
        else this.contrast = !this.contrast;
        this.save('Text', this.size); this.save('Contrast', this.contrast ? '1' : '0'); this.apply();
      };
    });
    const mo = new MutationObserver(() => this.soon());
    this.roots.forEach(r => mo.observe(r, { childList: true, subtree: true }));
    const mini = document.getElementById('miniCss');
    if (mini) new MutationObserver(() => { if (this.size > 1) this.scaleCss(mini.sheet); this.sigs.clear(); this.soon(); }).observe(mini, { childList: true });
    addEventListener('resize', () => { this.sigs.clear(); this.soon(); });
    this.apply();
  },
  apply() {
    const h = document.documentElement;
    h.classList.toggle('hc', this.contrast); h.classList.toggle('big', this.size > 1);
    if (this.size > 1) for (const s of document.styleSheets) this.scaleCss(s);
    h.style.setProperty('--tx', this.size);
    this.sigs.clear(); this.roots.forEach(r => r.style.removeProperty('--tx')); this.fit();
    const name = this.SIZES.find(x => x[0] === this.size)[1];
    document.querySelectorAll('[data-access] button').forEach(b => {
      if (b.dataset.tx) b.setAttribute('aria-pressed', +b.dataset.tx === this.size);
      else if ('next' in b.dataset) b.textContent = `Aa Texto: ${name}`;
      else { b.setAttribute('aria-pressed', this.contrast); b.classList.toggle('on', this.contrast); }
    });
  },
  // Cada tamaño escrito en las hojas de estilo pasa a multiplicarse por --tx. Solo se hace si alguien agranda el texto.
  scaleCss(where) {
    let rules; try { rules = where?.cssRules; } catch { return; }
    for (const r of rules || []) {
      const f = r.style?.fontSize;
      if (f && !f.includes('--tx') && /px|v[wh]|vmin|vmax|cq/.test(f)) r.style.setProperty('font-size', `calc(${f} * var(--tx,1))`, r.style.getPropertyPriority('font-size'));
      if (r.cssRules?.length) this.scaleCss(r);
    }
  },
  soon() {
    if (this.size === 1 || this.timer) return;
    this.timer = setTimeout(() => { this.timer = 0; this.fit(); }, Math.max(0, 250 - (Date.now() - this.last)));
  },
  // Textos que no caben en su hueco o se salen de la pantalla (lo que se puede desplazar no cuenta).
  bad(root) {
    const pause = document.getElementById('pauseBtn'), pr = pause?.offsetWidth && root.id === 'play' ? pause.getBoundingClientRect() : null;
    const out = new Set(), H = innerHeight, W = innerWidth, scroll = new Map();
    const scrolls = e => {
      if (!e || e === document.body) return false;
      if (!scroll.has(e)) scroll.set(e, /auto|scroll/.test(getComputedStyle(e).overflowY) || scrolls(e.parentElement));
      return scroll.get(e);
    };
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (!e.clientWidth || e instanceof SVGElement || e.closest('.games')) continue; // la lista de juegos se desplaza
      const own = e === root || e.children.length || e.textContent.trim(); if (!own) continue;
      const tol = Math.max(4, parseFloat(getComputedStyle(e).fontSize) * 0.2);
      if (e.scrollWidth > e.clientWidth + tol && !/auto|scroll/.test(getComputedStyle(e).overflowX)) out.add(e);
      if (pr && !e.children.length && !e.closest('#tap')) { const q = e.getBoundingClientRect(); if (q.right > pr.left && q.left < pr.right && q.bottom > pr.top && q.top < pr.bottom) out.add(e); }
      if (scrolls(e)) continue;
      if (e.scrollHeight > e.clientHeight + tol) out.add(e);
      const r = e.getBoundingClientRect(); if (r.bottom > H + 3 || r.right > W + 3 || r.left < -3 || r.top < -3) out.add(e);
    }
    return out;
  },
  // El tamaño elegido o, si en esta pantalla no cabe, el mayor que quepa.
  fit() {
    this.last = Date.now(); if (this.size === 1) return;
    for (const root of this.roots) {
      if (!root.offsetWidth) continue;
      const sig = `${root.querySelectorAll('*').length}|${Math.round(root.textContent.length / 8)}|${root.className}`;
      if (this.sigs.get(root) === sig) continue;
      this.sigs.set(root, sig);
      root.style.setProperty('--tx', 1); const before = this.bad(root);
      const top = root.querySelector('.p-bingo') ? Math.min(1.2, this.size) : this.size; // las casillas del cartón no dan para más
      for (let k = top; k > 1; k = Math.round((k - 0.1) * 100) / 100) {
        root.style.setProperty('--tx', k);
        if (![...this.bad(root)].some(e => !before.has(e))) break;
        root.style.setProperty('--tx', 1);
      }
    }
  },
};
Access.init();
