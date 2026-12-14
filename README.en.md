# Model on the Map

[![Model on the Map: your building rises floor by floor](guia/assets/banner-en.jpg)](https://inematds.github.io/maquete-mapa/guia/en/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## What it is

Model on the Map is a free kit that turns a building’s specs into a silent, five-second vertical video. A pin drops onto a real street map, and a 3D model rises one floor at a time. It’s designed for people selling off-plan properties, small construction companies, and anyone who makes videos for clients. It includes three versions of the same scene, each created by a different AI model (Opus 5.5, Astra 6.3, and Fable 5.2). You’ll need a computer and either Claude Code with a Claude subscription or Codex with a ChatGPT subscription. Tested on Linux. Windows and Mac have yet to be tested.

## 📖 User guide

Full guide with all three versions at **https://inematds.github.io/maquete-mapa/guia/en/** · [Build from scratch](PLAYBOOK.en.md)

## Getting started without coding

Open Claude Code or Codex in a folder of your own and paste this:

```text
Read the repository https://github.com/inematds/maquete-mapa (README.md and fichas/vinhedo-21.json). I want a 5-second video of my building rising from the map. Before you install or create anything, tell me in plain English what I still need on my computer and wait for me to say yes. Then ask me one question at a time about the building name, the city and street address of the lot, the building’s width and depth, how many floors are above the ground floor, how many windows are on each floor, whether it has a balcony, whether the roof is gabled or flat, the colors, and the two lines of text to show on screen. If I don’t know a measurement, label any estimate clearly and ask me to confirm it. Don’t make up measurements. Help me find the latitude and longitude of the lot. Download the map, create a file with my building details, and leave the examples as they are. Show me the building details in plain English before you generate anything. Once I say yes, generate images for me to review, then make all three versions of the video and tell me where to find the files. If the building is real, even if it hasn't been built yet, the on-screen notice should read "Illustrative model". I may answer in feet: convert to meters and show me both. All on-screen text should be in my language, including the map credit.
```

## What it doesn’t do

- It doesn’t make the entire ad. It provides a 5-second intro with no music, floor plan, price, or contact information.
- It can’t reproduce curved façades or non-rectangular floor plans.
- The illustrative model doesn’t replace the approved building design.

---

## Technical installation

### Prerequisites

- Node.js 20 or later, Python 3.8 or later, FFmpeg, and Playwright with Chromium.
- Tested on Linux ARM64 (Ubuntu) with Node 24, Python 3.12, and an NVIDIA GB10 GPU on December 13, 2026. Windows and macOS were not tested.

```bash
git clone https://github.com/inematds/maquete-mapa && cd maquete-mapa
npm install -g playwright && npx playwright install --with-deps chromium
node ferramentas/maquete.mjs --versao todas      # ready-to-run example
```

### Files

| Path | Purpose |
|---|---|
| `fichas/*.json` | One file per building with dimensions, colors, and text |
| `dados/mapas/*.json` | Streets around the site, in meters |
| `versoes/opus`, `astra`, `fable` | The three scenes |
| `comum/` | three.js (MIT license), the Sora font (SIL OFL), and the page that opens the scene |
| `ferramentas/mapa.py` | Downloads the map from OpenStreetMap |
| `ferramentas/maquete.mjs` | Validates the building specification and generates preview images or video |
| `PEDIDO.md` | The prompt for creating another version |
| `testes/rodar.sh` | 9 tests |

### The building specification

Copy `fichas/vinhedo-21.json`. `andares` counts the floors **above the ground floor**. `giro_graus` rotates the building. A value of 0 points the front south. All three versions support `"duas aguas"` and `"laje plana"` roofs. If a value falls outside the allowed range, the program rejects it and names the field.

## The process from start to finish

🧠 you · 🤖 Claude Code or Codex · ⚙️ program

| # | Step | Who | Command |
|---|---|---|---|
| 1 | Provide the address, dimensions, colors, and text | 🧠 | — |
| 2 | Download the map using the latitude and longitude of the center of the site | ⚙️ | `python3 ferramentas/mapa.py -25.43050 -49.26780 dados/mapas/meu.json` |
| 3 | Create the building specification from the example | 🤖 | `cp fichas/vinhedo-21.json fichas/meu.json` and edit |
| 4 | Review the preview images | 🧠 | `node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --versao todas --folha` |
| 5 | Generate the videos | ⚙️ | Same command without `--folha` → `saida/meu/<versao>/video.mp4` |
| 6 | Choose a version and finish it in a video editor | 🧠 | — |

If you don’t have a GPU, add `--sem-gpu` (much slower). Run the tests with `bash testes/rodar.sh` → `9/9`.

## How the three versions were made (December 13, 2026)

All three AI models ran at the same time, with one run per model using the same prompt, building specification, and map.

| | Opus 5.5 (medium) | Astra 6.3 (medium) | Fable 5.2 (high) |
|---|---|---|---|
| Time to create the scene | 8 min 1 s | 3 min 53 s | 30 min 56 s |
| Rounds of revisions, as reported by the AI | 4 | 3 | 4 |
| Time to generate the video | 18 s | 7 s | 11 s |
| Known limitation | the street name is cut off in part of the video | dark map; the street name disappears as the building rises; only two roof types | little of the street is visible at the start; the street name may disappear before the end; on a low-rise building, the pin briefly touches the text |

After the test, the Opus version got a dark strip behind the map attribution. Everything else is as each AI delivered it. These results reflect performance on this specific test.

## License

The code is licensed under MIT. The maps are © OpenStreetMap contributors and licensed under the ODbL. Keep the attribution on screen. The buildings in the examples are fictional.

INEMA.CLUB · https://inema.club
