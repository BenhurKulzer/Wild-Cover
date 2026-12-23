# Animal Agents Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Entregar primeira versão multiplayer jogável.

**Architecture:** Servidor controla simulação e segredos. Cliente Three.js recebe estado público interpolado. Colyseus administra salas e reconexão.

**Tech Stack:** TypeScript, Node.js, Colyseus, Three.js, Vite, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-animal-agents-design.md`

## Global Constraints

- Oito agentes, mais sessenta animais comuns.
- Preparação: 30s; disputa: 360s; resultados: 10s.
- Três informações; extração: 20s.
- Vida: 100; dano: 40; disparos: 400ms.
- Carregador: 6; reserva: 12; recarga: 2s.
- Reconexão: 15s; servidor decide acertos.
- Dados secretos enviados somente individualmente.
- Uma instância; publicação externa fica pendente.

## Review Focus

- Comandos inválidos não alteram simulação.
- Rodadas zeradas terminam em empate.
- Desconexão preserva janela do último humano.
- Espectadores não recebem identidades secretas.
- Travessia e tiros respeitam obstáculos compartilhados.

## Arquivos e responsabilidades

- `shared/protocol.ts`: contratos e constantes.
- `shared/world.ts`: cenário e colisões.
- `server/game.ts`: simulação independente de rede.
- `server/room.ts`: Colyseus e projeções públicas.
- `server/index.ts`: HTTP, WebSocket e arquivos compilados.
- `client/main.ts`: entrada e ciclo visual.
- `client/scene.ts`: cenário procedural e personagens.
- `client/network.ts`: conexão e reconexão.
- `client/ui.ts`: interface e comandos.
- `client/style.css`: identidade visual e responsividade.
- `tests/game.test.ts`: regras e confidencialidade.
- `tests/multiplayer.spec.ts`: navegadores reais.
- `scripts/load.ts`: medição com oito conexões.

### Task 1: Simulação autoritativa

**Interfaces:** `Game(seed, config)`, `join(session, name)`, `input(session, command)`, `tick(dt)`, `publicSnapshot()`, `privateSnapshot(session)`.

- [x] Configurar TypeScript, Vite e Vitest.
- [x] Escrever testes de população e privacidade.
- [x] Executar testes antes da implementação.
- [x] Implementar missões, bots, combate e extração.
- [x] Testar cronômetros, empates e comandos inválidos.
- [x] Testar colisões e limites de recompensas.

### Task 2: Salas e transporte

**Interfaces:** `AnimalRoom` recebe `input`, transmite `snapshot` e `personal`. HTTP expõe `/health` e cliente compilado.

- [x] Integrar Colyseus com simulação independente.
- [x] Limitar mensagens e validar entradas.
- [x] Implementar reconexão e entrada tardia.
- [x] Verificar conexões reais e projeções privadas.

### Task 3: Cliente Three.js

**Interfaces:** `ForestScene.update(snapshot, personal, dt)`, `connect(name, roomId?)`, `UI.render(snapshot, personal)`.

- [x] Construir floresta procedural e animais estilizados.
- [x] Implementar câmera, movimento e mira.
- [x] Implementar previsão e correção de movimento.
- [x] Integrar missões, alvo, extração e resultados.
- [x] Criar lobby, instruções e controles acessíveis.
- [x] Verificar redimensionamento e falhas de conexão.

### Task 4: Validação e execução

**Interfaces:** `npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run test:e2e`, `npm run load`.

- [x] Executar checagem estática e testes.
- [x] Testar dois navegadores na mesma sala.
- [x] Testar ausência de segredos públicos.
- [x] Testar missão, extração e reinício.
- [x] Medir oito conexões e 68 personagens.
- [x] Inspecionar imagem real da interface.
- [x] Documentar execução e publicação Render.

## Execução autorizada

Usuário aprovou documento e início imediato.
Execução nativa seguirá nesta mesma sessão.
Repositório ainda não contém histórico Git.
Nenhum commit ou deploy será presumido.
