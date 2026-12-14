// predio.js — o prédio da ficha, montado em módulos (térreo, um por andar, telhado).
// Cada módulo sai de dentro do de baixo: sobe por translação e é cortado no topo do módulo anterior.
// Medidas, contagens, telhado e cores vêm só de ficha.predio.
import { Malha, limita, suave, trecho } from './util.js';

export function criarPredio(THREE, ficha) {
  const P = ficha.predio || {}, C = P.cores || {};
  const W = +P.frente_m || 12, D = +P.fundo_m || 10;
  const N = Math.max(0, Math.round(+P.andares || 0)), hA = Math.max(2.2, +P.altura_andar_m || 3);
  const h0 = Math.max(2.4, +(P.terreo && P.terreo.altura_m) || hA), vitrine = /vitrine|loja/i.test((P.terreo && P.terreo.tipo) || '');
  const nF = Math.max(1, Math.round(+P.janelas_por_andar_frente || 1)), nL = Math.max(0, Math.round(+P.janelas_por_andar_lado || 0));
  const sacadas = !!P.sacadas, tel = P.telhado || {};
  const tipoTel = String(tel.tipo || 'plano').normalize('NFD').replace(/[^a-z0-9 ]/gi, '').toLowerCase();
  const hT = Math.max(0, +tel.altura_m || 0), beiral = Math.max(0, +tel.beiral_m || 0);
  const PROF_SACADA = 1.15;

  const preto = new THREE.Color(0x000000), branco = new THREE.Color(0xffffff);
  const tom = (hex, k = 0) => { const c = new THREE.Color(hex || '#8a8a8a'); return k >= 0 ? c.lerp(branco, k) : c.lerp(preto, -k); };
  const RECEITA = {
    parede: () => ({ color: tom(C.parede), roughness: 0.9 }),
    rodape: () => ({ color: tom(C.parede, -0.42), roughness: 0.92 }),
    madeira: () => ({ color: tom(C.madeira), roughness: 0.72 }),
    madeira2: () => ({ color: tom(C.madeira, -0.24), roughness: 0.76 }),
    estrutura: () => ({ color: tom(C.estrutura), roughness: 0.82 }),
    telhado: () => ({ color: tom(C.telhado), roughness: 0.52, metalness: 0.18 }),
    telhado2: () => ({ color: tom(C.telhado, -0.3), roughness: 0.6, metalness: 0.18 }),
    vidro: () => ({ color: tom(C.vidro), roughness: 0.07, metalness: 0.7, envMapIntensity: 2.1 }),
  };

  function modulo(nome, altura) {
    const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), grupo = new THREE.Group(), miolo = new THREE.Group(), malhas = {};
    grupo.add(miolo); grupo.visible = false;
    return {
      nome, altura, plano, grupo, miolo, topo: 0, folgaBaixo: 0,
      m: chave => malhas[chave] || (malhas[chave] = new Malha()),
      fechar() {
        for (const [k, ma] of Object.entries(malhas)) {
          if (ma.vazia) continue;
          const me = new THREE.Mesh(ma.geometria(THREE), new THREE.MeshStandardMaterial({ ...RECEITA[k](), clippingPlanes: [plano], clipShadows: true }));
          me.castShadow = me.receiveShadow = true; miolo.add(me);
        }
        return this;
      },
    };
  }

  // caixa encostada numa fachada: u corre ao longo dela, p é a profundidade para fora (negativo = para dentro)
  const naFace = (M, chave, face, u0, u1, y0, y1, p0, p1) => {
    const ma = M.m(chave);
    if (face === 'f') ma.caixa(u0, u1, y0, y1, D / 2 + p0, D / 2 + p1);
    else if (face === 't') ma.caixa(-u1, -u0, y0, y1, -D / 2 - p1, -D / 2 - p0);
    else if (face === 'd') ma.caixa(W / 2 + p0, W / 2 + p1, y0, y1, -u1, -u0);
    else ma.caixa(-W / 2 - p1, -W / 2 - p0, y0, y1, u0, u1);
  };

  function janela(M, face, uc, y0, w, h, o = {}) {
    const f = 0.09, sv = o.veneziana || 0, a = uc - w / 2, b = uc + w / 2;
    naFace(M, 'vidro', face, a, b, y0, y0 + h, -0.05, 0.025);
    naFace(M, 'madeira', face, a - f, a, y0 - f, y0 + h + f, 0, 0.075);
    naFace(M, 'madeira', face, b, b + f, y0 - f, y0 + h + f, 0, 0.075);
    naFace(M, 'madeira', face, a, b, y0 + h, y0 + h + f, 0, 0.075);
    naFace(M, 'madeira', face, a, b, y0 - f, y0, 0, 0.075);
    naFace(M, 'madeira', face, uc - 0.028, uc + 0.028, y0, y0 + h, 0, 0.055);
    if (o.travessa) naFace(M, 'madeira', face, a, b, y0 + h * o.travessa - 0.028, y0 + h * o.travessa + 0.028, 0, 0.055);
    if (sv > 0) for (const s of [-1, 1]) {
      const c0 = uc + s * (w / 2 + f + 0.03), c1 = c0 + s * sv, u0 = Math.min(c0, c1), u1 = Math.max(c0, c1);
      naFace(M, 'madeira2', face, u0, u1, y0 - 0.03, y0 + h + 0.03, 0, 0.05);
      for (const k of [0.12, 0.5, 0.88]) naFace(M, 'madeira', face, u0 + 0.03, u1 - 0.03, y0 + h * k - 0.04, y0 + h * k + 0.04, 0.05, 0.085);
    }
    if (o.peitoril) naFace(M, 'estrutura', face, a - f - 0.1, b + f + 0.1, y0 - f - 0.09, y0 - f, 0, 0.17);
  }
  const janelaPadrao = (M, face, uc, vao, livre, y0 = 0.92) => {
    const w = Math.min(1.4, vao * 0.42), h = Math.min(1.5, livre - y0 - 0.3), sv = limita((vao - w) / 2 - 0.36, 0, 0.48);
    if (h > 0.4 && w > 0.4) janela(M, face, uc, y0, w, h, { veneziana: sv > 0.2 ? sv : 0, peitoril: true, travessa: 0.64 });
  };

  function sacada(M, uc, larg) {
    const x0 = uc - larg / 2, x1 = uc + larg / 2, z0 = D / 2, z1 = D / 2 + PROF_SACADA, e = M.m('madeira2'), r = M.m('madeira');
    M.m('estrutura').caixa(x0, x1, 0, 0.15, z0, z1);
    for (const x of [x0, x1 - 0.1]) e.caixa(x, x + 0.1, 0.15, 1.1, z1 - 0.1, z1);
    e.caixa(x0, x1, 1.02, 1.1, z1 - 0.1, z1); e.caixa(x0, x0 + 0.1, 1.02, 1.1, z0, z1 - 0.1); e.caixa(x1 - 0.1, x1, 1.02, 1.1, z0, z1 - 0.1);
    e.caixa(x0 + 0.1, x1 - 0.1, 0.25, 0.31, z1 - 0.085, z1 - 0.015); e.caixa(x0 + 0.015, x0 + 0.085, 0.25, 0.31, z0, z1 - 0.1); e.caixa(x1 - 0.085, x1 - 0.015, 0.25, 0.31, z0, z1 - 0.1);
    const nf = Math.max(2, Math.round((larg - 0.2) / 0.26)); for (let i = 0; i < nf; i++) { const x = x0 + 0.1 + (i + 0.5) * (larg - 0.2) / nf; r.caixa(x - 0.055, x + 0.055, 0.31, 1.02, z1 - 0.07, z1 - 0.03); }
    const nl = Math.max(1, Math.round((PROF_SACADA - 0.1) / 0.26)); for (let i = 0; i < nl; i++) { const z = z0 + (i + 0.5) * (PROF_SACADA - 0.1) / nl; for (const x of [x0 + 0.03, x1 - 0.07]) r.caixa(x, x + 0.04, 0.31, 1.02, z - 0.055, z + 0.055); }
  }

  function corpo(M, h, laje, yBase = 0) {
    M.m('parede').caixa(-W / 2, W / 2, 0, h - laje, -D / 2, D / 2);
    M.m('estrutura').caixa(-W / 2 - 0.17, W / 2 + 0.17, h - laje, h, -D / 2 - 0.17, D / 2 + 0.17);
    M.m('parede').caixa(-W / 2 + 0.5, W / 2 - 0.5, h, h + 0.015, -D / 2 + 0.5, D / 2 - 0.5);      // miolo da laje (só aparece enquanto é o topo)
    const q = 0.42, s = 0.07; for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.m('estrutura').caixa(sx * (W / 2 - q), sx * (W / 2 + s), yBase, h - laje, sz * (D / 2 - q), sz * (D / 2 + s));
  }

  function andar(i) {
    const M = modulo('andar' + i, hA), laje = 0.26, livre = hA - laje, borda = 0.62, Wu = W - 2 * borda, vao = Wu / nF;
    corpo(M, hA, laje);
    for (let j = 0; j < nF; j++) {
      const uc = -Wu / 2 + (j + 0.5) * vao;
      if (sacadas) {
        const dw = Math.min(1.5, vao * 0.42), dh = Math.min(2.25, livre - 0.42), sv = limita((vao - dw) / 2 - 0.45, 0, 0.5);
        janela(M, 'f', uc, 0.15, dw, dh, { veneziana: sv > 0.2 ? sv : 0, travessa: 0.78 });
        sacada(M, uc, Math.max(dw + 0.5, Math.min(vao - 0.5, dw + 2 * sv + 1.0)));
      } else janelaPadrao(M, 'f', uc, vao, livre);
      janelaPadrao(M, 't', uc, vao, livre);
    }
    if (nL > 0) { const Du = D - 2 * borda, vl = Du / nL; for (let j = 0; j < nL; j++) { const uc = -Du / 2 + (j + 0.5) * vl; janelaPadrao(M, 'e', uc, vl, livre); janelaPadrao(M, 'd', uc, vl, livre); } }
    return M.fechar();
  }

  function terreo() {
    const M = modulo('terreo', h0), laje = 0.3, livre = h0 - laje, rod = 0.32;
    corpo(M, h0, laje, rod);
    M.m('rodape').caixa(-W / 2 - 0.09, W / 2 + 0.09, 0, rod, -D / 2 - 0.09, D / 2 + 0.09);
    const borda = 0.5, Wu = W - 2 * borda, vao = Wu / nF, porta = Math.floor(nF / 2);
    if (vitrine) {
      const yV0 = 0.66, yV1 = Math.max(1.6, livre - Math.max(0.6, livre * 0.24));
      if (livre - yV1 > 0.5) naFace(M, 'madeira', 'f', -Wu / 2, Wu / 2, yV1 + 0.24, livre - 0.05, 0, 0.09);        // testeira de madeira
      naFace(M, 'telhado', 'f', -Wu / 2 - 0.12, Wu / 2 + 0.12, yV1 + 0.1, yV1 + 0.2, 0, 1.0);                           // marquise
      naFace(M, 'estrutura', 'f', -Wu / 2 - 0.14, Wu / 2 + 0.14, yV1 + 0.06, yV1 + 0.24, 0.97, 1.05);
      for (let j = 0; j <= nF; j++) { const u = -Wu / 2 + j * vao; naFace(M, 'estrutura', 'f', u - 0.22, u + 0.22, rod, yV1 + 0.1, 0, 0.11); }
      for (let j = 0; j < nF; j++) {
        const a = -Wu / 2 + j * vao + 0.22, b = a + vao - 0.44, uc = (a + b) / 2;
        naFace(M, 'vidro', 'f', a, b, j === porta ? rod : yV0, yV1, -0.07, 0.02);
        naFace(M, 'madeira', 'f', a, b, yV1 - 0.09, yV1, 0, 0.07); naFace(M, 'madeira', 'f', a, a + 0.07, rod, yV1, 0, 0.07); naFace(M, 'madeira', 'f', b - 0.07, b, rod, yV1, 0, 0.07);
        if (j === porta) {
          const pw = Math.min(2.1, b - a - 0.3), p0 = uc - pw / 2, p1 = uc + pw / 2, ph = Math.min(2.45, yV1 - 0.35);
          naFace(M, 'madeira', 'f', p0 - 0.1, p0, rod, rod + ph, 0, 0.1); naFace(M, 'madeira', 'f', p1, p1 + 0.1, rod, rod + ph, 0, 0.1);
          naFace(M, 'madeira', 'f', p0 - 0.1, p1 + 0.1, rod + ph, rod + ph + 0.1, 0, 0.1); naFace(M, 'madeira', 'f', uc - 0.04, uc + 0.04, rod, rod + ph, 0, 0.08);
          for (const s of [-1, 1]) naFace(M, 'estrutura', 'f', uc + s * 0.16 - 0.025, uc + s * 0.16 + 0.025, rod + 0.95, rod + 1.5, 0.05, 0.12);
          naFace(M, 'estrutura', 'f', p0 - 0.35, p1 + 0.35, 0, rod / 2, 0.09, 0.85); naFace(M, 'estrutura', 'f', p0 - 0.2, p1 + 0.2, rod / 2, rod, 0.09, 0.5);
        } else {
          naFace(M, 'madeira', 'f', a, b, rod, yV0, 0, 0.08);
          if (b - a > 2.6) naFace(M, 'madeira', 'f', uc - 0.03, uc + 0.03, yV0, yV1, 0, 0.06);
        }
      }
    } else {
      for (let j = 0; j < nF; j++) {
        const uc = -Wu / 2 + (j + 0.5) * vao;
        if (j === porta) { const pw = Math.min(1.3, vao * 0.5), ph = Math.min(2.3, livre - 0.5); janela(M, 'f', uc, rod, pw, ph, {}); naFace(M, 'estrutura', 'f', uc - pw / 2 - 0.3, uc + pw / 2 + 0.3, 0, rod, 0.09, 0.6); }
        else janelaPadrao(M, 'f', uc, vao, livre, 1.0);
      }
    }
    const yJ = Math.min(1.3, livre * 0.36);
    for (let j = 0; j < nF; j++) {
      const uc = -Wu / 2 + (j + 0.5) * vao;
      if (j === porta) { naFace(M, 'madeira2', 't', uc - 0.55, uc + 0.55, rod, rod + Math.min(2.2, livre - 0.5), 0, 0.06); } else janelaPadrao(M, 't', uc, vao, livre, yJ);
    }
    if (nL > 0) { const Du = D - 2 * borda, vl = Du / nL; for (let j = 0; j < nL; j++) { const uc = -Du / 2 + (j + 0.5) * vl; janelaPadrao(M, 'e', uc, vl, livre, yJ); janelaPadrao(M, 'd', uc, vl, livre, yJ); } }
    return M.fechar();
  }

  function telhado() {
    const M = modulo('telhado', 0);
    if (hT >= 0.3 && /duas/.test(tipoTel)) {
      // cumeeira perpendicular à frente (empena na fachada) por padrão; telhado.cumeeira = "frente" deixa paralela
      const paralela = /frente|paralel/i.test(String(tel.cumeeira || '')), Ws = paralela ? D : W, Ds = paralela ? W : D;
      const tr = 0.2, meio = Ws / 2, cap = 0.1; let ang = Math.atan2(hT, meio); for (let i = 0; i < 8; i++) ang = Math.atan2(Math.max(0.05, hT - tr / Math.cos(ang)), meio);
      const cs = Math.cos(ang), sn = Math.sin(ang), Ls = (meio + beiral) / cs, Lz = Ds + 2 * beiral, yu0 = hT - tr / cs;
      for (const s of [-1, 1]) {
        const m = new THREE.Matrix4().makeRotationZ(-s * ang).setPosition(s * (cs * Ls / 2 - sn * tr / 2), hT - sn * Ls / 2 - cs * tr / 2, 0);
        M.m('telhado').caixa(-Ls / 2, Ls / 2, -tr / 2, tr / 2, -Lz / 2, Lz / 2, m);
        const nr = Math.max(2, Math.round((Lz - 0.5) / 0.8) + 1); for (let i = 0; i < nr; i++) { const z = -Lz / 2 + 0.25 + i * (Lz - 0.5) / (nr - 1); M.m('telhado').caixa(-Ls / 2 + 0.04, Ls / 2 - 0.04, tr / 2, tr / 2 + 0.07, z - 0.04, z + 0.04, m); }
        const xe = s * Ls / 2; M.m('estrutura').caixa(xe - 0.06, xe + 0.06, -tr / 2 - 0.1, tr / 2 + 0.03, -Lz / 2 - 0.06, Lz / 2 + 0.06, m);                    // testeira do beiral
        for (const sz of [-1, 1]) M.m('estrutura').caixa(-Ls / 2, Ls / 2, -tr / 2 - 0.14, tr / 2 + 0.03, sz * Lz / 2, sz * (Lz / 2 + 0.08), m);                    // tabeira da empena
      }
      M.m('telhado2').caixa(-0.22, 0.22, hT - 0.06, hT + cap, -Lz / 2 - 0.05, Lz / 2 + 0.05);                                                                    // cumeeira
      for (const sz of [-1, 1]) {
        const z0 = sz * Ds / 2, emp = (x0, x1, y0, y1, p0, p1, chave) => M.m(chave).caixa(x0, x1, y0, y1, z0 + sz * p0, z0 + sz * p1);
        M.m('madeira').prisma([[-meio, 0], [meio, 0], [0, yu0]], Math.min(z0, z0 - sz * 0.3), Math.max(z0, z0 - sz * 0.3));
        const temJanela = yu0 > 2.5, jw = Math.min(1.3, meio * 0.2), jy = 0.75, jh = Math.min(1.15, yu0 * 0.28);
        const nb = Math.max(1, Math.round((Ws - 0.6) / 0.56)); for (let i = 0; i < nb; i++) {
          const x = -meio + 0.3 + (i + 0.5) * (Ws - 0.6) / nb, alt = yu0 * (1 - (Math.abs(x) + 0.06) / meio) - 0.08; if (alt < 0.25) continue;
          if (temJanela && Math.abs(x) < jw / 2 + 0.2) { if (alt > jy + jh + 0.3) emp(x - 0.045, x + 0.045, jy + jh + 0.14, alt, 0, 0.04, 'madeira2'); if (jy > 0.3) emp(x - 0.045, x + 0.045, 0, jy - 0.14, 0, 0.04, 'madeira2'); }
          else emp(x - 0.045, x + 0.045, 0, alt, 0, 0.04, 'madeira2');
        }
        if (temJanela) {
          emp(-jw / 2, jw / 2, jy, jy + jh, 0, 0.03, 'vidro');
          emp(-jw / 2 - 0.1, -jw / 2, jy - 0.1, jy + jh + 0.1, 0, 0.09, 'estrutura'); emp(jw / 2, jw / 2 + 0.1, jy - 0.1, jy + jh + 0.1, 0, 0.09, 'estrutura');
          emp(-jw / 2, jw / 2, jy + jh, jy + jh + 0.1, 0, 0.09, 'estrutura'); emp(-jw / 2, jw / 2, jy - 0.1, jy, 0, 0.09, 'estrutura');
          emp(-0.03, 0.03, jy, jy + jh, 0, 0.06, 'estrutura'); emp(-jw / 2, jw / 2, jy + jh / 2 - 0.03, jy + jh / 2 + 0.03, 0, 0.06, 'estrutura');
        }
      }
      if (paralela) M.miolo.rotation.y = Math.PI / 2;
      M.topo = hT + cap; M.folgaBaixo = beiral * sn / cs + tr / cs + 0.3;
    } else if (hT >= 0.3 && /quatro/.test(tipoTel)) {
      const ex = W / 2 + beiral, ez = D / 2 + beiral, y0 = 0.2, ma = M.m('telhado'), ao = W >= D, cx = ao ? (W - D) / 2 : 0, cz = ao ? 0 : (D - W) / 2;
      M.m('estrutura').caixa(-ex, ex, -0.04, y0, -ez, ez);
      const A = [-ex, y0, ez], B = [ex, y0, ez], Cc = [ex, y0, -ez], Dd = [-ex, y0, -ez], R0 = [-cx, hT, cz], R1 = [cx, hT, cz], R2 = [cx, hT, -cz], R3 = [-cx, hT, -cz];
      ma.quad(A, B, R1, R0); ma.quad(B, Cc, R2, R1); ma.quad(Cc, Dd, R3, R2); ma.quad(Dd, A, R0, R3);
      M.topo = hT; M.folgaBaixo = 0.3;
    } else {
      const pl = Math.max(0.5, Math.min(1.2, hT || 0.7));
      M.m('telhado').caixa(-W / 2 + 0.3, W / 2 - 0.3, 0, 0.12, -D / 2 + 0.3, D / 2 - 0.3);
      for (const sz of [-1, 1]) M.m('estrutura').caixa(-W / 2 - 0.05, W / 2 + 0.05, 0, pl, sz * (D / 2 - 0.3), sz * (D / 2 + 0.05));
      for (const sx of [-1, 1]) M.m('estrutura').caixa(sx * (W / 2 - 0.3), sx * (W / 2 + 0.05), 0, pl, -D / 2 + 0.3, D / 2 - 0.3);
      M.topo = 0.12; M.folgaBaixo = 0.05; M.borda = pl;
    }
    return M.fechar();
  }

  const mods = [terreo()]; for (let i = 1; i <= N; i++) mods.push(andar(i)); mods.push(telhado());
  const grupo = new THREE.Group(); for (const M of mods) grupo.add(M.grupo);
  const teto = mods[mods.length - 1], alturaCorpo = h0 + N * hA, alturaTotal = alturaCorpo + Math.max(teto.topo, teto.borda || 0);
  const lado = Math.max(beiral, 0.2), frente = Math.max(beiral, sacadas && N > 0 ? PROF_SACADA : 0, vitrine ? 1.05 : 0.2);

  // e[k] de 0 a 1 para cada módulo, na ordem térreo → andares → telhado. Devolve as alturas do instante.
  function atualizar(e) {
    let T = 0;
    for (let k = 0; k < mods.length - 1; k++) {
      const M = mods[k], ek = limita(e[k] || 0), base = T; T += ek * M.altura;
      M.grupo.visible = ek > 0.0005; M.grupo.position.y = T - M.altura; M.plano.constant = -base + 0.002;
    }
    const er = limita(e[mods.length - 1] || 0), sobe = teto.topo + teto.folgaBaixo;
    teto.grupo.visible = er > 0.0005; teto.grupo.position.y = T - (1 - er) * sobe; teto.plano.constant = -(T - teto.folgaBaixo * suave(trecho(er, 0.5, 1))) + 0.002;
    const cume = teto.grupo.visible ? T + teto.topo - (1 - er) * sobe : 0, beirada = teto.grupo.visible ? T + (teto.borda || 0) - (1 - er) * sobe : 0;
    return { corpo: T, eixo: Math.max(T, cume), topo: Math.max(T, cume, beirada) };
  }

  return {
    grupo, atualizar, quantos: mods.length,
    dims: { W, D, alturaCorpo, alturaTotal, alturaEixo: alturaCorpo + teto.topo, lado, frente, fundo: lado },
    // 8 cantos (coordenadas do prédio) da caixa que contém tudo que está de pé até a altura h
    caixa(h) { const x = W / 2 + lado, zf = D / 2 + frente, zt = -D / 2 - lado, o = []; for (const y of [0, h]) for (const [a, b] of [[-x, zf], [x, zf], [x, zt], [-x, zt]]) o.push([a, y, b]); return o; },
  };
}
