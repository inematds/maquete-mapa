# Playbook: da pasta vazia ao prédio que sobe no mapa

## 1. O que você vai construir

Um programa que lê a ficha de um prédio e entrega um vídeo vertical de 5 segundos. A cena é criada uma vez por uma IA; depois, cada prédio novo é só uma ficha.

```
endereço ─→ mapa.py ─→ mapa.json ─┐
                                  ├─→ cena.js (three.js) ─→ 150 quadros ─→ FFmpeg ─→ video.mp4
dados do prédio ─→ ficha.json ────┘
```

## 2. Antes de começar

- Node.js 20+, Python 3.8+, FFmpeg, Playwright com Chromium. Todos grátis.
- Claude Code ou Codex, pela assinatura que você já usa.
- Testado em Linux com placa NVIDIA, em 13/12/2026.

## 3. A árvore final

```
fichas/            um prédio por arquivo
dados/mapas/       ruas em metros
versoes/<nome>/    cena.js de cada versão
comum/             index.html, three.js e a fonte
ferramentas/       mapa.py e maquete.mjs
testes/rodar.sh    conferência
PEDIDO.md          o pedido da cena
```

## 4. Passos

### 1. Baixar a base · ⚙️
```bash
git clone https://github.com/inematds/maquete-mapa && cd maquete-mapa
npm install -g playwright && npx playwright install --with-deps chromium
```
Conferência: `bash testes/rodar.sh` → última linha `9/9`.

### 2. Baixar o mapa do terreno · ⚙️
Pegue latitude e longitude do **centro do terreno**, dentro do quarteirão e não em cima da rua.
```bash
python3 ferramentas/mapa.py -25.43050 -49.26780 dados/mapas/meu.json
```
Conferência: a saída diz quantas ruas vieram e o nome da rua mais próxima. Reconheceu a rua? Siga. Quando ela corre no sentido leste-oeste, a saída também sugere o `giro_graus`.

### 3. Escrever a ficha · 🤖 e 🧠
```bash
cp fichas/vinhedo-21.json fichas/meu.json
```
Pedido para a IA: "Edite fichas/meu.json com estes dados do meu prédio: […]. Não invente medida; o que eu não disser, pergunte."

Conferência: `node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --tempos 4.5` → uma foto em `saida/meu/opus/folha/4.50.jpg`. Campo errado aparece pelo nome.

### 4. Criar a sua versão da cena (opcional) · 🤖
Pule se uma das três prontas serve. Para criar outra:

1. Pedido para a IA: "Leia PEDIDO.md e crie a versão `minha` em versoes/minha/. Use as três existentes só para entender o contrato."
2. Em `ferramentas/maquete.mjs`, acrescente `'minha'` à lista `VERSOES`.

Conferência: `node ferramentas/maquete.mjs --versao minha --folha` → 15 fotos em `saida/vinhedo-21/minha/folha/`. Olhe todas.

### 5. Provar que é um motor, e não um vídeo só · ⚙️
Rode três fichas bem diferentes:
```bash
node ferramentas/maquete.mjs --ficha fichas/vinhedo-21.json --versao todas
node ferramentas/maquete.mjs --ficha fichas/torre-araucaria.json --versao todas
node ferramentas/maquete.mjs --ficha fichas/casa-ipe.json --mapa dados/mapas/curitiba-centro.json --versao todas
```
Conferência: nove arquivos `video.mp4` em `saida/`. Em cada um, o prédio cabe no quadro e nenhum texto está coberto no final.

### 6. Gerar o seu vídeo · ⚙️
```bash
node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --versao todas
```
Conferência: `saida/meu/<versao>/video.mp4`, 1080×1920, 5 segundos.

## 5. Agendamento

Não precisa. O vídeo é feito quando você pede.

## 6. Quando der errado

| O que aconteceu | O que fazer |
|---|---|
| O servidor do mapa respondeu que está ocupado | o programa tenta quatro vezes; se falhar, espere alguns minutos |
| `ficha: "predio.andares" precisa ser…` | corrija o campo citado; número não leva aspas |
| O prédio caiu em cima da rua | mova o ponto alguns metros para dentro do quarteirão e baixe o mapa de novo |
| A versão Fable avisa que o pino ou o prédio encosta num texto | olhe a foto do instante citado; costuma durar menos de meio segundo. Se incomodar, use outra versão |
| Muito lento | sem placa de vídeo é assim; comece com `--tempos 4.5` antes do vídeo inteiro |

## 7. Próximos passos

Trilha com música liberada, noite com janelas acesas, andares que se separam, plantas e painel de preço.
