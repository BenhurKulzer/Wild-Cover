# Correção da fluidez visual

Movimento visual dependia dos envios de rede.
Teste determinístico registrou oscilação de 2,37×.
Reconciliação confirmava comandos ainda não simulados.
Câmera suavizava posição, mantendo mira desacoplada.
Isso produzia mudanças indesejadas de enquadramento.

Predição agora utiliza passos fixos compartilhados.
Renderização interpola posições entre esses passos.
Monitor não fica limitado à frequência de rede.
Servidor confirma cada comando após simulação.
Comandos recebidos juntos mantêm ordem original.
Correções pequenas dissipam ao longo dos quadros.
Câmera acompanha referência suavizada única.
Personagem local dispensa segunda interpolação redundante.

Testes exercitam loop real de animação.
Cobrem monitores de 60/120/144 Hz.
Também simulam latência e chegadas agrupadas.
Enquadramento permanece estável durante deslocamento constante.

Reprodução automatizada da falha corrigida:

```sh
npm test -- tests/movement.test.ts
```

## Controles atuais do jogo

A/D movimentam animal para os lados.
W/S avançam e recuam pela câmera.
Mouse controla câmera e mira alinhadas.
Clique captura cursor e dispara.
Escape libera cursor e abre menu.
Espaço ou clique esquerdo disparam.
Movimento permanece independente da frequência visual.
Menu bloqueia movimento, rotação e disparos.

Captura utiliza API nativa quando disponível.
Sem captura, coordenadas absolutas continuam válidas.
