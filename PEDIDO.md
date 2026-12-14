# O pedido que as três IAs receberam

Use este texto para pedir a sua própria versão da cena. As três do kit partiram dele, com um quadro de imagens de um vídeo de referência de câmera, que não vai no repositório. Aqui o movimento está descrito em palavras.

---

Construa em three.js uma cena vertical de 5 s (1080×1920, 30 fps) para abrir um anúncio de prédio. Crie só a pasta `versoes/<nome>/`, com o arquivo `cena.js`.

## O que acontece
1. 0 a 1 s: mapa de ruas visto de cima, com nomes de rua no chão, terreno tracejado e o nome do prédio escrito no chão. Um pino cai no terreno, com anel de impacto.
2. 1 a 3,5 s: o prédio sobe andar por andar e recebe o telhado, enquanto a câmera desce e se aproxima num movimento só, contínuo.
3. 3,5 a 5 s: prédio pronto, inteiro no quadro, com a câmera quase parada.
4. Textos da ficha no terço de cima: linha 1 perto de 0,4 s, linha 2 perto de 1,4 s, nota pequena junto. Crédito do mapa pequeno e legível no rodapé.

## Regras
- Prédio, textos e cores saem de `ficha.json`. Trocar a ficha muda a cena sem mexer no código. O mapa vem de `dados/mapa.json`.
- O quadro depende só do tempo `t`: mesmo `t`, mesma imagem, em qualquer ordem. Nada de relógio ou sorteio sem semente.
- Luz de fim de tarde com sombra real e material de maquete bem acabada. Nada de prédio preto ou estourado.
- Texto nunca cortado, nunca coberto pelo pino ou pelo prédio, legível no celular.
- Câmera sem tranco e sem vai e volta.
- Sem biblioteca nova e sem internet. Não mude `comum/`, `ferramentas/`, `dados/` nem `fichas/`.

## Contrato com o programa
`cena.js` é um módulo. Ele lê `fetch('ficha.json')` e `fetch('dados/mapa.json')`, importa `three` e, quando estiver pronto, define:

```js
window.FILME = { duracao: 5, fps: 30, async foto(t, qualidade) { /* desenha o instante t e devolve canvas.toDataURL('image/jpeg', qualidade) */ } };
window.PRONTO = true;
```

Olhe as fotos e corrija até ficar bom. Termine dizendo o que não ficou bom.
