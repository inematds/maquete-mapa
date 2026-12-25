# Maquete no Mapa

[![Maquete no Mapa: o seu prédio sobe andar por andar](guia/assets/banner.jpg)](https://inematds.github.io/maquete-mapa/guia/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## O que é

O Maquete no Mapa é um kit grátis que transforma a ficha de um prédio num vídeo vertical de 5 segundos, sem som. O pino cai no mapa de ruas de verdade e a maquete 3D sobe andar por andar. Serve para quem vende imóvel na planta, para construtora pequena e para quem faz vídeo para clientes. Traz três versões da mesma cena, criadas por três IAs (Opus 5.5, Astra 6.3 e Fable 5.2). Você precisa de um computador e do Claude Code ou do Codex, com a assinatura do Claude ou do ChatGPT. Testado em Linux; Windows e Mac ainda não.

## 📖 Guia de uso

Guia completo, com as três versões: **https://inematds.github.io/maquete-mapa/guia/** · Construir do zero: [PLAYBOOK.md](PLAYBOOK.md)

## Para começar sem programar

Abra o Claude Code ou o Codex numa pasta sua e cole:

```text
Leia o repositório https://github.com/inematds/maquete-mapa (README.md e fichas/vinhedo-21.json). Quero o vídeo de 5 segundos do meu prédio subindo no mapa. Antes de instalar ou criar qualquer coisa, me diga em linguagem simples o que falta no meu computador e espere o meu sim. Depois me pergunte, uma coisa de cada vez: nome do prédio, cidade e endereço do terreno, largura e fundo, quantos andares acima do térreo, quantas janelas por andar, se tem sacada, se o telhado é de duas águas ou plano, as cores, e as duas frases que aparecem na tela. Se eu não souber uma medida, diga que é estimativa e peça a minha confirmação; não invente. Ache a latitude e a longitude do terreno comigo, baixe o mapa, crie a minha ficha sem mudar os exemplos e me mostre a ficha em linguagem simples antes de gerar. Com o meu sim, gere fotos de conferência e depois o vídeo nas três versões, e me diga onde estão os arquivos. Se for um prédio de verdade, mesmo que ainda não construído, o aviso na tela deve ser "maquete ilustrativa".
```

## O que ele não faz

- Não faz o anúncio inteiro: são 5 segundos de abertura, sem música, planta, preço ou contato.
- Não copia fachada curva nem planta que não seja retangular.
- Não substitui o projeto aprovado: é maquete ilustrativa.

## Quanto custa

O guia, o kit, os programas e o mapa são grátis. Para a IA preencher a ficha por você, é preciso ter a assinatura do Claude ou do ChatGPT: confira o preço no site oficial. O kit não cobra por vídeo, e dá para fazer tudo sem IA, editando a ficha à mão.

- **🧠 IA:** Pergunta os dados do prédio, preenche a ficha e roda os programas por você. Isso gasta o limite do seu plano. Criar uma cena nova gasta mais.
- **⚙️ Programa, sem IA:** Baixa as ruas, confere a ficha e gera as fotos e o vídeo no seu computador. Não gasta IA, nem se você repetir o vídeo à mão.
- **🔌 Serviço externo:** Só o Overpass, serviço público que entrega as ruas do OpenStreetMap. É grátis e não pede chave. Os dois mapas de exemplo já vêm no kit.

## O que vem no kit

Este kit serve para mostrar um prédio que ainda não existe subindo no mapa real da cidade, num vídeo vertical de 5 segundos para abrir o seu anúncio. Para isso, você recebe:

**As peças principais**

- **[Fichas de prédio](fichas)**: guardam medidas, andares, janelas, telhado, cores e frases; são três prédios fictícios para copiar e trocar os dados.
- **[Programa do mapa](ferramentas/mapa.py)**: baixa as ruas em volta do terreno, mostra a rua mais próxima e avisa se o ponto está perto demais dela.
- **[Programa do vídeo](ferramentas/maquete.mjs)**: confere a ficha, aponta o campo errado e gera fotos de conferência ou o vídeo de 5 segundos, sem som.
- **[Três versões da cena](versoes)**: mostram o pino caindo no mapa e o prédio subindo andar por andar, cada uma no estilo da IA que a criou.

**O que vem junto**

- **[Dois mapas prontos](dados/mapas)**: trazem as ruas do centro de Bento Gonçalves e de Curitiba, para testar os exemplos sem baixar outro mapa.
- **[Pedido para criar outra cena](PEDIDO.md)**: explica à sua IA o que acontece em cada segundo e as regras para ela montar uma versão nova.
- **[Playbook](PLAYBOOK.md)**: ensina o caminho da instalação ao vídeo, com uma conferência por passo e o que fazer quando der errado.
- **[Testes do kit](testes/rodar.sh)**: rodam 9 conferências: ficha errada é recusada, as três versões abrem e o mapa sai com as medidas certas.
- **[Base da cena](comum)**: reúne a página que abre a cena, a letra dos textos e o three.js, a biblioteca que desenha em 3D.

---

## Instalação técnica

### Pré-requisitos

- Node.js 20 ou mais novo, Python 3.8 ou mais novo, FFmpeg e Playwright com o Chromium.
- Testado em Linux ARM64 (Ubuntu) com Node 24, Python 3.12 e placa NVIDIA GB10, em 13/12/2026. Windows e macOS não foram testados.

```bash
git clone https://github.com/inematds/maquete-mapa && cd maquete-mapa
npm install -g playwright && npx playwright install --with-deps chromium
node ferramentas/maquete.mjs --versao todas      # exemplo pronto
```

### Arquivos

| Caminho | Para que serve |
|---|---|
| `fichas/*.json` | um arquivo por prédio: medidas, cores e textos |
| `dados/mapas/*.json` | ruas em volta do terreno, em metros |
| `versoes/opus`, `astra`, `fable` | as três cenas |
| `comum/` | three.js (licença MIT), fonte Sora (SIL OFL) e a página que abre a cena |
| `ferramentas/mapa.py` | baixa o mapa do OpenStreetMap |
| `ferramentas/maquete.mjs` | confere a ficha e gera fotos ou vídeo |
| `PEDIDO.md` | o pedido para criar outra versão |
| `testes/rodar.sh` | 9 testes |

### A ficha

Copie `fichas/vinhedo-21.json`. `andares` conta os andares **acima do térreo**. `giro_graus` vira o prédio: 0 deixa a frente para o sul. Telhados garantidos nas três versões: `"duas aguas"` e `"laje plana"`. Valor fora do limite é recusado, com o nome do campo.

## Gastar pouco, ou nada

A IA só preenche a ficha. O mapa e o vídeo saem de programas no seu computador.

**Sem IA:** copie a ficha, edite num editor de texto e rode:

```bash
cp fichas/vinhedo-21.json fichas/meu.json        # edite medidas, andares, cores e frases
python3 ferramentas/mapa.py LATITUDE LONGITUDE dados/mapas/meu.json
node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --versao opus --folha
```

Confira as fotos e repita a última linha sem `--folha` para gerar o vídeo.

**Com um modelo menor:** abra a pasta do kit com `claude --model haiku` e mande a foto do prédio, a posição no mapa e as medidas. Se ele contar errado, tente `claude --model sonnet`. O Opus só faz falta para criar uma cena nova.

Estimativa, não medida: 20 a 40 mil tokens novos por prédio, fora a releitura da conversa. Haiku, Sonnet e DeepSeek ainda não foram testados neste kit.

## O processo, do início ao fim

🧠 você · 🤖 Claude Code ou Codex · ⚙️ programa

| # | Passo | Quem | Comando |
|---|---|---|---|
| 1 | Dizer endereço, medidas, cores e textos | 🧠 | — |
| 2 | Baixar o mapa (latitude e longitude do centro do terreno) | ⚙️ | `python3 ferramentas/mapa.py -25.43050 -49.26780 dados/mapas/meu.json` |
| 3 | Criar a ficha a partir do exemplo | 🤖 | `cp fichas/vinhedo-21.json fichas/meu.json` e editar |
| 4 | Ver fotos de conferência | 🧠 | `node ferramentas/maquete.mjs --ficha fichas/meu.json --mapa dados/mapas/meu.json --versao todas --folha` |
| 5 | Gerar os vídeos | ⚙️ | o mesmo comando, sem `--folha` → `saida/meu/<versao>/video.mp4` |
| 6 | Escolher a versão e terminar no editor de vídeo | 🧠 | — |

Sem placa de vídeo, acrescente `--sem-gpu` (bem mais lento). Testes: `bash testes/rodar.sh` → `9/9`.

## Como as três versões nasceram (13/12/2026)

Mesmo pedido, mesma ficha e mesmo mapa; uma rodada por IA, as três ao mesmo tempo.

| | Opus 5.5 (médio) | Astra 6.3 (médio) | Fable 5.2 (alto) |
|---|---|---|---|
| Tempo para criar a cena | 8 min 1 s | 3 min 53 s | 30 min 56 s |
| Rodadas de correção, pelo relato da IA | 4 | 3 | 4 |
| Tempo para gerar o vídeo | 18 s | 7 s | 11 s |
| Limite conhecido | nome da rua aparece cortado em parte do vídeo | mapa escuro; nome da rua some quando o prédio sobe; só dois telhados | começo mostra pouca rua; o nome da rua pode sumir antes do fim; em prédio baixo o pino encosta no texto por um instante |

Depois do teste, a versão Opus ganhou uma faixa escura atrás do crédito do mapa. O resto está como cada IA entregou. É o resultado de um teste, não uma nota geral das IAs.

## Licença

Código: MIT. Mapas: © colaboradores do OpenStreetMap, licença ODbL; mantenha o crédito na tela. Prédios dos exemplos são fictícios.

INEMA.CLUB · https://inema.club
