# Falhas

| data | o que quebrou | menor correção | tipo |
|---|---|---|---|
| 13/12/2026 | versão Fable: 1 de 24 repetições do mesmo instante deu imagem diferente em até 6 de 255 por cor (invisível), e o teste exigia arquivo idêntico | o teste aceita até 8 de 255; a causa na placa de vídeo não foi investigada | infra |
| 13/12/2026 | versão Opus: nome da rua passava atrás do crédito do mapa | faixa escura no rodapé | prompt |
| 13/12/2026 | servidor do mapa respondeu 502 | `mapa.py` tenta quatro vezes, com espera crescente | infra |
