# Medição local do protótipo

Execução: 23 de dezembro de 2026.
Ambiente: macOS ARM64, Node.js v26.15.1.
Servidor e clientes compartilham mesmo processo.
Cada cenário executou durante doze segundos.
Preparação foi acelerada no harness isolado.

| Medida | Um humano | Oito humanos |
|---|---:|---:|
| Agentes bots | 7 | 0 |
| Animais comuns | 60 | 60 |
| Entidades totais | 68 | 68 |
| Atualizações simuladas | 359 | 360 |
| Simulação média | 0,672 ms | 0,560 ms |
| Simulação p95 | 0,995 ms | 0,598 ms |
| CPU do processo¹ | 9,7% | 11,0% |
| Memória residente | 134,0 MB | 155,3 MB |
| Payload recebido total² | 23,4 KiB/s | 177,6 KiB/s |

¹ Percentual relativo a um núcleo.
Inclui clientes sintéticos e servidor juntos.
² Soma de todas conexões participantes.
Exclui overhead dos frames, TCP e TLS.

Medição curta não substitui testes prolongados.
Dados não garantem capacidade em hospedagem gratuita.
Render possui hardware e limites diferentes.

Reproduza utilizando `npm run load`.
