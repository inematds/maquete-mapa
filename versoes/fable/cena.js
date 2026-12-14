// cena.js — abertura de 5 s (1080×1920, 30 fps): mapa visto de cima → pino → prédio sobe andar por andar → telhado.
// Contrato: window.FILME.foto(t) devolve o quadro do instante t. Tudo é função de t (sem relógio, sem sorteio).
// O que muda de um prédio para outro está em ficha.json; o mapa está em dados/mapa.json.
import * as THREE from 'three';
import { limita, mistura, trecho, suave, suave5, sai3, entra2, casco, folga, trilhaDeOpacidade } from './src/util.js';
import { criarPredio } from './src/predio.js';
import { tonsDoChao, criarChao, criarTerreno, criarRotulo, candidatosDeRua, medidor } from './src/mapa.js';

const L = 1080, A = 1920, SS = 2, DUR = 5, FPS = 30, RAD = Math.PI / 180;
// ?ficha=outro.json troca a ficha sem tocar em nada (para testar outro prédio)
const [ficha, mapa] = await Promise.all([new URLSearchParams(location.search).get('ficha') || 'ficha.json', 'dados/mapa.json'].map(async u => (await fetch(u)).json()));
const marca = ficha.marca || {}, TXT = ficha.texto || {}, FONTE = marca.fonte || 'Sora';
const COR = { fundo: marca.fundo || '#10161d', destaque: marca.destaque || '#FACC15', texto: marca.texto || '#ffffff' };
await Promise.all([400, 500, 600, 700].map(w => document.fonts.load(`${w} 64px "${FONTE}"`, 'Aç21·©')));

// ───────── tempos (s) ─────────
const T = {
  linha1: 0.36, linha2: 1.36, nota: 1.48,          // textos do terço de cima
  pinoSurge: 0.45, pinoChao: 0.82,                 // pino cai e toca o terreno
  obra0: 1.0, obra1: 3.45,                         // prédio sobe (térreo → andares → telhado)
  cam0: 0.6, cam1: 3.7,                            // movimento único da câmera (com entrada e saída suaves)
};

// ───────── render ─────────
// curva de tons: identidade até 0,74 e ombro suave acima (não mexe nas cores da ficha, só segura o estouro)
{
  const antes = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  if (!THREE.ShaderChunk.tonemapping_pars_fragment.includes(antes)) console.warn('curva de tons: trecho não encontrado nesta versão do three');
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(antes, `vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure; const float ini = 0.74; const float dessat = 0.16;
    float pico = max( color.r, max( color.g, color.b ) ); if ( pico < ini ) return color;
    float d = 1.0 - ini; float novo = 1.0 - d * d / ( pico + d - ini ); color *= novo / pico;
    float g = 1.0 - 1.0 / ( dessat * ( pico - novo ) + 1.0 ); return mix( color, vec3( novo ), g ); }`);
}
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
r.setPixelRatio(1); r.setSize(L * SS, A * SS, false);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.localClippingEnabled = true;
r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1;
const ANISO = Math.min(16, r.capabilities.getMaxAnisotropy());
const tela = document.createElement('canvas'); tela.width = L; tela.height = A; document.body.append(tela);
const c = tela.getContext('2d'); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';

const cena = new THREE.Scene(); cena.background = new THREE.Color(COR.fundo);
const FOV = 34, cam = new THREE.PerspectiveCamera(FOV, L / A, 3, 9000);

// ───────── luz de fim de tarde ─────────
const SOL = { az: 24, el: 25 };                    // az: graus ao sul do oeste; el: altura sobre o horizonte
const dirSol = new THREE.Vector3(-Math.cos(SOL.el * RAD) * Math.cos(SOL.az * RAD), Math.sin(SOL.el * RAD), Math.cos(SOL.el * RAD) * Math.sin(SOL.az * RAD));
const sol = new THREE.DirectionalLight(new THREE.Color(1.0, 0.87, 0.7), 1.36 * Math.PI);
sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.05; sol.shadow.radius = 2.6;
cena.add(sol, sol.target);
{ // céu de fim de tarde só para a luz ambiente e os reflexos (não aparece no quadro)
  const g = new THREE.SphereGeometry(40, 64, 32), p = g.attributes.position, cor = new Float32Array(p.count * 3), v = new THREE.Vector3();
  const zen = [0.25, 0.37, 0.6], hor = [0.62, 0.55, 0.5], brilho = [1.5, 0.8, 0.34], horBaixo = [0.42, 0.37, 0.33], solo = [0.2, 0.175, 0.15];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const up = v.y, o = [0, 0, 0];
    if (up >= 0) { const k = Math.pow(up, 0.45), gl = Math.pow(Math.max(0, v.dot(dirSol)), 5) * (1 - 0.5 * up); for (let j = 0; j < 3; j++) o[j] = mistura(hor[j], zen[j], k) + brilho[j] * gl; }
    else { const k = Math.pow(-up, 0.5); for (let j = 0; j < 3; j++) o[j] = mistura(horBaixo[j], solo[j], k); }
    cor.set(o, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  const ceu = new THREE.Scene(); ceu.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false })));
  const pm = new THREE.PMREMGenerator(r); cena.environment = pm.fromScene(ceu, 0.02).texture; pm.dispose();
}

// ───────── chão, terreno e prédio ─────────
const tons = tonsDoChao(THREE, marca);
cena.add(criarChao(THREE, mapa, tons));
const predio = criarPredio(THREE, ficha), DIM = predio.dims;
const GIRO = -(+(ficha.predio || {}).giro_graus || 0) * RAD;        // giro_graus no plano do mapa (x leste → z sul); em three, rotação y de sinal trocado
const cg = Math.cos(GIRO), sg = Math.sin(GIRO), mundo = (x, y, z) => [x * cg + z * sg, y, -x * sg + z * cg];   // eixos do prédio → mundo
const TERR = { frente: +(ficha.terreno_m || {}).frente || DIM.W + 8, fundo: +(ficha.terreno_m || {}).fundo || DIM.D + 8 };
const lote = criarTerreno(THREE, TERR.frente, TERR.fundo, tons, new THREE.Color(COR.texto)); lote.rotation.y = GIRO; cena.add(lote);
predio.grupo.rotation.y = GIRO; predio.grupo.traverse(o => { if (o.isMesh) o.renderOrder = 10; }); cena.add(predio.grupo);

// módulos no tempo: cada um começa antes de o anterior assentar (ritmo de "andar por andar")
const NM = predio.quantos, DUR_TEL = 0.62, PASSO_AND = (T.obra1 - T.obra0 - DUR_TEL) / Math.max(1, NM - 1), DUR_AND = Math.min(0.62, PASSO_AND * 1.5);
const INI = Array.from({ length: NM }, (_, k) => k < NM - 1 ? T.obra0 + k * PASSO_AND : T.obra1 - DUR_TEL), DURM = INI.map((_, k) => k < NM - 1 ? DUR_AND : DUR_TEL);
const obra = t => predio.atualizar(INI.map((t0, k) => sai3((t - t0) / DURM[k])));

// sombra de contato (escurece o pé do prédio conforme ele sobe)
const contato = (() => {
  const cv = document.createElement('canvas'), n = 256, k = cv.getContext('2d'), fw = DIM.W + 2 * DIM.lado, fd = DIM.D + DIM.frente + DIM.fundo, sobra = 5, tw = fw + 2 * sobra, td = fd + 2 * sobra;
  cv.width = cv.height = n; k.fillStyle = '#000'; k.fillRect(0, 0, n, n); k.filter = `blur(${Math.round(n * sobra * 0.42 / tw)}px)`; k.fillStyle = '#fff';
  k.fillRect(n * sobra / tw, n * sobra / td, n * fw / tw, n * fd / td);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace;
  const g = new THREE.PlaneGeometry(tw, td); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: tex, transparent: true, depthWrite: false, opacity: 0 }));
  m.position.z = (DIM.frente - DIM.fundo) / 2; m.renderOrder = 20; lote.add(m); return m;
})();

// ───────── pino e impacto ─────────
const PINO = { R: 1.55, hC: 3.75, queda: 30 }; PINO.alt = PINO.hC + PINO.R;
const pino = new THREE.Group();
{
  const al = Math.asin(PINO.R / PINO.hC), perfil = [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.05, 0.03)];
  for (let i = 0; i <= 30; i++) { const f = -al + (Math.PI / 2 + al) * i / 30; perfil.push(new THREE.Vector2(Math.max(0.001, PINO.R * Math.cos(f)), PINO.hC + PINO.R * Math.sin(f))); }
  const corpo = new THREE.Mesh(new THREE.LatheGeometry(perfil, 64), new THREE.MeshStandardMaterial({ color: COR.destaque, roughness: 0.3, metalness: 0.38, envMapIntensity: 1.25 }));
  // "furo" escuro virado para o lado da câmera (sul-sudoeste, um pouco para cima)
  const az = 10 * RAD, el = 38 * RAD, d = [-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const furo = new THREE.Mesh(new THREE.SphereGeometry(PINO.R * 0.44, 32, 20), new THREE.MeshStandardMaterial({ color: COR.fundo, roughness: 0.35, metalness: 0.2 }));
  furo.position.set(d[0] * PINO.R * 0.66, PINO.hC + d[1] * PINO.R * 0.66, d[2] * PINO.R * 0.66);
  for (const m of [corpo, furo]) { m.castShadow = m.receiveShadow = true; m.renderOrder = 10; pino.add(m); }
  cena.add(pino);
}
const basico = (cor, ordem) => new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
const deitado = (geo, mat, ordem) => { geo.rotateX(-Math.PI / 2); const m = new THREE.Mesh(geo, mat); m.renderOrder = ordem; m.frustumCulled = false; lote.add(m); return m; };
const aneis = [deitado(new THREE.RingGeometry(0.85, 1, 96), basico(COR.destaque), 22), deitado(new THREE.RingGeometry(0.9, 1, 96), basico(COR.destaque), 22)];
const alvoChao = [deitado(new THREE.RingGeometry(1.0, 1.16, 64), basico(COR.texto), 21), deitado(new THREE.CircleGeometry(0.26, 32), basico(COR.texto), 21)];

// altura da ponta do pino e escalas, só em função de t
function pinoEm(t, alturaEixo) {
  if (t < T.pinoSurge) return { visivel: false, y: PINO.queda, s: 0, sy: 0 };
  const cai = entra2(trecho(t, T.pinoSurge + 0.02, T.pinoChao)), s = sai3((t - T.pinoSurge) / 0.16);
  const d = t - T.pinoChao, mola = d > 0 ? Math.exp(-d * 10) * Math.cos(d * 24) : 0;
  return { visivel: true, y: Math.max(PINO.queda * (1 - cai), alturaEixo), s: s * (1 + 0.1 * mola), sy: s * (1 - 0.2 * mola) };
}

// véu radial no chão: longe do terreno o mapa se dissolve na cor de fundo (o horizonte some sem linha)
const veu = (() => {
  const g = new THREE.PlaneGeometry(16000, 16000); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { cor: { value: new THREE.Color(COR.fundo).convertLinearToSRGB() }, r1: { value: 45 }, r2: { value: 172 } },
    vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 cor; uniform float r1; uniform float r2; varying vec2 vP; void main(){ float a = smoothstep(r1, r2, length(vP)); gl_FragColor = vec4(cor, a); }',
  }));
  m.renderOrder = 30; m.frustumCulled = false; cena.add(m); return m;
})();

// ───────── textos do quadro (2D) ─────────
const estilo = (hex, a) => new THREE.Color(hex).getStyle().replace('rgb(', 'rgba(').replace(')', `,${a})`);
const HUD = (() => {
  const maxW = L - 2 * 84, blocos = [];
  const larg = (txt, peso, tam) => { c.font = `${peso} ${tam}px "${FONTE}", sans-serif`; return c.measureText(txt).width; };
  // ajusta o tamanho para caber; se ficar pequeno demais, quebra em duas linhas
  const montar = (txt, peso, tam, minimo) => {
    if (!txt) return { linhas: [], tam, peso };
    let t = tam, w = larg(txt, peso, tam); if (w > maxW) t = Math.floor(tam * maxW / w);
    if (t >= minimo) return { linhas: [txt], tam: t, peso };
    const pal = txt.split(' '); let melhor = null;
    for (let i = 1; i < pal.length; i++) { const a = pal.slice(0, i).join(' '), b = pal.slice(i).join(' '), m = Math.max(larg(a, peso, tam), larg(b, peso, tam)); if (!melhor || m < melhor.m) melhor = { m, linhas: [a, b] }; }
    if (!melhor) return { linhas: [txt], tam: t, peso };
    return { linhas: melhor.linhas, tam: Math.max(Math.round(minimo * 0.8), Math.min(tam, Math.floor(tam * maxW / melhor.m))), peso };
  };
  const b1 = montar(TXT.linha1, 400, 58, 40), b2 = montar(TXT.linha2, 700, 74, 44), b3 = montar(TXT.nota, 400, 28, 22);
  b2.tam = Math.min(b2.tam, Math.round(b1.tam * 1.36) || b2.tam);
  let y = 0; const Y1 = 338, topo = Y1 - b1.tam * 0.8;      // y = linha de base corrente
  for (const [b, cor, t0, alfa, entre, extra] of [[b1, COR.texto, T.linha1, 1, 1.22, 0], [b2, COR.destaque, T.linha2, 1, 1.16, 0], [b3, COR.texto, T.nota, 0.82, 1.35, 16]])
    b.linhas.forEach((txt, i) => { y = blocos.length ? y + b.tam * entre + (i === 0 ? extra : 0) : Y1; blocos.push({ txt, y, tam: b.tam, peso: b.peso, cor, t0, alfa }); });
  return { blocos, topo, base: y + 14, credito: mapa.credito || '' };
})();
const gradTopo = c.createLinearGradient(0, 0, 0, 800); gradTopo.addColorStop(0, estilo(COR.fundo, 0.8)); gradTopo.addColorStop(0.3, estilo(COR.fundo, 0.64)); gradTopo.addColorStop(0.62, estilo(COR.fundo, 0.36)); gradTopo.addColorStop(1, estilo(COR.fundo, 0));
const gradBase = c.createLinearGradient(0, A - 120, 0, A); gradBase.addColorStop(0, estilo(COR.fundo, 0)); gradBase.addColorStop(1, estilo(COR.fundo, 0.62));
const vinheta = c.createRadialGradient(L / 2, A * 0.54, A * 0.3, L / 2, A * 0.54, A * 0.74); vinheta.addColorStop(0, 'rgba(0,0,0,0)'); vinheta.addColorStop(1, estilo(COR.fundo, 0.26));
function desenharTextos(t) {
  c.save();
  c.fillStyle = vinheta; c.fillRect(0, 0, L, A); c.fillStyle = gradTopo; c.fillRect(0, 0, L, 800); c.fillStyle = gradBase; c.fillRect(0, A - 120, L, 120);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.shadowColor = estilo(COR.fundo, 0.75); c.shadowBlur = 18; c.shadowOffsetY = 2;
  for (const b of HUD.blocos) {
    const a = sai3((t - b.t0) / 0.32); if (a <= 0) continue;
    c.globalAlpha = a * b.alfa; c.font = `${b.peso} ${b.tam}px "${FONTE}", sans-serif`; c.fillStyle = b.cor; c.fillText(b.txt, L / 2, b.y + (1 - a) * 24);
  }
  if (HUD.credito) { c.globalAlpha = 0.8; c.shadowBlur = 10; c.font = `500 23px "${FONTE}", sans-serif`; c.fillStyle = COR.texto; c.fillText(HUD.credito, L / 2, A - 44); }
  c.restore();
}

// ───────── câmera: um movimento só ─────────
const camAux = new THREE.PerspectiveCamera(FOV, L / A, 3, 9000), _v = new THREE.Vector3();
function porCamera(k, e) {
  const a = e.az * RAD, b = e.el * RAD;
  k.position.set(e.alvo.x - e.dist * Math.cos(b) * Math.sin(a), e.alvo.y + e.dist * Math.sin(b), e.alvo.z + e.dist * Math.cos(b) * Math.cos(a));
  k.up.set(0, 1, 0); k.lookAt(e.alvo); k.updateMatrixWorld(true);
}
const naTela = (k, p) => { _v.set(p[0], p[1], p[2]).applyMatrix4(k.matrixWorldInverse); const z = -_v.z; _v.applyMatrix4(k.projectionMatrix); return [(_v.x * 0.5 + 0.5) * L, (0.5 - _v.y * 0.5) * A, z]; };
// acha distância e alvo para que os pontos caibam (e fiquem centrados) no retângulo de tela
function enquadrar(az, el, pts, ret) {
  const e = { az, el, dist: 150, alvo: new THREE.Vector3() }, dir = new THREE.Vector3(), cima = new THREE.Vector3();
  for (const p of pts) e.alvo.add(_v.set(p[0], p[1], p[2])); e.alvo.multiplyScalar(1 / pts.length);
  for (let i = 0; i < 60; i++) {
    porCamera(camAux, e); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts) { const q = naTela(camAux, p); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const s = Math.max((x1 - x0) / (ret.x1 - ret.x0), (y1 - y0) / (ret.y1 - ret.y0)), mpp = 2 * e.dist * Math.tan(FOV * RAD / 2) / A;
    dir.setFromMatrixColumn(camAux.matrixWorld, 0); cima.setFromMatrixColumn(camAux.matrixWorld, 1);
    e.alvo.addScaledVector(dir, ((x0 + x1) / 2 - (ret.x0 + ret.x1) / 2) * mpp * 0.85).addScaledVector(cima, -((y0 + y1) / 2 - (ret.y0 + ret.y1) / 2) * mpp * 0.85);
    e.dist *= mistura(1, s, 0.85);
  }
  return e;
}
const cantosLote = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => mundo(a * TERR.frente / 2, 0, b * TERR.fundo / 2));
const caixaPino = (y, s = 1, sy = 1) => { const o = [], R = PINO.R * s; for (const h of [y, y + PINO.alt * sy]) for (const [a, b] of [[-R, -R], [R, -R], [R, R], [-R, R]]) o.push(mundo(a, h, b)); return o; };
const caixaPredio = h => predio.caixa(h).map(p => mundo(p[0], p[1], p[2]));
const CAM_INI = enquadrar(-20, 66, cantosLote, { x0: L * 0.27, x1: L * 0.73, y0: A * 0.36, y1: A * 0.7 });
const CAM_FIM = enquadrar(27, 21, [...caixaPredio(DIM.alturaTotal), ...caixaPino(DIM.alturaEixo)], { x0: 170, x1: L - 170, y0: HUD.base + 70, y1: 1440 });
// progresso 0→1: deriva mínima do começo ao fim + um único arranque/chegada suave (nunca para de vez, nunca volta)
const progresso = t => 0.05 * (t / DUR) + 0.95 * suave5(trecho(t, T.cam0, T.cam1));
function cameraEm(t, k) {
  const p = progresso(limita(t, 0, DUR));
  porCamera(k, { az: mistura(CAM_INI.az, CAM_FIM.az, p), el: mistura(CAM_INI.el, CAM_FIM.el, p), dist: Math.exp(mistura(Math.log(CAM_INI.dist), Math.log(CAM_FIM.dist), p)), alvo: _alvo.lerpVectors(CAM_INI.alvo, CAM_FIM.alvo, p) });
}
const _alvo = new THREE.Vector3();
sol.target.position.set(...(() => { const comp = (DIM.alturaEixo + PINO.alt) / Math.tan(SOL.el * RAD), h = Math.hypot(dirSol.x, dirSol.z); return [-dirSol.x / h * comp * 0.42, 0, -dirSol.z / h * comp * 0.42]; })());
{ const comp = (DIM.alturaEixo + PINO.alt) / Math.tan(SOL.el * RAD), meio = comp * 0.58 + Math.hypot(DIM.W, DIM.D) / 2 + 8, sc = sol.shadow.camera;
  sol.position.copy(sol.target.position).addScaledVector(dirSol, 320); sc.left = -meio; sc.right = meio; sc.top = meio; sc.bottom = -meio; sc.near = 20; sc.far = 700; sc.updateProjectionMatrix(); }

// ───────── letras no chão ─────────
const medir = medidor(FONTE);
// nome do prédio: no recuo da frente (entre a fachada e a testada), nunca debaixo do prédio nem do pino
const NOME = (() => {
  const txt = ficha.nome || '', m = medir(txt, 700), zFachada = DIM.D / 2 + DIM.frente, vao = TERR.fundo / 2 - zFachada;
  let em = TERR.frente * 0.8 / m.larg, zc;
  if (vao >= 2.6) { const cap = Math.min(em * m.cap, vao - 0.6 - 1.1); em = cap / m.cap; zc = zFachada + 0.6 + cap / 2; }   // 0,6 m da projeção da fachada, 1,1 m do tracejado
  else { em = Math.min(em, 2.7 / m.cap); zc = Math.max(TERR.fundo / 2, zFachada) + 1.0 + em * m.cap / 2; }     // sem recuo: escreve logo à frente do terreno
  const rot = criarRotulo(THREE, txt, { em, peso: 700, fonte: FONTE, cor: COR.texto, px: 240, aniso: ANISO, ordem: 25, brilho: 0.34 });
  rot.malha.position.set(0, 0, zc - rot.meioCap); lote.add(rot.malha);
  const [x, , z] = mundo(0, 0, zc), [dx, , dz] = mundo(1, 0, 0); return { ...rot, x, z, dx, dz };
})();
// 4 cantos (mundo) da caixa justa de um texto deitado
const cantosTexto = (o, folgaM = 0) => { const ux = o.dz, uz = -o.dx, w = o.larg / 2 + folgaM, h = o.alt / 2 + folgaM; return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => [o.x + o.dx * a + ux * b, 0, o.z + o.dz * a + uz * b]); };

// amostras do filme (câmera, casco do prédio e do pino na tela) para decidir, antes de desenhar, onde e quando cada nome de rua aparece
const PASSO = 1 / 60, NA = Math.round(DUR / PASSO) + 1, AREA = { x0: 40, x1: L - 40, y0: HUD.base + 18, y1: A - 104 };
const amostras = Array.from({ length: NA }, (_, i) => {
  const t = i * PASSO, k = camAux.clone(); cameraEm(t, k); const h = obra(t), pn = pinoEm(t, h.eixo);
  return { t, k, predio: h.topo > 0.05 ? casco(caixaPredio(h.topo).map(p => naTela(k, p))) : null, pino: pn.visivel && pn.s > 0.05 ? casco(caixaPino(pn.y, pn.s, pn.sy).map(p => naTela(k, p))) : null };
});
// motivo pelo qual o texto NÃO está limpo na amostra (ou '' se está): cortado, pequeno, de ponta-cabeça, coberto
function sujo(am, o, area, capMin, folgaPx) {
  const q = cantosTexto(o).map(p => naTela(am.k, p));
  for (const p of q) if (p[2] < 4 || p[0] < area.x0 || p[0] > area.x1 || p[1] < area.y0 || p[1] > area.y1) return 'cortado';
  const ux = o.dz, uz = -o.dx, a = naTela(am.k, [o.x - ux * o.cap / 2, 0, o.z - uz * o.cap / 2]), b = naTela(am.k, [o.x + ux * o.cap / 2, 0, o.z + uz * o.cap / 2]);
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) < capMin) return 'pequeno';
  const e = naTela(am.k, [o.x - o.dx * o.larg / 2, 0, o.z - o.dz * o.larg / 2]), d = naTela(am.k, [o.x + o.dx * o.larg / 2, 0, o.z + o.dz * o.larg / 2]), len = Math.hypot(d[0] - e[0], d[1] - e[1]);
  if ((d[0] - e[0]) / len < 0.2) return 'torto';
  if (am.predio && folga(q, am.predio) < folgaPx) return 'coberto pelo prédio';
  if (am.pino && folga(q, am.pino) < folgaPx) return 'coberto pelo pino';
  return '';
}
const ROTULOS = (() => {
  // dois corpos de letra: o maior é o preferido; o menor entra onde o maior não cabe inteiro no quadro
  const EMS = [2.4, 1.9], cands = EMS.flatMap(em => candidatosDeRua(mapa, medir, { em, raio: 260, passo: 3 })), m0 = medir('Hg'), poliLote = cantosLote.map(p => [p[0], p[2]]), poliNome = cantosTexto(NOME, 1).map(p => [p[0], p[2]]);
  for (const o of cands) {
    o.alt = (m0.sobe + m0.desce) * o.em; o.cap = m0.cap * o.em;
    o.limpo = amostras.map(am => !sujo(am, o, AREA, 19, 14));
    // janelas curtas demais viram piscada: descarta
    for (let i = 0; i < NA;) { if (!o.limpo[i]) { i++; continue; } let j = i; while (j < NA && o.limpo[j]) j++; if ((j - i) * PASSO < 0.95 && !(i === 0 && (j - i) * PASSO > 0.6)) for (let k = i; k < j; k++) o.limpo[k] = false; i = j; }
    o.nota = 0; for (let i = 0; i < NA; i++) if (o.limpo[i]) o.nota += PASSO * (amostras[i].t >= 3.5 ? 1.6 : amostras[i].t <= 1 ? 1.3 : 1);
    o.nota = o.nota * Math.sqrt(o.em / EMS[0]) - Math.hypot(o.x, o.z) * 0.0015;
  }
  const escolhidos = [];
  for (const o of cands.filter(o => o.nota > 0.75).sort((a, b) => b.nota - a.nota)) {
    if (escolhidos.length >= 9) break;
    const pol = cantosTexto(o, 1.2).map(p => [p[0], p[2]]);
    if (folga(pol, poliLote) < 1 || folga(pol, poliNome) < 1) continue;
    // dois nomes só brigam se aparecem ao mesmo tempo (com 0,5 s de respiro): mesma rua perto demais ou um em cima do outro
    const junto = e => { for (let i = 0; i < NA; i++) if (o.limpo[i]) for (let j = Math.max(0, i - 30); j <= Math.min(NA - 1, i + 30); j++) if (e.limpo[j]) return true; return false; };
    if (escolhidos.some(e => ((e.rua === o.rua && Math.hypot(e.x - o.x, e.z - o.z) < 130) || folga(pol, e.pol) < 2) && junto(e))) continue;
    o.pol = pol; escolhidos.push(o);
  }
  for (const o of escolhidos) {
    const rot = criarRotulo(THREE, o.texto, { em: o.em, peso: 600, fonte: FONTE, cor: COR.texto, px: 128, aniso: ANISO, ordem: 24, brilho: 0.26 });
    rot.malha.position.set(o.x, 0, o.z); rot.malha.rotation.y = -Math.atan2(o.dz, o.dx); cena.add(rot.malha);
    o.malha = rot.malha; o.mat = rot.mat; o.opacidade = trilhaDeOpacidade(o.limpo, PASSO, 0.3);
  }
  return escolhidos;
})();

// conferência das regras de texto em todas as amostras; só fala se achar problema
const CONFERE = (() => {
  const prob = [], visto = new Set(), diz = (t, s) => { if (!visto.has(s)) { visto.add(s); prob.push(`${t.toFixed(2)} s: ${s}`); } };
  let folgaTopo = 1e9;
  for (const am of amostras) {
    for (const [nome, pol] of [['prédio', am.predio], ['pino', am.pino]]) if (pol) { const y = Math.min(...pol.map(p => p[1])); folgaTopo = Math.min(folgaTopo, y - HUD.base); if (y < HUD.base + 12) diz(am.t, `${nome} encosta nos textos de cima`); }
    const s = sujo(am, NOME, { x0: 36, x1: L - 36, y0: HUD.base + 8, y1: A - 96 }, 16, 6); if (s) diz(am.t, `nome no chão ${s}`);
  }
  return { prob, folgaTopo };
})();
if (CONFERE.prob.length) console.warn('conferência de texto:\n' + CONFERE.prob.join('\n'));

// ───────── o quadro do instante t ─────────
function atualizar(t) {
  cameraEm(t, cam);
  const h = obra(t), pn = pinoEm(t, h.eixo);
  pino.visible = pn.visivel; pino.position.set(0, pn.y, 0); pino.scale.set(pn.s, pn.sy, pn.s);
  contato.material.opacity = 0.5 * suave(h.topo / 7);
  // anéis de impacto e marca de pouso
  const d = t - T.pinoChao;
  [[0, 0.8, 1.2, 15, 0.85], [0.1, 0.62, 0.8, 9, 0.5]].forEach(([atraso, dur, r0, r1, a0], i) => {
    const u = trecho(d, atraso, atraso + dur), m = aneis[i]; m.visible = d > atraso && u < 1; m.scale.setScalar(mistura(r0, r1, sai3(u))); m.material.opacity = a0 * (1 - u) * (1 - u);
  });
  const am = 0.9 * (1 - suave(trecho(t, T.pinoChao - 0.1, T.pinoChao + 0.12))); for (const m of alvoChao) { m.visible = am > 0.002; m.material.opacity = am; }
  for (const o of ROTULOS) { const a = o.opacidade(t); o.malha.visible = a > 0.003; o.mat.opacity = a * 0.74; }   // rua fala mais baixo que o nome do prédio
}
function quadro(t) {
  t = limita(+t || 0, 0, DUR); atualizar(t); r.render(cena, cam);
  c.globalAlpha = 1; c.drawImage(r.domElement, 0, 0, L, A); desenharTextos(t);
}
window.FILME = {
  duracao: DUR, fps: FPS,
  async foto(t, q = 0.95) { quadro(t); return tela.toDataURL('image/jpeg', q); },
  conferencia: () => ({ ...CONFERE, rotulos: ROTULOS.map(o => ({ texto: o.texto, em: o.em, x: +o.x.toFixed(1), z: +o.z.toFixed(1), nota: +o.nota.toFixed(2), de: +(o.limpo.indexOf(true) * PASSO).toFixed(2), ate: +(o.limpo.lastIndexOf(true) * PASSO).toFixed(2) })), cam: [CAM_INI, CAM_FIM].map(e => ({ az: e.az, el: e.el, dist: +e.dist.toFixed(1), alvo: e.alvo.toArray().map(v => +v.toFixed(1)) })), hud: { topo: HUD.topo, base: HUD.base, blocos: HUD.blocos.map(b => [b.txt, b.tam, Math.round(b.y)]) } }),
};
quadro(0);
window.PRONTO = true;
