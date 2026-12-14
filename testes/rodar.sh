#!/usr/bin/env bash
# Confere o kit: ficha errada é recusada, as três versões abrem, e o mesmo instante dá a mesma imagem.
cd "$(dirname "$0")/.."; T=$(mktemp -d); ok=0; n=0
passa(){ n=$((n+1)); if [ "$2" = 0 ]; then ok=$((ok+1)); echo "ok   $1"; else echo "ERRO $1"; fi; }
# Igual = nenhuma cor de nenhum ponto muda mais que 8 em 255 (a placa de vídeo às vezes arredonda diferente; não se vê).
iguais(){ node -e "const {execFileSync:x}=require('child_process'),q=f=>x('ffmpeg',['-v','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1e8}),a=q(process.argv[1]),b=q(process.argv[2]);let m=a.length===b.length?0:255;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-b[i]));process.exit(m>8?1:0)" "$1" "$2"; }
recusa(){ node -e "const f=JSON.parse(require('fs').readFileSync('fichas/vinhedo-21.json'));$2;require('fs').writeFileSync('$T/r.json',JSON.stringify(f))"; node ferramentas/maquete.mjs --ficha "$T/r.json" --tempos 1 >"$T/l" 2>&1; [ $? -ne 0 ] && grep -q "$3" "$T/l"; passa "$1" $?; }
recusa "andares em texto é recusado" "f.predio.andares='4'" "predio.andares"
recusa "40 andares é recusado" "f.predio.andares=40" "predio.andares"
recusa "cor errada é recusada" "f.predio.cores.vidro='azul'" "cores.vidro"
recusa "texto faltando é recusado" "delete f.texto.nota" "texto.nota"
node ferramentas/maquete.mjs --tempos 3,1.2 --versao todas $SEM_GPU_OPCAO >"$T/l" 2>&1; passa "as três versões abrem" $?
for v in opus astra fable; do cp "saida/vinhedo-21/$v/folha/1.20.jpg" "$T/$v.jpg"; done
node ferramentas/maquete.mjs --tempos 1.2 --versao todas $SEM_GPU_OPCAO >>"$T/l" 2>&1
for v in opus astra fable; do iguais "saida/vinhedo-21/$v/folha/1.20.jpg" "$T/$v.jpg"; passa "$v: mesmo instante, mesma imagem" $?; done
python3 - <<'P'
import json,math,subprocess,sys,tempfile,os
d=tempfile.mkdtemp();b=os.path.join(d,'b.json');s=os.path.join(d,'s.json')
json.dump({'elements':[{'type':'way','tags':{'highway':'residential','name':'Rua Teste'},'geometry':[{'lat':-30.0002,'lon':-51.001},{'lat':-30.0002,'lon':-50.999}]}]},open(b,'w'))
subprocess.run([sys.executable,'ferramentas/mapa.py','-30','-51',s,'--bruto',b],check=True,stdout=subprocess.DEVNULL)
p=json.load(open(s))['ruas'][0]['pontos']
assert abs(p[0][1]-22.1)<.2 and abs(p[0][0]+96.4)<.3, p   # rua 22 m ao sul, 96 m a oeste
P
passa "mapa.py converte para metros" $?
echo "$ok/$n"; [ "$ok" = "$n" ]
