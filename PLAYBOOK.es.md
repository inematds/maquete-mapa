# Playbook: de la carpeta vacía al edificio que se levanta en el mapa

## 1. Qué vas a construir

Un programa que lee la ficha de un edificio y genera un video vertical de 5 segundos. Una IA crea la escena una sola vez. Después, para cada edificio nuevo solo hace falta una ficha.

```
dirección ─→ mapa.py ─→ mapa.json ─┐
                                  ├─→ cena.js (three.js) ─→ 150 fotogramas ─→ FFmpeg ─→ video.mp4
datos del edificio ─→ ficha.json ─┘
```

## 2. Antes de empezar

- Node.js 20+, Python 3.8+, FFmpeg, Playwright con Chromium. Todos gratuitos.
- Claude Code o Codex, con la suscripción que ya usas.
- Probado en Linux con una tarjeta gráfica NVIDIA, el 13/12/2026.

## 3. La estructura final de carpetas

```
fichas/            un edificio por archivo
dados/mapas/       calles en metros
versoes/<nome>/    cena.js de cada versión
comum/             index.html, three.js y la fuente tipográfica
ferramentas/       mapa.py y maquete.mjs
testes/rodar.sh    comprobación
PEDIDO.md          la solicitud para crear la escena
```

## 4. Pasos

### 1. Descargar la base · ⚙️
```bash
git clone https://github.com/inematds/maquete-mapa && cd maquete-mapa
npm install -g playwright && npx playwright install --with-deps chromium
```
Comprobación: `bash testes/rodar.sh` → última línea `9/9`.

### 2. Descargar el mapa del terreno · ⚙️
Toma la latitud y la longitud del **centro del terreno**, en el interior de la manzana y fuera de la calle.
```bash
python3 ferramentas/mapa.py -25.43050 -49.26780 dados/mapas/meu.json
```
Comprobación: la salida indica cuántas calles se obtuvieron y el nombre de la más cercana. ¿Reconoces la calle? Sigue. Si va de este a oeste, la salida también sugiere el valor de `giro_graus`.

### 3. Escribir la ficha · 🤖 y 🧠
```bash
cp fichas/vinhedo-21.json fichas/meu.json
```
Solicitud para la IA: «Edita fichas/meu.json con estos datos de mi edificio: […]. No inventes medidas. Pregúntame por cualquier dato que falte».

Comprobación: `node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --tempos 4.5` → una imagen en `saida/meu/opus/folha/4.50.jpg`. Si hay un campo incorrecto, la salida indica su nombre.

### 4. Crear tu propia versión de la escena (opcional) · 🤖
Omite este paso si te sirve alguna de las tres versiones ya disponibles. Para crear otra:

1. Solicitud para la IA: «Lee PEDIDO.md y crea la versión `minha` en versoes/minha/. Usa las tres versiones existentes solo para entender el contrato».
2. En `ferramentas/maquete.mjs`, añade `'minha'` a la lista `VERSOES`.

Comprobación: `node ferramentas/maquete.mjs --versao minha --folha` → 15 imágenes en `saida/vinhedo-21/minha/folha/`. Revísalas todas.

### 5. Comprobar que el motor genera videos con distintas fichas · ⚙️
Ejecuta el programa con tres fichas muy distintas:
```bash
node ferramentas/maquete.mjs --ficha fichas/vinhedo-21.json --versao todas
node ferramentas/maquete.mjs --ficha fichas/torre-araucaria.json --versao todas
node ferramentas/maquete.mjs --ficha fichas/casa-ipe.json --mapa dados/mapas/curitiba-centro.json --versao todas
```
Comprobación: nueve archivos `video.mp4` en `saida/`. En cada uno, el edificio cabe en el encuadre y todo el texto queda visible al final.

### 6. Generar tu video · ⚙️
```bash
node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --versao todas
```
Comprobación: `saida/meu/<versao>/video.mp4`, 1080×1920, 5 segundos.

## 5. Programación

No hace falta. El video se genera cuando lo pides.

## 6. Si algo falla

| Qué pasó | Qué hacer |
|---|---|
| El servidor de mapas respondió que está ocupado | El programa hace cuatro intentos. Si falla, espera unos minutos. |
| `ficha: "predio.andares" precisa ser…` (debe ser…) | Corrige el campo indicado. Los números se escriben sin comillas. |
| El edificio quedó sobre la calle | Mueve el punto unos metros hacia el interior de la manzana y vuelve a descargar el mapa. |
| La versión Fable avisa de que el pin o el edificio toca un texto | Revisa la imagen del instante indicado. Suele durar menos de medio segundo. Si te molesta, usa otra versión. |
| El programa va muy lento | Esto es habitual si no tienes tarjeta gráfica. Empieza con `--tempos 4.5` antes de generar el video completo. |

## 7. Próximos pasos

Banda sonora con música autorizada, escena nocturna con ventanas iluminadas, pisos que se separan, planos de planta y panel de precios.