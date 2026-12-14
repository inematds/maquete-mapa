// mapa.js — o chão: quadras, ruas (com meio-fio), praças, terreno tracejado e letras pintadas no piso.
// Tudo deitado em y = 0, desenhado em camadas por ordem (sem disputa de profundidade) e recebendo sombra.
import { Chapa, abreviar } from './util.js';

const CLASSE = { footway: 0, path: 0, pedestrian: 0, steps: 0, cycleway: 0, service: 1, residential: 2, living_street: 2, unclassified: 2, tertiary: 3, tertiary_link: 3, secondary: 4, secondary_link: 4, primary: 5, primary_link: 5, trunk: 6, trunk_link: 6, motorway: 6, motorway_link: 6 };
const classe = r => CLASSE[r.tipo] ?? 2;

function camada(THREE, geo, cor, ordem) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cor, roughness: 1, metalness: 0, envMapIntensity: 0.85, depthTest: false, depthWrite: false }));
  m.renderOrder = ordem; m.receiveShadow = true; m.frustumCulled = false; return m;
}

export function tonsDoChao(THREE, marca) {
  const chao = new THREE.Color(marca.chao || '#5d5a54'), preto = new THREE.Color(0x000000), branco = new THREE.Color(0xffffff);
  return { chao, rua: chao.clone().lerp(preto, 0.46), guia: chao.clone().lerp(branco, 0.17), trilha: chao.clone().lerp(branco, 0.09), praca: chao.clone().lerp(preto, 0.13), lote: chao.clone().lerp(branco, 0.1) };
}

export function criarChao(THREE, mapa, tons) {
  const g = new THREE.Group();
  const base = new THREE.PlaneGeometry(16000, 16000); base.rotateX(-Math.PI / 2); g.add(camada(THREE, base, tons.chao, 0));
  const pracas = new Chapa(), predios = new Chapa();
  for (const l of mapa.lugares || []) {
    if (!l.contorno || l.contorno.length < 4) continue;
    const pts = l.contorno.slice(0, -1).map(p => new THREE.Vector2(p[0], p[1])), tri = THREE.ShapeUtils.triangulateShape(pts, []), alvo = l.tipo === 'park' ? pracas : predios;
    for (const [a, b, c] of tri) alvo.tri(pts[a].x, pts[a].y, pts[b].x, pts[b].y, pts[c].x, pts[c].y);
  }
  if (!pracas.vazia) g.add(camada(THREE, pracas.geometria(THREE), tons.praca, 1));
  if (!predios.vazia) g.add(camada(THREE, predios.geometria(THREE), tons.trilha, 1));
  const guia = new Chapa(), pista = new Chapa(), trilha = new Chapa();
  for (const r of mapa.ruas || []) {
    if (!r.pontos || r.pontos.length < 2) continue; const k = classe(r), w = +r.largura || 8;
    if (k === 0) trilha.fita(r.pontos, Math.max(1.4, w * 0.8)); else { guia.fita(r.pontos, w + (k === 1 ? 0.9 : 1.6)); pista.fita(r.pontos, w); }
  }
  if (!trilha.vazia) g.add(camada(THREE, trilha.geometria(THREE), tons.trilha, 2));
  if (!guia.vazia) g.add(camada(THREE, guia.geometria(THREE), tons.guia, 3));
  if (!pista.vazia) g.add(camada(THREE, pista.geometria(THREE), tons.rua, 4));
  return g;
}

// terreno: retângulo um pouco mais claro e contorno tracejado, no sistema de eixos do prédio
export function criarTerreno(THREE, frente, fundo, tons, corTraco) {
  const g = new THREE.Group(), fx = frente / 2, fz = fundo / 2, lote = new Chapa(); lote.quad(-fx, -fz, fx, -fz, fx, fz, -fx, fz);
  g.add(camada(THREE, lote.geometria(THREE), tons.lote, 5));
  const tr = new Chapa(), esp = 0.3, cantos = [[-fx, -fz], [fx, -fz], [fx, fz], [-fx, fz]];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = cantos[i], [bx, bz] = cantos[(i + 1) % 4], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz * esp / 2, nz = ux * esp / 2;
    const n = Math.max(2, Math.round(len / 2.3)), per = len / n, traco = per * 0.58;
    for (let j = 0; j <= n; j++) {
      const s0 = Math.max(-esp / 2, j * per - traco / 2), s1 = Math.min(len + esp / 2, j * per + traco / 2);
      tr.quad(ax + ux * s0 - nx, az + uz * s0 - nz, ax + ux * s0 + nx, az + uz * s0 + nz, ax + ux * s1 + nx, az + uz * s1 + nz, ax + ux * s1 - nx, az + uz * s1 - nz);
    }
  }
  const m = new THREE.Mesh(tr.geometria(THREE), new THREE.MeshStandardMaterial({ color: corTraco, emissive: corTraco, emissiveIntensity: 0.22, roughness: 1, metalness: 0, envMapIntensity: 0.6, depthTest: false, depthWrite: false }));
  m.renderOrder = 6; m.receiveShadow = true; m.frustumCulled = false; g.add(m);
  return g;
}

// medidor de texto (em unidades de "em")
export function medidor(fonte) {
  const c = document.createElement('canvas').getContext('2d'), PX = 200;
  return (texto, peso = 600) => {
    c.font = `${peso} ${PX}px "${fonte}", sans-serif`; const m = c.measureText(texto), h = c.measureText('H');
    return { larg: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / PX, sobe: m.actualBoundingBoxAscent / PX, desce: m.actualBoundingBoxDescent / PX, cap: h.actualBoundingBoxAscent / PX };
  };
}

// letra pintada no chão: lê ao longo de +x local, topo das letras para -z local
export function criarRotulo(THREE, texto, o) {
  const px = o.px || 128, peso = o.peso || 600, em = o.em, fonte = `${peso} ${px}px "${o.fonte}", sans-serif`;
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); c.font = fonte;
  const m = c.measureText(texto), hCap = c.measureText('H').actualBoundingBoxAscent, wPx = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, sobe = m.actualBoundingBoxAscent, desce = m.actualBoundingBoxDescent, borda = Math.ceil(px * 0.16);
  cv.width = Math.ceil(wPx + 2 * borda); cv.height = Math.ceil(sobe + desce + 2 * borda);
  c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.font = fonte; c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.fillText(texto, borda + m.actualBoundingBoxLeft, borda + sobe);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = o.aniso || 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  const k = em / px, w = cv.width * k, h = cv.height * k, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, h / 2, w / 2, 0, h / 2, w / 2, 0, -h / 2, -w / 2, 0, -h / 2], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const mat = new THREE.MeshStandardMaterial({ color: o.cor, emissive: o.cor, emissiveIntensity: o.brilho ?? 0.3, roughness: 1, metalness: 0, envMapIntensity: 0.6, alphaMap: tex, transparent: true, depthWrite: false });
  const malha = new THREE.Mesh(g, mat); malha.renderOrder = o.ordem || 24; malha.receiveShadow = true; malha.frustumCulled = false;
  // caixa justa do texto (metros): largura, altura (ascendente + descendente) e deslocamento do meio das maiúsculas
  return { malha, mat, larg: wPx * k, alt: (sobe + desce) * k, cap: hCap * k, meioCap: (sobe - hCap / 2 - (sobe + desce) / 2) * k };
}

// lugares possíveis para escrever o nome de cada rua: trechos retos, texto alinhado à rua, nos dois sentidos de leitura
export function candidatosDeRua(mapa, medir, o) {
  const saida = [], em = o.em, raio = o.raio || 240, passo = o.passo || 3;
  for (const r of mapa.ruas || []) {
    if (!r.nome || classe(r) < 2 || !r.pontos || r.pontos.length < 2) continue;
    const texto = abreviar(r.nome), w = medir(texto).larg * em, pts = r.pontos, ac = [0];
    if (w > (o.largMax || 1e9)) continue;
    for (let i = 1; i < pts.length; i++) ac.push(ac[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = ac[ac.length - 1]; if (total < w + 3) continue;
    const em_s = s => { let i = 1; while (i < ac.length - 1 && ac[i] < s) i++; const u = (s - ac[i - 1]) / Math.max(1e-9, ac[i] - ac[i - 1]); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]; };
    for (let s = w / 2 + 1.5; s <= total - w / 2 - 1.5; s += passo) {
      const a = em_s(s - w / 2), b = em_s(s + w / 2), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2; if (Math.hypot(cx, cz) > raio) continue;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
      let desvio = 0; const dist = p => Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx);
      for (let i = 0; i < pts.length; i++) if (ac[i] > s - w / 2 && ac[i] < s + w / 2) desvio = Math.max(desvio, dist(pts[i]));
      if (desvio > 0.8) continue;
      for (const sg of [1, -1]) saida.push({ texto, em, rua: r.nome, x: cx, z: cz, dx: dx * sg, dz: dz * sg, larg: w });
    }
  }
  return saida;
}
