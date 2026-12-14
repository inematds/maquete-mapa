# Playbook: From an empty folder to a building rising on the map

## 1. What you’ll build

A program that reads a building’s specification file and produces a 5-second vertical video. An AI creates the scene once. After that, each new building only needs its own specification file.

```
address ─→ mapa.py ─→ mapa.json ───┐
                                   ├─→ cena.js (three.js) ─→ 150 frames ─→ FFmpeg ─→ video.mp4
building data ─→ ficha.json ───────┘
```

## 2. Before you start

- Node.js 20+, Python 3.8+, FFmpeg, and Playwright with Chromium. All free.
- Claude Code or Codex, through the subscription you already use.
- Tested on Linux with an NVIDIA graphics card on December 13, 2026.

## 3. The final directory tree

```
fichas/            one building per file
dados/mapas/       streets in meters
versoes/<nome>/    cena.js for each version
comum/             index.html, three.js, and the font
ferramentas/       mapa.py and maquete.mjs
testes/rodar.sh    verification script
PEDIDO.md          the scene prompt
```

## 4. Steps

### 1. Download the starter project · ⚙️
```bash
git clone https://github.com/inematds/maquete-mapa && cd maquete-mapa
npm install -g playwright && npx playwright install --with-deps chromium
```
Check that the last line of `bash testes/rodar.sh` reads `9/9`.

### 2. Download the map for the site · ⚙️
Get the latitude and longitude of the **center of the site**. Pick a point inside the block, clear of the street.
```bash
python3 ferramentas/mapa.py -25.43050 -49.26780 dados/mapas/meu.json
```
The output shows how many streets were downloaded and names the closest one. If you recognize the street, continue. If it runs east–west, the output also suggests a value for `giro_graus`.

### 3. Write the building specification · 🤖 and 🧠
```bash
cp fichas/vinhedo-21.json fichas/meu.json
```
Give the AI this prompt. “Edit fichas/meu.json using these details about my building: […]. Ask me for any missing measurements instead of guessing.”

Run `node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --tempos 4.5`. It should produce an image at `saida/meu/opus/folha/4.50.jpg`. If a field is invalid, the error names it.

### 4. Create your own version of the scene (optional) · 🤖
Skip this step if one of the three existing versions works for you. To create another, follow these steps.

1. Give the AI this prompt. “Read PEDIDO.md and create the `minha` version in versoes/minha/. Use the three existing versions only to understand the interface contract.”
2. In `ferramentas/maquete.mjs`, add `'minha'` to the `VERSOES` list.

Run `node ferramentas/maquete.mjs --versao minha --folha`. It should produce 15 images in `saida/vinhedo-21/minha/folha/`. Review them all.

### 5. Verify that the engine works with different buildings · ⚙️
Run it with three very different building specifications.
```bash
node ferramentas/maquete.mjs --ficha fichas/vinhedo-21.json --versao todas
node ferramentas/maquete.mjs --ficha fichas/torre-araucaria.json --versao todas
node ferramentas/maquete.mjs --ficha fichas/casa-ipe.json --mapa dados/mapas/curitiba-centro.json --versao todas
```
Check for nine `video.mp4` files in `saida/`. In each video, the building should fit in the frame and all text should be unobstructed at the end.

### 6. Generate your video · ⚙️
```bash
node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --versao todas
```
Check that `saida/meu/<versao>/video.mp4` is 1080×1920 and lasts 5 seconds.

## 5. Scheduling

There’s no need to schedule anything. The program generates the video on demand.

## 6. Troubleshooting

| What happened | What to do |
|---|---|
| The map server reported that it was busy | The program tries four times. If it fails, wait a few minutes. |
| `ficha: "predio.andares" precisa ser…` (must be…) | Correct the named field. Enter numbers without quotation marks. |
| The building landed on the street | Move the point a few meters farther into the block and download the map again. |
| The Fable version warns that the pin or the building touches some text | Check the image at the reported time. The contact usually lasts less than half a second. If it bothers you, use another version. |
| Rendering is very slow | Rendering takes longer without a graphics card. Start with `--tempos 4.5` before rendering the full video. |

## 7. Next steps

A soundtrack with music cleared for use, a nighttime scene with lit windows, floors that separate, floor plans, and a pricing panel.