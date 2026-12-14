// util.js — contas pequenas, montagem de malhas e geometria de tela. Nada aqui depende de relógio nem de sorteio.

export const limita = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mistura = (a, b, u) => a + (b - a) * u;
export const trecho = (t, a, b) => limita((t - a) / (b - a));
export const suave = u => { u = limita(u); return u * u * (3 - 2 * u); };
export const suave5 = u => { u = limita(u); return u * u * u * (u * (u * 6 - 15) + 10); };
export const sai3 = u => 1 - Math.pow(1 - limita(u), 3);
export const sai4 = u => 1 - Math.pow(1 - limita(u), 4);
export const entra2 = u => { u = limita(u); return u * u; };

// Malha: junta triângulos soltos (com normal por face) numa geometria só.
export class Malha {
  constructor() { this.p = []; this.n = []; }
  tri(a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // caixa alinhada aos eixos; m (Matrix4) opcional gira/desloca a caixa inteira
  caixa(x0, x1, y0, y1, z0, z1, m) {
    if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; if (z1 < z0) [z0, z1] = [z1, z0];
    const v = (x, y, z) => { if (!m) return [x, y, z]; const e = m.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
    this.quad(v(x1, y0, z1), v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1));
    this.quad(v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0));
    this.quad(v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0), v(x0, y1, z0));
    this.quad(v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1));
    this.quad(v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1));
    this.quad(v(x1, y0, z0), v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0));
    return this;
  }
  // prisma: polígono convexo no plano xy (anti-horário visto de +z), estendido de z0 a z1
  prisma(pts, z0, z1) {
    for (let i = 1; i < pts.length - 1; i++) {
      this.tri([pts[0][0], pts[0][1], z1], [pts[i][0], pts[i][1], z1], [pts[i + 1][0], pts[i + 1][1], z1]);
      this.tri([pts[0][0], pts[0][1], z0], [pts[i + 1][0], pts[i + 1][1], z0], [pts[i][0], pts[i][1], z0]);
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      this.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]);
    }
    return this;
  }
  get vazia() { return this.p.length === 0; }
  geometria(THREE) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// Chapa: triângulos deitados no chão (y = 0), sempre virados para cima.
export class Chapa {
  constructor() { this.p = []; }
  tri(ax, az, bx, bz, cx, cz) {
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (ny < 0) this.p.push(ax, 0, az, cx, 0, cz, bx, 0, bz); else this.p.push(ax, 0, az, bx, 0, bz, cx, 0, cz);
  }
  quad(ax, az, bx, bz, cx, cz, dx, dz) { this.tri(ax, az, bx, bz, cx, cz); this.tri(ax, az, cx, cz, dx, dz); }
  disco(x, z, r, n = 14) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; this.tri(x, z, x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r); } }
  // fita de largura fixa ao longo de uma linha, com emendas e pontas redondas
  fita(pts, larg) {
    const h = larg / 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; let dx = bx - ax, dz = bz - az; const l = Math.hypot(dx, dz); if (l < 1e-6) continue;
      dx /= l; dz /= l; const nx = -dz * h, nz = dx * h;
      this.quad(ax - nx, az - nz, ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz);
    }
    const n = larg > 6 ? 14 : 10; for (const [x, z] of pts) this.disco(x, z, h, n);
  }
  get vazia() { return this.p.length === 0; }
  geometria(THREE) {
    const g = new THREE.BufferGeometry(), k = this.p.length / 3, n = new Float32Array(this.p.length);
    for (let i = 0; i < k; i++) n[i * 3 + 1] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.computeBoundingSphere(); return g;
  }
}

// ---- geometria de tela (px) ----
// casco convexo de pontos [x, y]
export function casco(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const inf = []; for (const q of p) { while (inf.length >= 2 && cz(inf[inf.length - 2], inf[inf.length - 1], q) <= 0) inf.pop(); inf.push(q); }
  const sup = []; for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (sup.length >= 2 && cz(sup[sup.length - 2], sup[sup.length - 1], q) <= 0) sup.pop(); sup.push(q); }
  inf.pop(); sup.pop(); return inf.concat(sup);
}
// folga (px) entre dois polígonos convexos: positiva = separados por pelo menos isso em algum eixo; negativa = sobrepostos
export function folga(A, B) {
  let melhor = -Infinity;
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length]; let nx = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nx, ny); if (l < 1e-9) continue; nx /= l; ny /= l;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const q of A) { const d = q[0] * nx + q[1] * ny; if (d < a0) a0 = d; if (d > a1) a1 = d; }
    for (const q of B) { const d = q[0] * nx + q[1] * ny; if (d < b0) b0 = d; if (d > b1) b1 = d; }
    melhor = Math.max(melhor, Math.max(b0 - a1, a0 - b1));
  }
  return melhor;
}

// linha do tempo → opacidade: 1 enquanto "limpo", some ANTES de deixar de estar. limpo[i] é o estado em i*passo.
export function trilhaDeOpacidade(limpo, passo, rampa = 0.32) {
  const n = limpo.length, d = new Float32Array(n).fill(1e9);
  for (let i = 0; i < n; i++) { if (!limpo[i]) d[i] = 0; else if (i > 0) d[i] = Math.min(d[i], d[i - 1] + passo); }
  for (let i = n - 2; i >= 0; i--) d[i] = Math.min(d[i], d[i + 1] + passo);
  return t => { const f = limita(t / passo, 0, n - 1), i = Math.floor(f), j = Math.min(n - 1, i + 1); return suave(limita(mistura(d[i], d[j], f - i) / rampa)); };
}

// abrevia nome de rua como em mapa impresso
export function abreviar(nome) {
  const troca = [[/^Rua\s+/i, 'R. '], [/^Avenida\s+/i, 'Av. '], [/^Travessa\s+/i, 'Tv. '], [/^Rodovia\s+/i, 'Rod. '], [/^Alameda\s+/i, 'Al. '], [/^Praça\s+/i, 'Pç. '],
    [/\bGeneral\b/gi, 'Gen.'], [/\bMarechal\b/gi, 'Mal.'], [/\bDoutor\b/gi, 'Dr.'], [/\bProfessor\b/gi, 'Prof.'], [/\bPresidente\b/gi, 'Pres.'], [/\bSenador\b/gi, 'Sen.'], [/\bCoronel\b/gi, 'Cel.']];
  let s = nome.trim(); for (const [a, b] of troca) s = s.replace(a, b); return s;
}
