// Motor 3D mínimo de los karts (WebGL2, sin librerías): construye mallas, las manda a la gráfica y las pinta.
// Tipo de superficie (canal alfa del color): 0 mate, 1 pintura del color del jugador, 2 luz, 3 acelerador, 4 hielo, 5 nieve, 6 brillante.
const KGL = (() => {
  const VERT = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c;
  layout(location=3) in vec4 ia; layout(location=4) in vec4 ib; layout(location=5) in vec4 ic;
  uniform mat4 VP; out vec3 vP; out vec3 vN; out vec3 vC; out vec4 vT; flat out int vK; uniform vec3 eye; uniform float near; flat out float vF;
  vec3 turn(vec3 q){ float a=cos(ib.z),b=sin(ib.z); q=vec3(a*q.x-b*q.y,b*q.x+a*q.y,q.z); a=cos(ib.y);b=sin(ib.y); q=vec3(q.x,a*q.y-b*q.z,b*q.y+a*q.z); a=cos(ib.x);b=sin(ib.x); return vec3(a*q.x+b*q.z,q.y,-b*q.x+a*q.z); }
  void main(){ vP=turn(p*ia.w)+ia.xyz; vN=turn(n); vC=c.rgb; vK=int(c.a*255.+.5); vT=ic; vF=near>0.?smoothstep(near-1.6,near,length(ia.xyz-eye)):1.; gl_Position=VP*vec4(vP,1.); }`;
  const FRAG = `#version 300 es
  precision highp float; in vec3 vP; in vec3 vN; in vec3 vC; in vec4 vT; flat in int vK; flat in float vF; out vec4 o; uniform float near;
  uniform vec3 eye,sun,sunC,amb,gnd,skyH; uniform float fogD,time;
  void main(){ if(vF<.99){ ivec2 q=ivec2(gl_FragCoord.xy)&3; if(vF<=float((q.x*5+q.y*11+(q.x^q.y)*6)&15)/16.)discard; } vec3 N=normalize(vN),V=eye-vP; float d=length(V); V/=d; vec3 b=vC; if(vK==1)b*=vT.rgb; if(vT.a>.01)b=mix(b,.55+.45*cos(time*9.+vP.y*3.+vec3(0.,2.1,4.2)),vT.a*.75);
   vec3 c=b*(mix(gnd,amb,N.y*.5+.5)+sunC*max(dot(N,sun),0.)+(near>0.?.34*max(dot(N,V),0.)+(vK==1?.16:0.):0.));
   if(vK==1||vK==4||vK==6){ float s=pow(max(dot(N,normalize(sun+V)),0.),vK==4?90.:50.); c+=sunC*s*.55; c+=skyH*pow(1.-max(dot(N,V),0.),4.)*(vK==4?.55:.4); }
   if(vK==5&&d<60.){ vec3 g=floor(vP*7.); float h=fract(sin(dot(g,vec3(12.98,78.23,37.72)))*43758.5); c+=step(.98,h)*pow(max(sin(h*900.+dot(V,vec3(30.,17.,23.))),0.),6.)*.5*exp(-d*.05); }
   if(vK==2)c=b*1.9; if(vK==3)c=b*(1.1+1.1*pow(.5+.5*sin(time*8.+vC.g*20.),2.));
   if(vT.a>.01)c+=vT.a*.25; c=1.-exp(-c*1.35); o=vec4(mix(c,skyH,1.-exp(-pow(d*fogD,1.7))),1.); }`;
  const SKY_V = `#version 300 es
  uniform vec3 R,U,F; out vec3 d; void main(){ vec2 q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); d=F+q.x*R+q.y*U; gl_Position=vec4(q,.99999,1.); }`;
  const SKY_F = `#version 300 es
  precision highp float; in vec3 d; out vec4 o; uniform vec3 skyH,skyZ,glow,sun,hillA,hillB; uniform float stars,aurora,time;
  float h1(float n){return fract(sin(n)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
  void main(){ vec3 r=normalize(d); float y=r.y,a=atan(r.x,r.z); vec3 c=mix(skyH,skyZ,pow(smoothstep(-.02,.75,y),.75)); float s=max(dot(r,normalize(vec3(sun.x,.06,sun.z))),0.);
   c+=glow*(pow(s,3.)*.55+pow(s,24.)*.6)*exp(-max(y,0.)*4.); float m=dot(r,sun); c=mix(c,vec3(1.,.97,.88),smoothstep(.9986,.9990,m)); c+=glow*pow(max(m,0.),160.)*.5;
   if(stars>0.){ vec2 g=vec2(a*70.,y*95.),i=floor(g); float h=h2(i); vec2 f=fract(g)-.5-(vec2(h2(i+3.),h2(i+8.))-.5)*.6; c+=stars*step(.93,h)*smoothstep(.14,.0,length(f))*(.5+.5*sin(time*2.+h*900.))*smoothstep(.05,.3,y); }
   if(aurora>0.){ for(int k=0;k<3;k++){ float q=float(k),l=.24+q*.09+.07*sin(a*3.+q*1.7+time*.09)+.05*n1(a*4.+q*9.+time*.05); float e=y-l; float w=exp(-abs(e)*(e>0.?7.:46.))*(.45+.55*n1(a*46.+q*31.+time*.5)); c+=aurora*w*mix(vec3(.12,.95,.55),vec3(.55,.3,1.),clamp(e*4.+q*.25,0.,1.))*.5; } }
   float r1=.055+.12*n1(a*2.6+7.)+.045*n1(a*8.)+.012*n1(a*31.); float r2=.02+.06*n1(a*4.3+3.)+.02*n1(a*17.); float t=abs(fract(a*38.)-.5)*2.;
   if(y<r1)c=mix(skyH,mix(hillA,vec3(.93,.95,1.),smoothstep(r1-.05,r1,y)*step(.45,n1(a*24.+y*40.))*.75),.62); if(y<r2)c=mix(skyH,hillB,.72); if(y<.018+.02*t*n1(a*19.))c=mix(skyH,hillB*.55,.8); if(y<0.)c=skyH; o=vec4(c,1.); }`;
  // Halos, sombras y partículas: cuadrados que miran a la cámara (modo 0) o tumbados en el suelo (modo 1).
  const DOT_V = `#version 300 es
  layout(location=3) in vec4 ia; layout(location=4) in vec4 ib; layout(location=5) in vec4 ic; uniform mat4 VP; uniform vec3 R,U,eye; uniform float fogD; out vec2 q; out vec4 c;
  void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 w; if(ib.x<.5)w=normalize(R)*q.x+normalize(U)*q.y; else { float a=cos(ib.y),b=sin(ib.y); vec2 e=q*vec2(1.,ib.z); w=vec3(a*e.x+b*e.y,0.,-b*e.x+a*e.y); }
   vec3 P=ia.xyz+w*ia.w; float f=exp(-pow(length(P-eye)*fogD,1.7)); c=vec4(ic.rgb*f,ib.w*f); gl_Position=VP*vec4(P,1.); }`;
  const DOT_F = `#version 300 es
  precision mediump float; in vec2 q; in vec4 c; out vec4 o; void main(){ float r=length(q); if(r>1.)discard; float a=(1.-r)*(1.-r); if(c.a>1.5){ a=smoothstep(1.,.75,r); o=vec4(c.rgb*a,a*(c.a-1.)); } else if(c.a>0.) o=c*(1.-r*r)*(1.-r*r*.4); else o=vec4(c.rgb*a,0.); }`;
  // Nombres de los pilotos, de una sola textura.
  const TAG_V = `#version 300 es
  layout(location=3) in vec4 ia; layout(location=4) in vec4 ib; uniform mat4 VP; uniform vec3 R,U,eye; uniform float me,rows,px; out vec2 uv; out float al;
  void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); float d=length(ia.xyz-eye),s=d*px; vec3 P=ia.xyz+normalize(R)*(q.x*2.-1.)*s*ib.x+normalize(U)*(q.y*2.-.2)*s; uv=vec2(q.x*ib.y,(ia.w+1.-q.y)/rows); al=(ia.w==me?0.:1.)*smoothstep(75.,45.,d)*smoothstep(5.,7.,d); gl_Position=al>0.?VP*vec4(P,1.):vec4(2.,2.,2.,1.); }`;
  const TAG_F = `#version 300 es
  precision mediump float; in vec2 uv; in float al; uniform sampler2D T; out vec4 o; void main(){ o=texture(T,uv)*al; if(o.a<.02)discard; }`;
  const FALL_V = `#version 300 es
  precision highp float; uniform mat4 VP; uniform vec3 eye,ahead; uniform float time,size; out float a; float h(float n){return fract(sin(n)*43758.5453);}
  void main(){ float i=float(gl_VertexID); vec3 b=vec3(44.,24.,44.),c=eye+ahead*16.,v=vec3(1.2,-3.4-h(i*3.1)*2.,.6),q=vec3(h(i),h(i+.37),h(i+.71))*b+v*time; q=mod(q-c,b)-b*.5; vec3 P=c+q; float d=length(P-eye); a=.8*smoothstep(1.2,4.,d)*smoothstep(24.,14.,d); gl_Position=VP*vec4(P,1.); gl_PointSize=clamp(size*(.6+h(i+.9))/max(gl_Position.w,.1),1.,size*.12); }`;
  const FALL_F = `#version 300 es
  precision mediump float; in float a; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; o=vec4(1.)*a*smoothstep(1.,.3,r); }`;

  // ---------- Constructor de mallas ----------
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, cache = new Map();
  const col = c => (typeof c === 'string' ? cache.get(c) || (cache.set(c, hex(c)), cache.get(c)) : c);
  class Mesh {
    constructor() { this.f = []; this.c = []; this.i = []; this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; }
    get count() { return this.f.length / 6; }
    v(x, y, z, nx, ny, nz, c, k) {
      const m = this.m, X = m[0] * nx + m[1] * ny + m[2] * nz, Y = m[3] * nx + m[4] * ny + m[5] * nz, Z = m[6] * nx + m[7] * ny + m[8] * nz, l = Math.hypot(X, Y, Z) || 1;
      this.f.push(m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11], X / l, Y / l, Z / l);
      this.c.push(c[0], c[1], c[2], k); return this.count - 1;
    }
    // Coloca lo que dibuje fn en (x, y, z), girado (yaw, pitch, roll) y escalado.
    at(x, y, z, yaw, scale, fn, pitch = 0, roll = 0) {
      const o = this.m, [a, b] = [Math.cos(yaw), Math.sin(yaw)], [c, d] = [Math.cos(pitch), Math.sin(pitch)], [e, f] = [Math.cos(roll), Math.sin(roll)], s = scale;
      const r = [a * e + b * d * f, -a * f + b * d * e, b * c, c * f, c * e, -d, -b * e + a * d * f, b * f + a * d * e, a * c].map(q => q * s), n = [];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) n[i * 3 + j] = o[i * 3] * r[j] + o[i * 3 + 1] * r[3 + j] + o[i * 3 + 2] * r[6 + j];
      for (let i = 0; i < 3; i++) n[9 + i] = o[i * 3] * x + o[i * 3 + 1] * y + o[i * 3 + 2] * z + o[9 + i];
      this.m = n; fn(this); this.m = o; return this;
    }
    quad(a, b, c, d, color, k = 0, up = false) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (up && n[1] < 0) n = n.map(q => -q);
      const l = Math.hypot(...n) || 1, q = col(color), i = [a, b, c, d].map(p => this.v(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, q, k));
      this.i.push(i[0], i[1], i[2], i[0], i[2], i[3]); return this;
    }
    box(x, y, z, hx, hy, hz, color, k = 0) {
      const q = col(color);
      for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, 1, 0]]]) {
        const h = [hx, hy, hz], i = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = [0, 1, 2].map(j => (n[j] + u[j] * a + v[j] * b) * h[j]); return this.v(x + p[0], y + p[1], z + p[2], ...n, q, k); });
        this.i.push(i[0], i[1], i[2], i[0], i[2], i[3]);
      }
      return this;
    }
    // Elipsoide; con e1 (vertical) y e2 (horizontal) menores que 1 se vuelve una caja de bordes redondos.
    ball(x, y, z, rx, ry, rz, color, k = 0, seg = 12, ring = 8, e1 = 1, e2 = e1) {
      const q = col(color), p = (v, e) => Math.sign(v) * Math.abs(v) ** e, base = this.count;
      for (let j = 0; j <= ring; j++) for (let i = 0; i <= seg; i++) {
        const f = -Math.PI / 2 + Math.PI * j / ring, t = Math.PI * 2 * i / seg, cf = Math.cos(f) + 1e-6, sf = Math.sin(f), ct = Math.cos(t), st = Math.sin(t);
        this.v(x + rx * p(cf, e1) * p(ct, e2), y + ry * p(sf, e1), z + rz * p(cf, e1) * p(st, e2), p(cf, 2 - e1) * p(ct, 2 - e2) / rx, p(sf, 2 - e1) / ry, p(cf, 2 - e1) * p(st, 2 - e2) / rz, q, k);
      }
      for (let j = 0; j < ring; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i, b = a + seg + 1; this.i.push(a, a + 1, b + 1, a, b + 1, b); }
      return this;
    }
    // Tubo o cono entre dos puntos.
    tube(a, b, ra, rb, color, k = 0, seg = 8, caps = true) {
      const q = col(color), w = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...w) || 1, d = w.map(v => v / L), h = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let u = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]]; const ul = Math.hypot(...u); u = u.map(v => v / ul);
      const t = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], sl = (ra - rb) / L, base = this.count;
      for (let i = 0; i <= seg; i++) { const g = Math.PI * 2 * i / seg, c = Math.cos(g), s = Math.sin(g), n = [0, 1, 2].map(j => u[j] * c + t[j] * s), m = [0, 1, 2].map(j => n[j] + d[j] * sl); this.v(a[0] + n[0] * ra, a[1] + n[1] * ra, a[2] + n[2] * ra, ...m, q, k); this.v(b[0] + n[0] * rb, b[1] + n[1] * rb, b[2] + n[2] * rb, ...m, q, k); }
      for (let i = 0; i < seg; i++) { const s = base + i * 2; this.i.push(s, s + 1, s + 3, s, s + 3, s + 2); }
      if (caps) for (const [o, r, sg] of [[a, ra, -1], [b, rb, 1]]) { if (r < 0.01) continue; const m = this.v(...o, ...d.map(v => v * sg), q, k), s = this.count; for (let i = 0; i <= seg; i++) { const g = Math.PI * 2 * i / seg; this.v(...[0, 1, 2].map(j => o[j] + (u[j] * Math.cos(g) + t[j] * Math.sin(g)) * r), ...d.map(v => v * sg), q, k); } for (let i = 0; i < seg; i++) this.i.push(m, s + i, s + i + 1); }
      return this;
    }
    ring(x, y, z, R, r, color, k = 0, seg = 14, tilt = 0) { // aro en el plano x-y, inclinado hacia atrás
      const p = a => { const q = Math.sin(a) * R; return [x + Math.cos(a) * R, y + q * Math.cos(tilt), z - q * Math.sin(tilt)]; };
      for (let i = 0; i < seg; i++) this.tube(p(i / seg * Math.PI * 2), p((i + 1.1) / seg * Math.PI * 2), r, r, color, k, 6, false);
      return this;
    }
  }

  function create(canvas) {
    const g = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
    if (!g || g.isContextLost()) return null;
    const program = (vs, fs) => {
      const P = g.createProgram();
      for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(g.getShaderInfoLog(o)); g.attachShader(P, o); }
      g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS) && !g.isContextLost()) throw Error(g.getProgramInfoLog(P));
      const u = {}; for (let i = 0; i < g.getProgramParameter(P, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(P, i).name; u[n] = g.getUniformLocation(P, n); }
      return { P, u };
    };
    const prog = { solid: program(VERT, FRAG), sky: program(SKY_V, SKY_F), dot: program(DOT_V, DOT_F), tag: program(TAG_V, TAG_F), fall: program(FALL_V, FALL_F) };
    const empty = g.createVertexArray();
    const instances = () => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); for (let i = 0; i < 3; i++) { g.enableVertexAttribArray(3 + i); g.vertexAttribPointer(3 + i, 4, g.FLOAT, false, 48, i * 16); g.vertexAttribDivisor(3 + i, 1); } return b; };
    const geometry = mesh => {
      const n = mesh.count, buf = new ArrayBuffer(n * 28), f = new Float32Array(buf), c = new Uint8Array(buf);
      for (let i = 0; i < n; i++) { for (let j = 0; j < 6; j++) f[i * 7 + j] = mesh.f[i * 6 + j]; for (let j = 0; j < 4; j++) c[i * 28 + 24 + j] = mesh.c[i * 4 + j]; }
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, buf, g.STATIC_DRAW);
      for (const [l, s, t, z, o] of [[0, 3, g.FLOAT, false, 0], [1, 3, g.FLOAT, false, 12], [2, 4, g.UNSIGNED_BYTE, true, 24]]) { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, s, t, z, 28, o); }
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.i), g.STATIC_DRAW);
    };
    // Lote de copias: `add` las apunta y `flush` las sube una sola vez por fotograma para todas las ventanas.
    class Batch {
      constructor(mesh, max = 64) {
        this.data = new Float32Array(max * 12); this.max = max; this.n = 0; this.vao = g.createVertexArray(); g.bindVertexArray(this.vao);
        if (mesh) { geometry(mesh); this.len = mesh.i.length; }
        this.buf = instances();
        g.bufferData(g.ARRAY_BUFFER, this.data.byteLength, g.DYNAMIC_DRAW); // reserva VRAM una sola vez
        g.bindVertexArray(null);
      }
      reset() { this.n = 0; }
      add(x, y, z, s, a, b, c, d, r = 1, q = 1, t = 1, w = 0) { if (this.n >= this.max) return; const o = this.n++ * 12, v = this.data; v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + 3] = s; v[o + 4] = a; v[o + 5] = b; v[o + 6] = c; v[o + 7] = d; v[o + 8] = r; v[o + 9] = q; v[o + 10] = t; v[o + 11] = w; }
      flush() { if (!this.n) return; g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferSubData(g.ARRAY_BUFFER, 0, this.data.subarray(0, this.n * 12)); }
      draw() { if (!this.n) return; g.bindVertexArray(this.vao); if (this.len) g.drawElementsInstanced(g.TRIANGLES, this.len, g.UNSIGNED_INT, 0, this.n); else g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, this.n); }
    }
    // Decorado fijo, en trozos: solo se pinta lo que cae delante de cada cámara.
    class World {
      constructor(chunks) {
        this.vao = g.createVertexArray(); this.parts = []; const all = { f: [], c: [], i: [], get count() { return this.f.length / 6; } };
        for (const m of chunks) {
          const base = all.count, from = all.i.length; let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
          for (let i = 0; i < m.f.length; i++) { all.f.push(m.f[i]); const j = i % 6; if (j < 3) { a[j] = Math.min(a[j], m.f[i]); b[j] = Math.max(b[j], m.f[i]); } }
          for (const v of m.c) all.c.push(v); for (const v of m.i) all.i.push(v + base);
          this.parts.push({ from, len: m.i.length, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, r: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 });
        }
        this.tris = all.i.length / 3; g.bindVertexArray(this.vao); geometry(all); g.bindVertexArray(null);
      }
      draw(cam, far) {
        g.bindVertexArray(this.vao); g.vertexAttrib4f(3, 0, 0, 0, 1); g.vertexAttrib4f(4, 0, 0, 0, 0); g.vertexAttrib4f(5, 1, 1, 1, 0);
        for (const p of this.parts) {
          const x = p.x - cam.eye[0], y = p.y - cam.eye[1], z = p.z - cam.eye[2], f = x * cam.f[0] + y * cam.f[1] + z * cam.f[2]; if (f < -p.r || f > far + p.r) continue;
          const s = Math.abs(x * cam.r[0] + y * cam.r[1] + z * cam.r[2]); if (s > (f + p.r) * cam.tx + p.r * 1.3) continue;
          g.drawElements(g.TRIANGLES, p.len, g.UNSIGNED_INT, p.from * 4);
        }
      }
    }
    if (g.isContextLost()) return null;
    return { g, prog, Batch, World, empty };
  }
  const _camVP = new Float32Array(16), _camEye = new Float32Array(3), _camF = new Float32Array(3), _camR = new Float32Array(3), _camU = new Float32Array(3);
  const _camOut = { eye: _camEye, f: _camF, r: _camR, u: _camU, tx: 1, ty: 1, VP: _camVP };
  function camera(eye, target, fovY, aspect, roll = 0) {
    let fx = target[0] - eye[0], fy = target[1] - eye[1], fz = target[2] - eye[2];
    const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    const ux0 = Math.sin(roll), uy0 = Math.cos(roll);
    let rx = fy * 0 - fz * uy0, ry = fz * ux0 - fx * 0, rz = fx * uy0 - fy * ux0;
    const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
    const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
    const ty = Math.tan(fovY / 2), tx = ty * aspect, near = 0.25, far = 700;
    const A = (far + near) / (near - far), B = 2 * far * near / (near - far);
    const ex = -(rx * eye[0] + ry * eye[1] + rz * eye[2]), ey = -(ux * eye[0] + uy * eye[1] + uz * eye[2]), ez = fx * eye[0] + fy * eye[1] + fz * eye[2];
    _camEye[0] = eye[0]; _camEye[1] = eye[1]; _camEye[2] = eye[2];
    _camF[0] = fx; _camF[1] = fy; _camF[2] = fz;
    _camR[0] = rx; _camR[1] = ry; _camR[2] = rz;
    _camU[0] = ux; _camU[1] = uy; _camU[2] = uz;
    _camVP[0] = rx / tx; _camVP[1] = ux / ty; _camVP[2] = -fx * A; _camVP[3] = fx;
    _camVP[4] = ry / tx; _camVP[5] = uy / ty; _camVP[6] = -fy * A; _camVP[7] = fy;
    _camVP[8] = rz / tx; _camVP[9] = uz / ty; _camVP[10] = -fz * A; _camVP[11] = fz;
    _camVP[12] = ex / tx; _camVP[13] = ey / ty; _camVP[14] = ez * A + B; _camVP[15] = -ez;
    _camOut.tx = tx; _camOut.ty = ty;
    return _camOut;
  }
  return { Mesh, create, camera };
})();
