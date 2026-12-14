// Maquete no mapa: 5 s, 1080×1920. Tudo do prédio, textos e cores vem de ficha.json; o mapa, de dados/mapa.json.
// O quadro é função pura de t. Cada quadro é a média de AMOSTRAS imagens com sol, céu, lente e
// instante levemente deslocados (sequências fixas): dá sombra macia, oclusão do céu, foco e borrão reais.
import * as THREE from 'three';
const L = 1080, A = 1920, FPS = 30, AMOSTRAS = +(new URLSearchParams(location.search).get('n') || 72);
const ficha = await (await fetch('ficha.json')).json(), mapa = await (await fetch('dados/mapa.json')).json();
const P = ficha.predio, M = ficha.marca, C = P.cores, FONTE = M.fonte || 'Sora';
for (const p of [300, 400, 600, 700]) await document.fonts.load(`${p} 80px ${FONTE}`, 'Aç21');

// ───────── utilidades
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180;
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const fase = (t, a, b) => lim((t - a) / (b - a));
const suave = x => x * x * x * (x * (6 * x - 15) + 10), sai = x => 1 - (1 - x) ** 3, vaiVem = x => x * x * (3 - 2 * x);
const mola = (x, s = 1.2) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const semente = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const cor = h => new THREE.Color(h), tom = (h, k, outra = '#000000') => '#' + cor(h).lerp(cor(outra), k).getHexString();
const tela2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// ───────── renderizador
const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
r.setSize(L, A, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.localClippingEnabled = true; r.toneMapping = THREE.NoToneMapping;
r.getContext().getExtension('EXT_float_blend');
const ANI = r.capabilities.getMaxAnisotropy();
const [tela, c] = tela2d(L, A); document.body.append(tela);
const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, L / A, 8, 2500), FUNDO = cor(M.fundo);
cena.background = FUNDO; cena.fog = new THREE.Fog(FUNDO, 100, 400);
const textura = (cv, srgb = true, rep = false) => { const x = new THREE.CanvasTexture(cv); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = ANI; if (rep) x.wrapS = x.wrapT = THREE.RepeatWrapping; return x; };

// ───────── luz: sol baixo de sudoeste + céu amostrado + reflexo
const SOL = V3(-0.66, 0.60, 0.74).normalize(), ALCANCE = Math.max(34, P.terreo.altura_m + P.andares * P.altura_andar_m + P.telhado.altura_m + 16);
const luz = (cor_, int, res) => {
  const l = new THREE.DirectionalLight(cor_, int), s = l.shadow; l.castShadow = true; s.mapSize.set(res, res);
  Object.assign(s.camera, { left: -ALCANCE, right: ALCANCE, top: ALCANCE, bottom: -ALCANCE, near: 10, far: 420 }); s.bias = -0.0004; s.normalBias = 0.05; s.radius = 1; cena.add(l, l.target); l.target.position.set(4, 5, -3); return l;
};
const sol = luz('#ffcf98', 5.0, 4096), ceu = luz('#b9cbe8', 2.4, 2048);
cena.add(new THREE.HemisphereLight('#aebfd8', '#a88e72', 0.6));
{
  const e = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { s: { value: SOL } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;uniform vec3 s;void main(){vec3 n=normalize(d);float k=max(dot(normalize(n*vec3(1.,.4,1.)),normalize(s*vec3(1.,.4,1.))),0.);vec3 h=mix(vec3(.42,.46,.58),vec3(1.9,1.05,.5),k*k);vec3 c=mix(h,vec3(.16,.26,.46),smoothstep(0.,.7,n.y));c=mix(c,vec3(.16,.13,.11),smoothstep(.02,-.08,n.y));c+=vec3(7.,4.6,2.6)*pow(max(dot(n,s),0.),40.);gl_FragColor=vec4(c,1.);}' });
  e.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), m)); const g = new THREE.PMREMGenerator(r); cena.environment = g.fromScene(e, 0.01).texture; cena.environmentIntensity = 0.38;
}

// ───────── mapa: nomes de rua seguem o traçado
const TAM_RUA = 3.7;
const tracados = (() => { // junta os trechos de mesmo nome
  const por = {}; for (const u of mapa.ruas) if (u.nome) (por[u.nome] ??= []).push(u.pontos.map(p => [...p]));
  const perto = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5, fim = []; 
  for (const nome in por) { const s = por[nome]; while (s.length) { let a = s.shift(), mudou = true; while (mudou) { mudou = false; for (let i = 0; i < s.length; i++) { let b = s[i]; const A0 = a[0], A1 = a.at(-1);
    if (perto(A1, b.at(-1)) || perto(A0, b[0])) b = [...b].reverse();
    if (perto(A1, b[0])) a = [...a, ...b.slice(1)]; else if (perto(A0, b.at(-1))) a = [...b.slice(0, -1), ...a]; else continue;
    s.splice(i, 1); mudou = true; break; } } fim.push({ nome, pontos: a }); } }
  return fim;
})();
const aoLongo = pts => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { total: s.at(-1), em(d) { let i = 1; while (i < s.length - 1 && s[i] < d) i++; const k = (d - s[i - 1]) / (s[i] - s[i - 1] || 1), a = pts[i - 1], b = pts[i]; return [mix(a[0], b[0], k), mix(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])]; } }; };
const nomes = (() => {
  const [, m] = tela2d(8, 8); m.font = `600 100px ${FONTE}`; const postos = [], saida = [];
  const todos = mapa.ruas.filter(u => u.tipo !== 'footway');
  const cand = []; for (const u of tracados) { const w = m.measureText(u.nome).width / 100 * TAM_RUA * 1.04, l = aoLongo(u.pontos); for (let d = w / 2 + 2; d < l.total - w / 2 - 2; d += 4) { const [x, z, a] = l.em(d), q = Math.hypot(x, z); if (q > 900) continue;
    const giro = Math.abs(Math.sin(l.em(d - w / 2)[2] - a)) + Math.abs(Math.sin(l.em(d + w / 2)[2] - a)); if (giro > 0.5) continue;
    let cruza = 0; for (const o of todos) if (o.nome !== u.nome) for (const p of [o.pontos[0], o.pontos.at(-1)]) { for (const f of [-0.4, -0.2, 0, 0.2, 0.4]) { const e = l.em(d + f * w); if (Math.hypot(p[0] - e[0], p[1] - e[1]) < 8) cruza++; } }
    cand.push({ u, l, d, w, x, z, a, nota: q + cruza * 14 + giro * 30 }); } }
  cand.sort((a, b) => a.nota - b.nota);
  for (const k of cand) { const pts = [-0.5, -0.25, 0, 0.25, 0.5].map(f => k.l.em(k.d + f * k.w)); if (postos.some(o => (o.nome === k.u.nome && Math.hypot(o.x - k.x, o.z - k.z) < 150) || o.pts.some(p => pts.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 9)))) continue; postos.push({ nome: k.u.nome, x: k.x, z: k.z, pts }); saida.push(k); }
  return saida;
})();
function desenhaMapa(lado, px) {
  const [cv, g] = tela2d(px, px), e = px / lado; g.fillStyle = M.chao; g.fillRect(0, 0, px, px);
  const rnd = semente(7); g.setTransform(e, 0, 0, e, px / 2, px / 2); g.lineJoin = g.lineCap = 'round';
  const linha = (p, dx = 0, dz = 0) => { g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x + dx, z + dz)); };
  for (const l of mapa.lugares) if (l.contorno) { linha(l.contorno); g.closePath(); g.fillStyle = l.tipo === 'park' ? tom(M.chao, 0.42, '#5f7344') : tom(M.chao, 0.16, '#ffffff'); g.fill(); g.strokeStyle = tom(M.chao, 0.2, '#ffffff'); g.lineWidth = 0.5; g.stroke(); }
  const via = mapa.ruas.filter(u => u.tipo !== 'footway');
  for (const u of mapa.ruas) if (u.tipo === 'footway') { linha(u.pontos); g.strokeStyle = tom(M.chao, 0.14, '#ffffff'); g.lineWidth = 1.6; g.stroke(); }
  for (const u of via) { linha(u.pontos); g.strokeStyle = tom(M.chao, 0.22, '#ffffff'); g.lineWidth = u.largura + 1.5; g.stroke(); } // meio-fio
  for (const u of via) { linha(u.pontos); g.strokeStyle = tom(M.chao, 0.82); g.lineWidth = u.largura; g.stroke(); } // sombra do degrau
  for (const u of via) { linha(u.pontos, 0.28, -0.3); g.strokeStyle = tom(M.chao, 0.6, '#0c1016'); g.lineWidth = u.largura - 0.55; g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const k of nomes) { // letra por letra, sobre o eixo da rua
    let inv = Math.cos(k.a) < 0.25; if (Math.abs(Math.cos(k.a)) < 0.25) inv = Math.sin(k.a) > 0; // ruas quase verticais: lê-se subindo
    g.font = `600 ${TAM_RUA}px ${FONTE}`; const F = 100; g.save(); g.font = `600 ${F}px ${FONTE}`; const W = g.measureText(k.u.nome).width; g.fillStyle = tom(M.chao, 0.74, '#ffffff');
    for (let i = 0; i < k.u.nome.length; i++) { const ch = k.u.nome[i], meio = g.measureText(k.u.nome.slice(0, i + 1)).width - g.measureText(ch).width / 2 - W / 2, s = meio / F * TAM_RUA * 1.04;
      const [x, z] = k.l.em(k.d + (inv ? -s : s)), b = k.l.em(k.d + (inv ? -s : s) - 4)[2], f = k.l.em(k.d + (inv ? -s : s) + 4)[2], a = Math.atan2(Math.sin(b) + Math.sin(f), Math.cos(b) + Math.cos(f));
      g.save(); g.translate(x, z); g.rotate(a + (inv ? Math.PI : 0)); g.scale(TAM_RUA / F, TAM_RUA / F); g.fillText(ch, 0, 4); g.restore(); }
    g.restore(); }
  for (const l of mapa.lugares) if (l.tipo === 'park') { const xs = l.contorno.map(p => p[0]), zs = l.contorno.map(p => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...zs) - Math.min(...zs), F = 100;
    g.save(); g.translate(...l.centro); if (h > w * 1.6) g.rotate(-Math.PI / 2); g.font = `400 ${F}px ${FONTE}`; const k = Math.min(3.6, Math.max(w, h) * 0.8 / (g.measureText(l.nome).width / F)) / F; g.scale(k, k); g.fillStyle = tom(M.chao, 0.6, '#eef3d8'); g.fillText(l.nome, 0, 0); g.restore(); }
  g.setTransform(1, 0, 0, 1, 0, 0); // grão leve de papel
  const [gr, gg] = tela2d(256, 256), im = gg.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = rnd() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 13; } gg.putImageData(im, 0, 0); g.fillStyle = g.createPattern(gr, 'repeat'); g.fillRect(0, 0, px, px);
  return textura(cv);
}
const PX = Math.min(8192, r.capabilities.maxTextureSize);
for (const [lado, y] of [[2600, -0.05], [300, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(lado, lado), new THREE.MeshStandardMaterial({ map: desenhaMapa(lado, PX), roughness: 0.93, envMapIntensity: 0.5 })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; cena.add(m); }

// ───────── construtor: junta caixas por material, com quina arredondada e uv em metros
const [cvMad, gm] = tela2d(512, 512); { const q = semente(3); gm.fillStyle = '#fff'; gm.fillRect(0, 0, 512, 512); for (let i = 0; i < 520; i++) { const x = q() * 512, a = 0.04 + q() * 0.16; gm.strokeStyle = `rgba(${q() < 0.5 ? '40,20,10' : '120,80,50'},${a})`; gm.lineWidth = 0.6 + q() * 2.4; gm.beginPath(); gm.moveTo(x, -5); gm.bezierCurveTo(x + q() * 10 - 5, 170, x + q() * 10 - 5, 340, x, 517); gm.stroke(); } }
const [cvReb, gb] = tela2d(512, 512); { const q = semente(5), im = gb.createImageData(512, 512); for (let i = 0; i < im.data.length; i += 4) { const v = 226 + q() * 29; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } gb.putImageData(im, 0, 0); }
const texMad = textura(cvMad, true, true), texReb = textura(cvReb, true, true);
const std = o => new THREE.MeshStandardMaterial({ envMapIntensity: 1, ...o });
const MAT = {
  parede: std({ color: C.parede, roughness: 0.88, map: texReb }), estrutura: std({ color: C.estrutura, roughness: 0.75, map: texReb }), madeira: std({ color: tom(C.madeira, 0.12, '#ffffff'), roughness: 0.55, map: texMad }),
  telhado: std({ color: C.telhado, roughness: 0.62, metalness: 0 }), metal: std({ color: C.telhado, roughness: 0.4, metalness: 0.4 }),
  vidro: std({ color: tom(C.vidro, 0.25, '#9fc0d0'), roughness: 0.07, metalness: 0.35, envMapIntensity: 3.2 }), aceso: std({ color: tom(C.vidro, 0.35, '#c98a4a'), roughness: 0.12, metalness: 0.2, emissive: '#ffb765', emissiveIntensity: 0.42, envMapIntensity: 1.5 }),
  vitrine: std({ color: C.vidro, roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.34, envMapIntensity: 2.4, depthWrite: false }), interior: std({ color: '#d9b98c', roughness: 0.9, emissive: '#ffb469', emissiveIntensity: 0.55 }),
  base: std({ color: tom(C.estrutura, 0.28), roughness: 0.9, map: texReb }),
};
function caixaRed(w, h, d, q) { const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, v = V3(), i = V3(); q = Math.min(q, w / 2.01, h / 2.01, d / 2.01);
  for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const f = (a, s) => Math.abs(a) > s * 0.4 ? Math.sign(a) * s / 2 : Math.sign(a) * (s / 2 - q), fx = f(v.x, w), fy = f(v.y, h), fz = f(v.z, d);
    i.set(lim(fx, -(w / 2 - q), w / 2 - q), lim(fy, -(h / 2 - q), h / 2 - q), lim(fz, -(d / 2 - q), d / 2 - q)); v.set(fx, fy, fz).sub(i).normalize(); n.setXYZ(k, v.x, v.y, v.z); p.setXYZ(k, i.x + v.x * q, i.y + v.y * q, i.z + v.z * q); } return g; }
class Obra {
  constructor() { this.l = {}; this.m = new THREE.Matrix4(); }
  geo(mat, g, m) { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); g.applyMatrix4(this.m); (this.l[mat] ??= []).push(g); return this; }
  // x, z = centro; y = base
  cx(mat, x, y, z, w, h, d, q = 0.03) { return this.geo(mat, q ? caixaRed(w, h, d, q) : new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeTranslation(x, y + h / 2, z)); }
  fecha(corta) { const gr = new THREE.Group(); for (const k in this.l) { const gs = this.l[k], n = gs.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
    for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
    for (let i = 0; i < n; i++) { const [x, y, z] = pos.subarray(i * 3), a = Math.abs(nor[i * 3]), b = Math.abs(nor[i * 3 + 1]), d = Math.abs(nor[i * 3 + 2]), e = 0.5; const q = b > a && b > d ? [z, x] : a > d ? [z, y] : [x, y]; uv[i * 2] = q[0] * e; uv[i * 2 + 1] = q[1] * e; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    let mt = MAT[k]; if (corta) { mt = mt.clone(); mt.clippingPlanes = [corta]; mt.clipShadows = true; }
    const me = new THREE.Mesh(g, mt); me.castShadow = k !== 'vitrine'; me.receiveShadow = true; gr.add(me); } return gr; }
}
// parede com vãos: extrusão furada; origem no centro da face externa, +z para fora
const paredeFurada = (w, h, vaos, e = 0.28) => { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(p => new THREE.Vector2(...p))); for (const v of vaos) s.holes.push(new THREE.Path([[v.x - v.w / 2, v.y], [v.x - v.w / 2, v.y + v.h], [v.x + v.w / 2, v.y + v.h], [v.x + v.w / 2, v.y]].map(p => new THREE.Vector2(...p)))); const g = new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: false }); g.translate(0, 0, -e); return g; };

// ───────── prédio
const W = P.frente_m, D = P.fundo_m, HT = P.terreo.altura_m, HA = P.altura_andar_m, NA = P.andares, HR = P.telhado.altura_m, BE = P.telhado.beiral_m, LAJE = 0.32, sorte = semente(21);
const PROF_SAC = P.sacadas ? 1.25 : 0, MARQ = 1.0;
const predio = new THREE.Group(); predio.rotation.y = -P.giro_graus * RAD; cena.add(predio); // giro da ficha = sentido horário visto de cima
const faces = [[0, D / 2, W, P.janelas_por_andar_frente, true], [Math.PI / 2, W / 2, D, P.janelas_por_andar_lado], [Math.PI, D / 2, W, P.janelas_por_andar_frente], [-Math.PI / 2, W / 2, D, P.janelas_por_andar_lado]];
const mFace = (ang, dist) => new THREE.Matrix4().makeRotationY(ang).multiply(new THREE.Matrix4().makeTranslation(0, 0, dist));
function janela(o, v) { // caixilho, vidro e montante dentro do vão
  const z = -0.16, f = 0.08, luzes = sorte() < 0.3;
  o.cx(luzes ? 'aceso' : 'vidro', v.x, v.y, z - 0.06, v.w, v.h, 0.03, 0);
  o.cx('madeira', v.x, v.y, z, v.w, f, 0.12, 0).cx('madeira', v.x, v.y + v.h - f, z, v.w, f, 0.12, 0);
  for (const x of [-v.w / 2 + f / 2, 0, v.w / 2 - f / 2]) o.cx('madeira', v.x + x, v.y, z, f, v.h, 0.12, 0);
}
function andar() {
  const plano = new THREE.Plane(V3(0, 1, 0), 0), o = new Obra(), s = new Obra(), h = HA - LAJE;
  o.cx('estrutura', 0, h, 0, W + 0.3, LAJE, D + 0.3, 0.05);
  for (const [ang, dist, larg, n, frente] of faces) { o.m = mFace(ang, dist);
    const porta = frente && P.sacadas, vao = (larg - 1.2) / Math.max(1, n), w = Math.min(vao * 0.56, porta ? 2.3 : 1.9), vaos = Array.from({ length: n }, (_, i) => ({ x: -(larg - 1.2) / 2 + vao * (i + 0.5), y: porta ? 0.06 : h * 0.32, w, h: porta ? h * 0.86 : h * 0.54 }));
    const lateral = ang % Math.PI !== 0, lw = lateral ? larg - 0.56 : larg; o.geo('parede', paredeFurada(lw, h, vaos));
    for (const v of vaos) { janela(o, v); if (!porta) o.cx('estrutura', v.x, v.y - 0.1, 0.02, v.w + 0.24, 0.1, 0.3, 0.02);
      const pw = Math.min((vao - w) * 0.8, w * 0.5), px = v.x + v.w / 2 + pw / 2 + 0.03; // folha de brise ao lado do vão
      if (pw > 0.25) { o.cx('madeira', px, v.y, 0.05, pw, 0.07, 0.08, 0).cx('madeira', px, v.y + v.h - 0.07, 0.05, pw, 0.07, 0.08, 0); for (const k of [-1, 1]) o.cx('madeira', px + k * (pw / 2 - 0.035), v.y, 0.05, 0.07, v.h, 0.08, 0); const q = Math.round(v.h / 0.15); for (let i = 1; i < q; i++) o.cx('madeira', px, v.y + i * v.h / q - 0.04, 0.045, pw - 0.1, 0.085, 0.045, 0); }
    }
    if (porta) for (const v of vaos) { // sacada: laje, guarda-corpo e corrimão
      const b = vao * 0.9, p = PROF_SAC, x = v.x + (vao - w) * 0.12; s.cx('estrutura', x, -0.16, p / 2, b, 0.2, p, 0.04);
      s.cx('madeira', x, 0.98, p - 0.06, b, 0.08, 0.1, 0.02); for (const k of [-1, 1]) s.cx('madeira', x + k * (b / 2 - 0.05), 0.98, p / 2, 0.1, 0.08, p, 0.02);
      const q = Math.round(b / 0.16); for (let i = 0; i <= q; i++) s.cx('metal', x - b / 2 + 0.05 + i * (b - 0.1) / q, 0.04, p - 0.06, 0.035, 0.95, 0.035, 0); const u = Math.round(p / 0.16); for (const k of [-1, 1]) for (let i = 1; i < u; i++) s.cx('metal', x + k * (b / 2 - 0.05), 0.04, i * p / u, 0.035, 0.95, 0.035, 0); }
  }
  o.m.identity(); for (const x of [-1, 1]) for (const z of [-1, 1]) o.cx('estrutura', x * (W / 2 - 0.2), 0, z * (D / 2 - 0.2), 0.52, h, 0.52, 0.03);
  const g = new THREE.Group(), corpo = o.fecha(plano), sac = s.fecha(); sac.position.z = D / 2; g.add(corpo, sac); g.userData = { plano, corpo, sac }; predio.add(g); return g;
}
function terreo() {
  const o = new Obra(), h = HT - LAJE, vit = /vitrine|loja/i.test(P.terreo.tipo);
  o.cx('estrutura', 0, h, 0, W + 0.3, LAJE, D + 0.3, 0.05);
  if (vit) { o.cx('interior', 0, 0.02, -0.4, W - 3.6, h - 0.05, D - 4, 0).cx('madeira', 0, 0.01, 0, W - 0.6, 0.15, D - 0.6, 0);
    const fz = D / 2 - 2.4, nr = Math.round((W - 3.6) / 0.5); for (let i = 0; i <= nr; i++) o.cx('madeira', -(W - 3.6) / 2 + i * (W - 3.6) / nr, 0.1, fz + 0.04, 0.09, h - 0.2, 0.1, 0); // ripado ao fundo da loja
    for (let i = 0; i < 7; i++) { const x = -(W - 4) / 2 + i * (W - 4) / 6, a = 0.55 + sorte() * 0.6; o.cx('estrutura', x, 0.1, fz + 1.1, 0.9, a, 0.6, 0.04).cx(i % 2 ? 'madeira' : 'metal', x, 0.1 + a, fz + 1.1, 0.34, 0.5, 0.3, 0.06); } }
  for (const [ang, dist, larg, n, frente] of faces) { o.m = mFace(ang, dist); const q = Math.max(2, frente || ang === Math.PI ? n : n + 1), vao = (larg - 0.6) / q;
    if (vit && ang !== Math.PI) { o.cx('vitrine', 0, 0.3, -0.35, larg - 0.6, h - 0.3, 0.04, 0).cx('estrutura', 0, 0, -0.3, larg - 0.4, 0.3, 0.3, 0.03);
      for (let i = 0; i <= q; i++) { const x = -(larg - 0.6) / 2 + i * vao; if (i && i < q) o.cx('estrutura', x, 0, -0.22, 0.34, h, 0.44, 0.03); if (i < q) o.cx('metal', x + vao / 2, 0.3, -0.32, 0.06, h - 0.3, 0.1, 0); }
      o.cx('metal', 0, h * 0.74, -0.32, larg - 0.6, 0.07, 0.1, 0);
      if (frente) { const x = -(larg - 0.6) / 2 + vao * (Math.floor(q / 2) + 0.5); o.cx('madeira', x, 0, -0.26, vao * 0.52, h * 0.74, 0.16, 0.03).cx('metal', x + vao * 0.17, h * 0.28, -0.15, 0.05, 0.7, 0.06, 0); } }
    else { const vaos = Array.from({ length: n }, (_, i) => ({ x: -(larg - 1.2) / 2 + (larg - 1.2) / n * (i + 0.5), y: h * 0.3, w: (larg - 1.2) / n * 0.5, h: h * 0.5 })); o.geo('parede', paredeFurada(ang % Math.PI ? larg - 0.56 : larg, h, vaos)); vaos.forEach(v => janela(o, v)); } }
  o.m.identity(); for (const x of [-1, 1]) for (const z of [-1, 1]) o.cx('estrutura', x * (W / 2 - 0.2), 0, z * (D / 2 - 0.2), 0.56, h, 0.56, 0.03);
  const g = new THREE.Group(); g.add(o.fecha()); const s = new Obra(); s.cx('madeira', 0, h - 0.34, MARQ / 2, W + 0.5, 0.26, MARQ + 0.3, 0.04); const mq = s.fecha(); mq.position.z = D / 2; g.add(mq); g.userData = { marquise: mq }; predio.add(g); return g;
}
function telhado() {
  const o = new Obra(), tipo = P.telhado.tipo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), g = new THREE.Group(), e = 0.26;
  if (/plano|laje|platibanda/.test(tipo)) { const a = Math.max(0.5, HR); for (const [ang, dist, l] of faces) { o.m = mFace(ang, dist); o.cx('estrutura', 0, 0, -0.1, l + 0.3, a, 0.3, 0.04); } o.m.identity(); o.cx('telhado', 0, 0, 0, W - 0.4, 0.12, D - 0.4, 0); }
  else { // cumeeira no sentido maior; quatro águas recua as pontas
    const eixoX = W >= D, a = eixoX ? W : D, b = eixoX ? D : W, A2 = a / 2 + BE, B2 = b / 2 + BE, quatro = /quatro/.test(tipo), rec = quatro ? Math.min(B2, A2 - 0.4) : 0, Hc = HR - e, R0 = new THREE.Matrix4(); if (!eixoX) R0.makeRotationY(Math.PI / 2); o.m.copy(R0);
    const placa = (pts, mat) => { // polígono convexo inclinado com espessura e
      const n = V3().subVectors(pts[1], pts[0]).cross(V3().subVectors(pts[2], pts[0])).normalize(), t = [], pos = [], cima = pts.map(p => p.clone().add(V3(0, e, 0))); for (let i = 1; i < pts.length - 1; i++) t.push(cima[0], cima[i], cima[i + 1], pts[0], pts[i + 1], pts[i]);
      for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; t.push(pts[i], pts[j], cima[j], pts[i], cima[j], cima[i]); } t.forEach(p => pos.push(p.x, p.y, p.z)); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.computeVertexNormals(); o.geo(mat, q); return n; };
    const c1 = V3(-A2 + rec, Hc, 0), c2 = V3(A2 - rec, Hc, 0), q = [V3(-A2, 0, B2), V3(A2, 0, B2), V3(A2, 0, -B2), V3(-A2, 0, -B2)];
    placa([q[0], q[1], c2, c1], 'telhado'); placa([q[2], q[3], c1, c2], 'telhado'); if (quatro) { placa([q[1], q[2], c2], 'telhado'); placa([q[3], q[0], c1], 'telhado'); }
    const inc = Math.atan2(Hc, B2), comp = Math.hypot(Hc, B2), nr = Math.round(2 * A2 / 0.62); // nervuras da telha metálica
    for (let i = 0; i <= nr; i++) { const x = -A2 + 0.06 + i * (2 * A2 - 0.12) / nr, f = quatro ? lim((A2 - Math.abs(x)) / rec) : 1, l = comp * f; if (l < 0.3) continue; for (const s of [1, -1]) { const m = new THREE.Matrix4().makeTranslation(x, e + Hc * f / 2, s * (B2 - B2 * f / 2)).multiply(new THREE.Matrix4().makeRotationX(s * inc)); o.geo('telhado', new THREE.BoxGeometry(0.06, 0.12, l), m); } }
    o.cx('metal', 0, HR - 0.1, 0, 2 * (A2 - rec) + 0.06, 0.2, 0.42, 0.05);
    for (const s of [1, -1]) o.cx('madeira', 0, -0.05, s * (B2 + 0.03), 2 * A2, 0.3, 0.12, 0.02); // testeira
    if (!quatro) { const hi = Hc * (b / 2) / B2, y0 = Hc * BE / B2, meia = b / 2 - 0.05;
      for (const s of [1, -1]) { const m = new THREE.Matrix4().makeRotationY(s * Math.PI / 2); m.setPosition(s * (a / 2 - 0.02), 0, 0); const sh = new THREE.Shape([[-meia, 0], [meia, 0], [meia, y0], [0, Hc], [-meia, y0]].map(p => new THREE.Vector2(...p))); const ge = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false }); ge.translate(0, 0, -0.25); o.geo('parede', ge, m);
        o.m.copy(R0).multiply(m); const lw = b * 0.3, nl = Math.round(lw / 0.2); o.cx('metal', 0, hi * 0.1, 0.02, lw + 0.1, 0.1, 0.1, 0); for (let i = 0; i <= nl; i++) { const x = -lw / 2 + i * lw / nl, alt = (y0 + (Hc - y0) * (1 - Math.abs(x) / meia)) * 0.8 - hi * 0.1; o.cx('madeira', x, hi * 0.1, 0.06, 0.1, alt, 0.12, 0); } // ripado do oitão
        o.m.copy(R0);
        for (const k of [1, -1]) { const t = new THREE.Matrix4().makeTranslation(s * (A2 + 0.03), Hc / 2 + 0.1, k * B2 / 2).multiply(new THREE.Matrix4().makeRotationX(k * inc)); o.geo('madeira', caixaRed(0.1, 0.34, comp + 0.1, 0.02), t); } } }
  }
  g.add(o.fecha()); predio.add(g); return g;
}
const gTerreo = terreo(), gAndares = Array.from({ length: NA }, andar), gTelhado = telhado();
{ const o = new Obra(); o.cx('base', 0, 0, 0, W + 1.4, 0.12, D + 1.4, 0.03); const b = o.fecha(); predio.add(b); gTerreo.userData.base = b; }
{ // letreiro na marquise
  const [cv, g] = tela2d(1024, 128); g.font = `600 92px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(ficha.nome, 512, 70, 1000);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.4, W * 0.05), std({ map: textura(cv), transparent: true, roughness: 0.6, emissive: '#ffe2b0', emissiveMap: textura(cv), emissiveIntensity: 0.35, color: C.estrutura })); m.position.set(0, HT + 0.12, MARQ + 0.02); m.position.y = HT - LAJE + 0.18; m.position.z = 0.17; m.receiveShadow = true; gTerreo.userData.marquise.add(m);
}

// ───────── terreno: tracejado, pegada e nome no chão
const TF = ficha.terreno_m.frente, TP = ficha.terreno_m.fundo, chao = new THREE.Group(); chao.rotation.y = predio.rotation.y; cena.add(chao);
const noChao = (geo, mat, y, ordem) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = ordem; m.receiveShadow = true; chao.add(m); return m; };
const claro = (op, o = {}) => std({ color: M.texto, roughness: 0.9, transparent: true, opacity: op, depthWrite: false, envMapIntensity: 0.6, ...o });
noChao(new THREE.PlaneGeometry(TF, TP), claro(0.075), 0.02, 1);
const tracejar = (w, d, esp, passo, op, y) => { const o = new Obra(); for (const [l, dist, ang] of [[w, d / 2, 0], [w, -d / 2, 0], [d, w / 2, 1], [d, -w / 2, 1]]) { const n = Math.round(l / passo), p = l / n; for (let i = 0; i < n; i++) { const a = -l / 2 + p * (i + 0.5); ang ? o.cx('e', dist, 0, a, esp, 0.01, p * 0.58, 0) : o.cx('e', a, 0, dist, p * 0.58, 0.01, esp, 0); } } MAT.e = claro(op); const g = o.fecha(); g.children[0].castShadow = false; g.children[0].renderOrder = 2; g.position.y = y; chao.add(g); return g; };
tracejar(TF, TP, 0.26, 1.5, 0.95, 0.03); const pegada = tracejar(W, D, 0.12, 0.8, 0.4, 0.03);
const frenteLivre = TP / 2 - D / 2 - Math.max(PROF_SAC, MARQ) - 0.5;
{ const [cv, g] = tela2d(4096, 768); g.font = `700 100px ${FONTE}`; const w1 = g.measureText(ficha.nome).width / 100, F = Math.min(620, 4000 / w1); g.font = `700 ${F}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.fillText(ficha.nome, 2048, 384 + F * 0.36);
  const larg = Math.min(TF * 0.9, Math.max(frenteLivre, 2.2) * 0.68 / 0.74 * w1), esc = larg / (F * w1); // altura da maiúscula ≈ 0,74 em
  const m = noChao(new THREE.PlaneGeometry(4096 * esc, 768 * esc), claro(1, { map: textura(cv) }), 0.04, 3); m.position.z = TP / 2 - Math.max(frenteLivre, 2.2) / 2 - 0.5; }
const matAnel = () => new THREE.MeshBasicMaterial({ color: cor(M.destaque).multiplyScalar(0.85), transparent: true, depthWrite: false, fog: false });
const aneis = [0, 1].map(() => { const m = noChao(new THREE.RingGeometry(0.8, 1, 128), matAnel(), 0.17, 4); m.receiveShadow = false; return m; });

// ───────── árvores de maquete no recuo do lote
const arvores = []; { const q = semente(11), folha = [std({ color: '#75804f', roughness: 0.95 }), std({ color: '#8a8a56', roughness: 0.95 })], tronco = std({ color: '#5d4632', roughness: 0.9 });
  const lx = (TF / 2 + W / 2) / 2 + 0.25; if (TF / 2 - W / 2 > 2.5) for (const [x, z, s] of [[-lx, -TP * 0.36, 1.1], [-lx - 0.2, -TP * 0.08, 0.85], [lx, -TP * 0.36, 1.15], [lx + 0.2, -TP * 0.1, 0.9], [lx, TP * 0.13, 0.72], [-lx, TP * 0.15, 0.7]]) { const g = new THREE.Group(), tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 2, 10), tronco); tr.position.y = 1; tr.castShadow = true; g.add(tr);
    for (let i = 0; i < 5; i++) { const rr = i ? 0.75 + q() * 0.4 : 1.35, ge = new THREE.SphereGeometry(rr, 48, 32), p = ge.attributes.position, v = V3(), f = q() * 9; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); v.multiplyScalar(1 + 0.06 * Math.sin(v.x * 5 + f) * Math.sin(v.y * 5.5 + f) * Math.sin(v.z * 5 - f) + 0.03 * Math.sin(v.x * 13 + f) * Math.sin(v.z * 12) * Math.sin(v.y * 14)); p.setXYZ(k, v.x, v.y, v.z); } ge.computeVertexNormals(); const b = new THREE.Mesh(ge, folha[i % 2]), a = i * 1.57 + q(); b.position.set(i ? Math.cos(a) * 0.85 : 0, 2.9 + (i ? q() * 0.9 - 0.2 : 0.2), i ? Math.sin(a) * 0.85 : 0); b.castShadow = b.receiveShadow = true; g.add(b); }
    g.position.set(x, 0, z); g.userData.s = s; chao.add(g); arvores.push(g); } }

// ───────── pino: gota vazada, sempre de frente para a câmera; ponta na origem, altura 1
const pino = new THREE.Group(); { const R = 0.34, cy = 1 - R, s = new THREE.Shape(), a = Math.asin(R / cy) ; s.moveTo(0, 0); const tx = Math.cos(a) * R, ty = cy - Math.sin(a) * R; s.quadraticCurveTo(tx * 0.5, ty * 0.42, tx, ty); s.absarc(0, cy, R, -a, Math.PI + a, false); s.quadraticCurveTo(-tx * 0.5, ty * 0.42, 0, 0);
  const f = new THREE.Path(); f.absarc(0, cy, R * 0.42, 0, Math.PI * 2, true); s.holes.push(f); const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.05, bevelSegments: 8, curveSegments: 48, bevelOffset: -0.035 }); g.translate(0, 0, -0.06);
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: M.destaque, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1, emissive: M.destaque, emissiveIntensity: 0.22 })); m.castShadow = true; m.receiveShadow = true; pino.add(m); cena.add(pino); }

// ───────── tempo da obra (distribuído conforme o nº de andares)
const T_BATE = 0.86, T0 = 1.0, T1 = 2.95, T_TEL = [2.8, 3.42], nP = NA + 1, dur = Math.min(0.62, (T1 - T0) / nP * 1.45), passo = nP > 1 ? (T1 - T0 - dur) / (nP - 1) : 0;
const subida = i => { const a = T0 + passo * i; return [a, a + dur]; };
function obra(t) {
  const k0 = vaiVem(sai(fase(t, ...subida(0)))); gTerreo.visible = k0 > 0; gTerreo.position.y = HT * (k0 - 1); let topo = HT * k0;
  { const b = sai(fase(t, T0 - 0.02, T0 + 0.26)); gTerreo.userData.base.visible = b > 0; gTerreo.userData.base.scale.set(Math.max(0.01, b), 1, Math.max(0.01, b)); } gTerreo.userData.marquise.scale.z = Math.max(0.01, mola(fase(t, subida(0)[1] - 0.12, subida(0)[1] + 0.3), 1)); gTerreo.userData.marquise.visible = t > subida(0)[1] - 0.12;
  gAndares.forEach((g, i) => { const iv = subida(i + 1), k = vaiVem(sai(fase(t, ...iv))), u = g.userData; g.visible = k > 0; u.plano.constant = -(topo - 0.012); topo += HA * k; g.position.y = topo - HA; const s = fase(t, iv[1] - 0.14, iv[1] + 0.26); u.sac.visible = s > 0; u.sac.scale.z = Math.max(0.01, mola(s, 1)); });
  const q = fase(t, ...T_TEL), k = mola(q, 0.9); gTelhado.visible = q > 0; gTelhado.position.y = topo; gTelhado.scale.set(mix(0.93, 1, sai(q)), Math.max(0.03, k), mix(0.93, 1, sai(q)));
  pegada.visible = k0 < 0.2; arvores.forEach((g, i) => { const s = fase(t, 2.0 + i * 0.13, 2.6 + i * 0.13); g.visible = s > 0; g.scale.setScalar(Math.max(0.001, mola(s, 1.1)) * g.userData.s); });
  return topo + (q > 0 ? HR * Math.max(0.03, k) : 0);
}

// ───────── câmera: um parâmetro só, sempre avançando
const ALT = HT + NA * HA + HR, ini = { az: -17, el: 66, alvo: 0, y: 1030 }, fim = { az: 27, el: 17, alvo: ALT / 2 };
const lerCam = (o, jx = 0, jy = 0, lx = 0, ly = 0) => { const a = o.az * RAD, e = o.el * RAD, d = V3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), alvo = V3(0, o.alvo, 0); cam.position.copy(alvo).addScaledVector(d, o.dist);
  if (lx || ly) { cam.position.add(V3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(lx)).add(V3(-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)).multiplyScalar(ly)); }
  cam.up.set(0, 1, 0); cam.lookAt(alvo); cam.setViewOffset(L, A, jx, A / 2 - o.y + jy, L, A); cam.updateMatrixWorld(); };
const naTela = v => { const p = v.clone().project(cam); return [(p.x + 1) * L / 2, (1 - p.y) * A / 2]; };
const TAM_PINO = [7.2, 0]; // o tamanho final sai do enquadramento
const caixaTela = pts => { const q = pts.map(naTela), x = q.map(p => p[0]), y = q.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
{ // enquadra pelo tamanho real: lote no começo, prédio inteiro + pino no fim
  const giro = p => p.applyAxisAngle(V3(0, 1, 0), predio.rotation.y), sx = W / 2 + BE, sz = D / 2 + Math.max(BE, PROF_SAC), topoR = ALT - HR;
  const lote = [-1, 1].flatMap(x => [-1, 1].map(z => giro(V3(x * TF / 2, 0, z * TP / 2))));
  for (ini.dist = 40; ini.dist < 900; ini.dist += 1) { lerCam(ini); const b = caixaTela(lote); if (b[2] - b[0] < 470 && b[3] - b[1] < 620) break; }
  const pts = [-1, 1].flatMap(x => [-1, 1].flatMap(z => [0, topoR].map(y => giro(V3(x * sx, y, z * sz))))), cume = W >= D ? [giro(V3(-sx, ALT, 0)), giro(V3(sx, ALT, 0))] : [giro(V3(0, ALT, -sz)), giro(V3(0, ALT, sz))];
  fim.y = 1060; for (fim.dist = 40; fim.dist < 1500; fim.dist += 0.5) { lerCam(fim); const b = caixaTela([...pts, ...cume]); if (b[2] - b[0] < 830 && b[3] - b[1] < 850) { fim.y += 1545 - b[3]; break; } }
  TAM_PINO[1] = 120 / (A / (2 * Math.tan(cam.fov / 2 * RAD) * fim.dist));
}
const avanco = t => 0.965 * suave(lim(t / 3.85) ** 0.86) + 0.035 * (t / 5);
const camera = t => { const k = avanco(t), o = { az: mix(ini.az, fim.az, k), el: mix(ini.el, fim.el, k), dist: Math.exp(mix(Math.log(ini.dist), Math.log(fim.dist), k)), y: mix(ini.y, fim.y, k), alvo: mix(ini.alvo, fim.alvo, k) }; return o; };
function arruma(t) { // põe o mundo inteiro no instante t
  const topo = obra(t), o = camera(t), k = avanco(t);
  const q = fase(t, 0.3, T_BATE), cai = q * q, pulo = t > T_BATE ? Math.sin(fase(t, T_BATE, 1.12) * Math.PI) * 0.7 * (1 - fase(t, T_BATE, 1.12)) : 0, amassa = t > T_BATE ? Math.sin(fase(t, T_BATE, T_BATE + 0.16) * Math.PI) * 0.16 : 0;
  const s = mix(TAM_PINO[0], TAM_PINO[1], vaiVem(fase(t, 0.9, 3.4))) * sai(fase(t, 0.3, 0.5)); pino.visible = s > 0.01; pino.position.set(0, 0.05 + topo + (1 - cai) * 26 + pulo, 0); pino.scale.set(s * (1 + amassa * 0.7), s * (1 - amassa), s); pino.rotation.order = 'YXZ'; pino.rotation.x = -(o.el - fim.el) * 0.72 * RAD; pino.rotation.y = o.az * RAD - 0.3 + (1 - q) * 0.9;
  aneis.forEach((a, i) => { const f = fase(t, T_BATE + i * 0.13, T_BATE + 0.8 + i * 0.13), e = sai(f); a.visible = f > 0 && f < 1; a.scale.setScalar(0.6 + e * (i ? 8.5 : 12.5)); a.material.opacity = (1 - f) ** 1.4 * (i ? 0.55 : 0.95); });
  cena.fog.near = o.dist + 25; cena.fog.far = o.dist + mix(420, 250, k); return o;
}

// ───────── acumulação e acabamento
const alvoHDR = new THREE.WebGLRenderTarget(L, A, { type: THREE.HalfFloatType }), soma = new THREE.WebGLRenderTarget(L, A, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadro = m => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return s; }, vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const qSoma = quadro(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { m: { value: alvoHDR.texture }, n: { value: 1 / AMOSTRAS } }, vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D m;uniform float n;void main(){gl_FragColor=vec4(min(texture2D(m,u).rgb,vec3(12.))*n,1.);}' }));
const qFim = quadro(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { m: { value: soma.texture }, topo: { value: 0.5 } }, vertexShader: vs, fragmentShader: `varying vec2 u;uniform sampler2D m;uniform float topo;
vec3 neutro(vec3 c){float s=.76,d=.15,x=min(c.r,min(c.g,c.b)),o=0.;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float k=1.-s,q=1.-k*k/(p+k-s);c*=q/p;float g=1.-1./(d*(p-q)+1.);return mix(c,vec3(q),g);}
float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){vec3 c=texture2D(m,u).rgb*1.12;vec2 q=(u-vec2(.5,.46))*vec2(.9,1.);c*=1.-.42*smoothstep(.28,.75,length(q));c*=1.-topo*smoothstep(.66,.86,u.y);c*=1.-.94*smoothstep(.17,.06,u.y);
c=neutro(c);c=mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));c=mix(c,c*c*(3.-2.*c),.3);c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.16),0.);c+=(h(gl_FragCoord.xy)-.5)/170.;gl_FragColor=vec4(c,1.);}` }));
const frac = x => x - Math.floor(x), AM = Array.from({ length: AMOSTRAS }, (_, i) => { const h = b => halton(i + 1, b), y = 0.04 + 0.95 * (i + 0.5) / AMOSTRAS, f = i * 2.399963, rr = Math.sqrt(1 - y * y), l = Math.sqrt(h(5)), la = h(7) * 2 * Math.PI, so = Math.sqrt(frac(i * 0.7548777 + 0.5)), sa = frac(i * 0.5698403 + 0.5) * 2 * Math.PI;
  return { jx: h(2) - 0.5, jy: h(3) - 0.5, ceu: V3(Math.cos(f) * rr, y, Math.sin(f) * rr), lx: l * Math.cos(la), ly: l * Math.sin(la), sx: so * Math.cos(sa), sy: so * Math.sin(sa), dt: (frac(i * 0.6180340 + 0.5) - 0.5) * 0.5 / FPS }; });
const eS = V3(0, 1, 0).cross(SOL).normalize(), eT = SOL.clone().cross(eS);
function render3d(t) {
  r.setRenderTarget(soma); r.setClearColor(0, 0); r.autoClear = true; r.clear();
  for (const a of AM) { const o = arruma(Math.max(0, t + a.dt)), ab = o.dist * mix(0.0016, 0.004, avanco(t)); lerCam(o, a.jx, a.jy, a.lx * ab, a.ly * ab);
    sol.position.copy(sol.target.position).addScaledVector(V3().copy(SOL).addScaledVector(eS, a.sx * 0.028).addScaledVector(eT, a.sy * 0.028), 180); ceu.position.copy(ceu.target.position).addScaledVector(a.ceu, 180);
    r.setRenderTarget(alvoHDR); r.autoClear = true; r.render(cena, cam); r.setRenderTarget(soma); r.autoClear = false; r.render(qSoma, camQ); }
  qFim.children[0].material.uniforms.topo.value = mix(0.72, 0.1, vaiVem(fase(t, 1.6, 3.4))); r.setRenderTarget(null); r.autoClear = true; r.render(qFim, camQ);
}

// ───────── textos na tela
const TX = ficha.texto, LARG = 920; const corpo = (txt, peso, max) => { c.font = `${peso} 100px ${FONTE}`; return Math.min(max, LARG / c.measureText(txt).width * 100); };
const TXT = [{ s: TX.linha1, peso: 400, max: 60, y: 262, cor: M.texto, t: 0.28 }, { s: TX.linha2, peso: 700, max: 88, y: 366, cor: M.destaque, t: 1.25 }, { s: TX.nota, peso: 400, max: 30, y: 426, cor: M.texto, t: 1.5, op: 0.86 }].map(o => ({ ...o, px: corpo(o.s, o.peso, o.max) }));
function textos(t) {
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  for (const o of TXT) { const k = sai(fase(t, o.t, o.t + 0.35)); if (!k) continue; c.save(); c.globalAlpha = k * (o.op || 1); c.font = `${o.peso} ${o.px}px ${FONTE}`; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 18; c.shadowOffsetY = 2; c.fillStyle = o.cor; c.fillText(o.s, L / 2, o.y + (1 - k) * 22); c.restore(); }
  // faixa escura atrás do crédito: nome de rua que passa por baixo não atrapalha a leitura
  { const g = c.createLinearGradient(0, 1700, 0, 1830); g.addColorStop(0, 'rgba(8,8,10,0)'); g.addColorStop(1, 'rgba(8,8,10,.94)'); c.save(); c.fillStyle = g; c.fillRect(0, 1700, L, A - 1700); c.restore(); }
  c.save(); c.font = `400 25px ${FONTE}`; c.globalAlpha = 0.85; c.fillStyle = M.texto; c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 10; c.fillText(`Mapa: ${mapa.credito}`, L / 2, 1838); c.restore();
}
// conferência: onde o pino e o prédio ficam na tela em t
const medir = t => { const o = arruma(t); lerCam(o); const s = pino.scale.y, d = V3(Math.cos(o.az * RAD), 0, -Math.sin(o.az * RAD)).multiplyScalar(s * 0.36), p = pino.position, cima = p.clone().add(V3(0, s, 0)); return { t, pinoTopo: s > 0.05 ? Math.round(naTela(cima)[1]) : null, pinoPonta: Math.round(naTela(p)[1]), ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v.toFixed(2)])) }; };
window.FILME = { duracao: 5, fps: FPS, medir, async foto(t, q = 0.95) { render3d(t); c.drawImage(r.domElement, 0, 0); textos(t); return tela.toDataURL('image/jpeg', q); } };
await r.compileAsync(cena, cam); window.PRONTO = true;
