#!/usr/bin/env node
// Ficha do prédio + mapa -> vídeo vertical de 5 s. Uso:
//   node ferramentas/maquete.mjs --ficha fichas/vinhedo-21.json --mapa dados/mapas/bento-goncalves.json --versao opus|astra|fable|todas [--folha | --tempos 1,4.5] [--sem-gpu]
import fs from 'fs'; import http from 'http'; import path from 'path'; import { spawn, execSync } from 'child_process'; import { fileURLToPath, pathToFileURL } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), VERSOES = ['opus', 'astra', 'fable'];
const a = process.argv.slice(2), op = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : (a[i + 1] && !a[i + 1].startsWith('--') ? a[i + 1] : true); };
const sai = m => { console.error('maquete: ' + m); process.exit(1); };
const fichaArq = op('ficha', path.join(RAIZ, 'fichas/vinhedo-21.json')), mapaArq = op('mapa', path.join(RAIZ, 'dados/mapas/bento-goncalves.json')), pedido = op('versao', 'opus');
const versoes = pedido === 'todas' ? VERSOES : [pedido]; for (const v of versoes) if (!VERSOES.includes(v)) sai(`versão "${v}" não existe. Use ${VERSOES.join(', ')} ou todas.`);
const le = (f, o) => { if (typeof f !== 'string' || !fs.existsSync(f)) sai(`não achei ${o}: ${f}`); try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { sai(`${o} ${f} não é um JSON válido: ${e.message}`); } };
const ficha = le(fichaArq, 'a ficha'); if (!Array.isArray(le(mapaArq, 'o mapa').ruas)) sai(`o mapa ${mapaArq} não tem ruas. Gere com ferramentas/mapa.py.`);
// Confere a ficha antes de gastar tempo com o vídeo.
const num = (c, min, max, inteiro) => { const v = c.split('.').reduce((o, k) => o?.[k], ficha); if (typeof v !== 'number' || v < min || v > max || (inteiro && v % 1)) sai(`ficha: "${c}" precisa ser ${inteiro ? 'um número inteiro' : 'um número'} de ${min} a ${max} (veio ${JSON.stringify(v)}).`); };
for (const c of ['nome', 'texto.linha1', 'texto.linha2', 'texto.nota']) if (typeof c.split('.').reduce((o, k) => o?.[k], ficha) !== 'string') sai(`ficha: falta o texto "${c}".`);
num('predio.frente_m', 6, 60); num('predio.fundo_m', 6, 60); num('predio.giro_graus', -180, 180); num('predio.terreo.altura_m', 2.5, 8); num('predio.andares', 1, 20, true); num('predio.altura_andar_m', 2.4, 5); num('predio.janelas_por_andar_frente', 1, 12, true); num('predio.janelas_por_andar_lado', 1, 12, true); num('predio.telhado.altura_m', 0, 10); num('predio.telhado.beiral_m', 0, 3);
for (const c of ['parede', 'madeira', 'estrutura', 'telhado', 'vidro']) if (!/^#[0-9a-f]{6}$/i.test(ficha.predio.cores?.[c] || '')) sai(`ficha: a cor "predio.cores.${c}" precisa ser como #b9a58a.`);
num('terreno_m.frente', ficha.predio.frente_m, 200); num('terreno_m.fundo', ficha.predio.fundo_m, 200);
if (!['duas aguas', 'laje plana'].includes(ficha.predio.telhado.tipo)) console.log(`aviso: telhado "${ficha.predio.telhado.tipo}" não foi testado nas três versões; garantidos: "duas aguas" e "laje plana".`);

const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf' };
const servir = v => new Promise(ok => { const s = http.createServer((q, r) => { const u = path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = u === '/ficha.json' ? path.resolve(fichaArq) : u === '/dados/mapa.json' ? path.resolve(mapaArq) : [path.join(RAIZ, 'versoes', v, u), path.join(RAIZ, 'comum', u)].find(x => fs.existsSync(x) && fs.statSync(x).isFile());
  if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r); }); s.listen(0, '127.0.0.1', () => ok({ s, base: `http://127.0.0.1:${s.address().port}` })); });
let pw; try { pw = await import('playwright'); } catch { try { pw = await import(pathToFileURL(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs')).href); } catch { sai('falta o Playwright: npm install -g playwright && npx playwright install chromium'); } }
const nv = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json', gpu = !op('sem-gpu') && fs.existsSync(nv);
const slug = path.basename(fichaArq, '.json');
for (const v of versoes) {
  const out = path.join(RAIZ, 'saida', slug, v); fs.mkdirSync(path.join(out, 'folha'), { recursive: true });
  const { s, base } = await servir(v), erros = [];
  const b = await pw.chromium.launch({ headless: true, env: { ...process.env, ...(gpu ? { __EGL_VENDOR_LIBRARY_FILENAMES: nv } : {}) }, args: ['--ignore-gpu-blocklist', '--force-color-profile=srgb', '--disable-accelerated-2d-canvas', '--use-gl=angle', gpu ? '--use-angle=gl-egl' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ignoreDefaultArgs: ['--disable-gpu', '--use-angle=swiftshader-webgl'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('console', m => { if (['error', 'warning'].includes(m.type())) erros.push(m.text().slice(0, 300)); }); p.on('pageerror', e => erros.push(String(e).slice(0, 300)));
  await p.goto(`${base}/index.html`); await p.waitForFunction('window.PRONTO===true', null, { timeout: 180000 }).catch(() => sai(`a versão ${v} não abriu: ${erros.slice(0, 3).join(' | ')}`));
  const I = await p.evaluate(() => ({ d: FILME.duracao, fps: FILME.fps })), foto = async (t, q) => Buffer.from((await p.evaluate(([t, q]) => FILME.foto(t, q), [t, q])).split(',')[1], 'base64');
  if (op('folha') || op('tempos')) { const L = op('tempos') ? String(op('tempos')).split(',').map(Number) : Array.from({ length: 15 }, (_, i) => i / 3); for (const t of L) fs.writeFileSync(path.join(out, 'folha', `${t.toFixed(2)}.jpg`), await foto(t, 0.92)); console.log(`${v}: ${L.length} fotos → ${path.relative(process.cwd(), path.join(out, 'folha'))}`); }
  else { const mp4 = path.join(out, 'video.mp4'), n = Math.round(I.d * I.fps), t0 = Date.now(), ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(I.fps), '-i', '-', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
    ff.on('error', () => sai('falta o FFmpeg instalado.')); for (let i = 0; i < n; i++) if (!ff.stdin.write(await foto(i / I.fps, 0.96))) await new Promise(r => ff.stdin.once('drain', r));
    ff.stdin.end(); const c = await new Promise(r => ff.on('close', r)); if (c) sai('o FFmpeg falhou.'); console.log(`${v}: ${n} quadros em ${((Date.now() - t0) / 1000).toFixed(0)} s → ${path.relative(process.cwd(), mp4)}`); }
  const av = [...new Set(erros)].filter(e => !/favicon|404|KHR_parallel/.test(e)); if (av.length) console.log(`  avisos da ${v}: ${av.slice(0, 3).join(' | ')}`); await b.close(); s.close();
}
