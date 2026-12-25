# Maqueta en el mapa

[![Maqueta en el mapa, tu edificio se construye piso por piso](guia/assets/banner-es.jpg)](https://inematds.github.io/maquete-mapa/guia/es/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## Qué es

Maqueta en el mapa es un kit gratuito que convierte la ficha de un edificio en un video vertical de 5 segundos, sin sonido. El pin cae sobre un mapa de calles reales y la maqueta 3D se levanta piso por piso. Sirve para quienes venden inmuebles en preventa, para pequeñas constructoras y para quienes hacen videos para clientes. Incluye tres versiones de la misma escena, creadas por tres IAs (Opus 5.5, Astra 6.3 y Fable 5.2). Necesitas una computadora y Claude Code o Codex, con una suscripción a Claude o ChatGPT. Probado en Linux; en Windows y Mac, aún no.

## 📖 Guía de uso

Guía completa con las tres versiones **https://inematds.github.io/maquete-mapa/guia/es/** · Construcción desde cero en [PLAYBOOK.es.md](PLAYBOOK.es.md)

## Para empezar sin programar

Abre Claude Code o Codex en una carpeta tuya y pega lo siguiente.

```text
Lee el repositorio https://github.com/inematds/maquete-mapa (README.md y fichas/vinhedo-21.json). Quiero un video de 5 segundos en el que se vea cómo se levanta mi edificio en el mapa. Antes de instalar o crear algo, dime con palabras sencillas qué le falta a mi computadora y espera a que te diga que sí. Después, pregúntame una cosa a la vez: el nombre del edificio, la ciudad y la dirección del terreno, el ancho y el fondo, cuántos pisos hay por encima de la planta baja, cuántas ventanas hay por piso, si tiene balcón, si el techo es a dos aguas o plano, los colores y las dos frases que aparecen en pantalla. Si no sé alguna medida, aclara que es una estimación y pídeme que la confirme. No inventes datos. Busca conmigo la latitud y la longitud del terreno, descarga el mapa y crea mi ficha sin cambiar los ejemplos. Antes de generar nada, muéstrame la ficha con palabras sencillas. Cuando te diga que sí, genera fotos para revisar y luego el video en las tres versiones. Dime dónde están los archivos. Si es un edificio real, aunque todavía no esté construido, el aviso en pantalla debe decir "maqueta ilustrativa". Todo el texto en pantalla debe estar en español, incluido el crédito del mapa.
```

## Qué no hace

- No crea el anuncio completo. Genera 5 segundos de apertura, sin música, plano, precio ni datos de contacto.
- No reproduce fachadas curvas ni plantas que no sean rectangulares.
- No sustituye el proyecto aprobado. Es una maqueta ilustrativa.

## Cuánto cuesta

La guía, el kit, los programas y el mapa son gratis. Para que la IA llene la ficha por ti, necesitas la suscripción de Claude o de ChatGPT: revisa el precio en el sitio oficial. El kit no cobra por video, y puedes hacer todo sin IA, editando la ficha a mano.

- **🧠 IA:** Te pregunta los datos del edificio, llena la ficha y ejecuta los programas por ti. Esto consume el límite de tu plan. Crear una escena nueva consume más.
- **⚙️ Programa, sin IA:** Descarga las calles, revisa la ficha y genera las fotos y el video en tu computadora. No consume IA, ni siquiera si repites el video a mano.
- **🔌 Servicio externo:** Solo Overpass, un servicio público que entrega las calles de OpenStreetMap. Es gratis y no pide clave. Los dos mapas de ejemplo ya vienen en el kit.

## Qué incluye el kit

Este kit te ayuda a mostrar un edificio que todavía no existe levantándose sobre el mapa real de la ciudad, en un video vertical de 5 segundos para abrir tu anuncio. Para eso, recibes lo siguiente:

**Las piezas principales**

- **[Fichas de edificio](fichas)**: guardan las medidas, los pisos, las ventanas, el techo, los colores y los textos; son tres edificios inventados para copiar y cambiar los datos.
- **[Programa del mapa](ferramentas/mapa.py)**: descarga las calles alrededor del terreno, muestra la calle más cercana y avisa si el punto está demasiado cerca de ella.
- **[Programa del video](ferramentas/maquete.mjs)**: revisa la ficha, señala el campo que está mal y genera fotos de revisión o el video de 5 segundos, sin sonido.
- **[Tres versiones de la escena](versoes)**: muestran el pin cayendo sobre el mapa y el edificio levantándose piso por piso, cada una con el estilo de la IA que la creó.

**Qué más incluye**

- **[Dos mapas listos](dados/mapas)**: traen las calles del centro de Bento Gonçalves y de Curitiba, para probar los ejemplos sin descargar otro mapa.
- **[Instrucción para crear otra escena (en portugués)](PEDIDO.md)**: le explica a tu IA qué pasa en cada segundo y las reglas para que arme una versión nueva.
- **[Playbook](PLAYBOOK.es.md)**: enseña el camino desde la instalación hasta el video, con una revisión en cada paso y qué hacer cuando algo sale mal.
- **[Pruebas del kit](testes/rodar.sh)**: ejecutan 9 revisiones: una ficha con errores se rechaza, las tres versiones abren y el mapa sale con las medidas correctas.
- **[Base de la escena](comum)**: reúne la página que abre la escena, la tipografía de los textos y three.js, la biblioteca que dibuja en 3D.

---

## Instalación técnica

### Requisitos previos

- Node.js 20 o posterior, Python 3.8 o posterior, FFmpeg y Playwright con Chromium.
- Probado en Linux ARM64 (Ubuntu) con Node 24, Python 3.12 y una tarjeta NVIDIA GB10 el 13/12/2026. No se ha probado en Windows ni en macOS.

```bash
git clone https://github.com/inematds/maquete-mapa && cd maquete-mapa
npm install -g playwright && npx playwright install --with-deps chromium
node ferramentas/maquete.mjs --versao todas      # ejemplo listo para usar
```

### Archivos

| Ruta | Para qué sirve |
|---|---|
| `fichas/*.json` | un archivo por edificio con medidas, colores y textos |
| `dados/mapas/*.json` | calles alrededor del terreno, en metros |
| `versoes/opus`, `astra`, `fable` | las tres escenas |
| `comum/` | three.js (licencia MIT), la fuente Sora (SIL OFL) y la página que abre la escena |
| `ferramentas/mapa.py` | descarga el mapa de OpenStreetMap |
| `ferramentas/maquete.mjs` | valida la ficha y genera imágenes o video |
| `PEDIDO.md` | la petición para crear otra versión |
| `testes/rodar.sh` | 9 pruebas |

### La ficha

Copia `fichas/vinhedo-21.json`. `andares` cuenta los pisos **por encima de la planta baja**. `giro_graus` gira el edificio. Con 0, la fachada queda orientada al sur. Las tres versiones admiten los tipos de techo `"duas aguas"` y `"laje plana"`. Si un valor está fuera del rango permitido, el programa lo rechaza e indica el nombre del campo.

## Gastar poco, o nada

La IA solo completa la ficha. El mapa y el video salen de programas en tu computadora.

**Sin IA:** copia la ficha, edítala en un editor de texto y ejecuta:

```bash
cp fichas/vinhedo-21.json fichas/meu.json        # edita medidas, pisos, colores y frases
python3 ferramentas/mapa.py LATITUDE LONGITUDE dados/mapas/meu.json
node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --versao opus --folha
```

Revisa las fotos y repite la última línea sin `--folha` para generar el video.

**Con un modelo más pequeño:** abre la carpeta del kit con `claude --model haiku` y envía la foto del edificio, la posición en el mapa y las medidas. Si cuenta mal, prueba `claude --model sonnet`. Opus solo hace falta para crear una escena nueva.

Estimación, no medida: de 20 a 40 mil tokens nuevos por edificio, sin contar la relectura de la conversación. Haiku, Sonnet y DeepSeek todavía no se han probado en este kit.

## El proceso, de principio a fin

🧠 tú · 🤖 Claude Code o Codex · ⚙️ programa

| # | Paso | Quién | Comando |
|---|---|---|---|
| 1 | Indicar la dirección, las medidas, los colores y los textos | 🧠 | — |
| 2 | Descargar el mapa (latitud y longitud del centro del terreno) | ⚙️ | `python3 ferramentas/mapa.py -25.43050 -49.26780 dados/mapas/meu.json` |
| 3 | Crear la ficha a partir del ejemplo | 🤖 | `cp fichas/vinhedo-21.json fichas/meu.json` y editar |
| 4 | Ver las imágenes para revisar la escena | 🧠 | `node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --versao todas --folha` |
| 5 | Generar los videos | ⚙️ | el mismo comando, sin `--folha` → `saida/meu/<versao>/video.mp4` |
| 6 | Elegir la versión y terminar en el editor de video | 🧠 | — |

Si no tienes tarjeta gráfica, añade `--sem-gpu` (el proceso será mucho más lento). Pruebas con `bash testes/rodar.sh` → `9/9`.

## Cómo se crearon las tres versiones (13/12/2026)

Se usaron la misma petición, la misma ficha y el mismo mapa. Se hizo una ronda por IA, las tres a la vez.

| | Opus 5.5 (medio) | Astra 6.3 (medio) | Fable 5.2 (alto) |
|---|---|---|---|
| Tiempo para crear la escena | 8 min 1 s | 3 min 53 s | 30 min 56 s |
| Rondas de corrección, según la IA | 4 | 3 | 4 |
| Tiempo para generar el video | 18 s | 7 s | 11 s |
| Límite conocido | el nombre de la calle aparece cortado en parte del video | mapa oscuro; el nombre de la calle desaparece cuando el edificio se eleva; solo dos tipos de techo | al principio se ve poca calle; el nombre de la calle puede desaparecer antes del final; si el edificio es bajo, el pin toca el texto por un instante |

Después de la prueba, se añadió una franja oscura detrás del crédito del mapa en la versión de Opus. Todo lo demás quedó tal como lo entregó cada IA. El resultado corresponde únicamente a esta prueba.

## Licencia

El código tiene licencia MIT. Los mapas son © colaboradores de OpenStreetMap y tienen licencia ODbL. Mantén el crédito en pantalla. Los edificios de los ejemplos son ficticios.

INEMA.CLUB · https://inema.club
