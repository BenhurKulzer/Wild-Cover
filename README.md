# Wild Cover — operação bicho solto

Shooter 3D multiplayer para navegador.
Oito agentes entre sessenta animais comuns.
Bots agentes completam vagas não preenchidas.
Escolha coelho, raposa ou guaxinim inicialmente.
Missões permitem vencer sem eliminar adversários.

## Executar versão local

Requer Node.js 22.12 ou superior.
Recomendação: Node.js 24 LTS instalado.

```sh
npm ci
npm run dev
```

Abra http://127.0.0.1:5173 no navegador.
Servidor Colyseus escuta porta 2567.
Compartilhe convite pelo botão da sala.
Convite local funciona neste mesmo computador.
Outros computadores exigem endereço acessível comum.

## Controles e regras

- W/S: avançar e recuar pela câmera.
- A/D: andar normalmente para os lados.
- Setas repetem esses mesmos controles.
- Shift: correr consumindo sua energia.
- Mouse: controlar câmera e mira juntas.
- Clique esquerdo ou espaço: disparar.
- Clique no cenário captura cursor.
- Escape libera cursor e abre menu.
- E pressionado: interagir sem se movimentar.
- R: recarregar arma com munição disponível.

Preparação dura trinta segundos iniciais.
Disputa dura até seis minutos.
Três informações liberam solicitação de extração.
Extração exige vinte segundos na zona.
Dano reinicia contagem atualmente em andamento.
Sair da zona cancela solicitação ativa.
Primeira extração encerra rodada com vitória.
Sem extrações, maior pontuação sobrevivente vence.
Empates favorecem obtenção anterior daquela pontuação.
Sem progresso, rodada termina em empate.
Resultados duram dez segundos antes do reinício.

Transmissores exigem oito segundos de interação.
Animal segura telefone durante essa atividade.
Mensageiro exige três segundos de interação.
Encontre mensageiro pelo marcador móvel amarelo.
Esconderijos exigem investigar três tocas possíveis.
Animal utiliza lupa durante investigação.
Uma toca contém informação daquele agente.
Objetivos não são consumidos por adversários.
Cada missão recompensa uma única vez.
Eliminar alvo secreto concede informação adicional.
Outras eliminações apenas removem concorrentes ativos.
Personagens possuem cem pontos de vida.
Cada disparo causa quarenta pontos de dano.
Carregador comporta seis disparos consecutivos.
Caixas indicadas no mapa reabastecem reservas.
Armas aparecem durante disparos e recargas.
Reabastecimento também apresenta arma equipada.
Acertos confirmados exibem marcador e dano.
Barra de vida destaca dano recebido.

## Verificar implementação e produção

```sh
npm test
npm run typecheck
npx playwright install chromium
npm run test:e2e
npm run build
npm start
```

Produção atende http://localhost:2567 por padrão.
Variável PORT modifica porta de escuta.
Mesmo processo serve cliente e WebSocket.
Variável VITE_SERVER_URL permite servidor separado.
Seu valor precisa existir durante compilação.
Exemplo publicado: `wss://seu-servidor.onrender.com`.

## Medir simulação e tráfego

```sh
npm run load
```

Harness executa dois cenários locais isolados.
Primeiro: um humano, sete agentes bots.
Segundo: oito humanos, nenhum agente bot.
Ambos simulam sessenta animais comuns adicionais.
Relatório inclui CPU, memória e duração das atualizações.
Também mede bytes recebidos via WebSocket.
Contagem exclui overhead TCP, TLS e frames.
Processo inclui servidor e clientes sintéticos.
Medição local não garante capacidade na nuvem.

## Hospedar gratuitamente no Render

Arquivo render.yaml descreve serviço único gratuito.
Nenhuma publicação externa foi realizada automaticamente.

1. Publique projeto num repositório Git próprio.
2. Conecte repositório ao painel do Render.
3. Crie Blueprint utilizando arquivo render.yaml.
4. Confirme plano Free antes da publicação.
5. Aguarde compilação e teste endereço HTTPS.

Render disponibiliza WebSocket no mesmo endereço.
Servidor respeita porta fornecida pelo ambiente.
Salas e resultados permanecem somente em memória.
Reiniciar processo descarta partidas em andamento.
Plano gratuito pode suspender instâncias ociosas.
Franquías e disponibilidade dependem do provedor.
Confira condições: https://render.com/docs/free.

## Arquitetura e limitações conhecidas

Servidor decide movimentação, dano e recompensas.
Colyseus sincroniza exclusivamente estado público permitido.
Mensagens individuais carregam missões e alvos.
IDs públicos não distinguem agentes secretos.
Cliente prevê movimentação e reconcilia posição oficial.
Renderização interpola passos entre atualizações de rede.
Câmera utiliza referência suavizada compartilhada.
Detalhes disponíveis em docs/movement.md.
Outros personagens usam interpolação visual contínua.
Reconexão reserva personagem durante quinze segundos.
Entrada após preparação aguarda próxima rodada.
Ausência de humanos encerra simulação após tolerância.

Primeira versão utiliza geometria e áudio procedurais.
Três espécies começam com atributos iguais.
Bots usam percepção simplificada e navegação compartilhada.
Combate ainda não possui compensação histórica de latência.
Interface adapta telas pequenas, controles exigem teclado.
Sem contas, classificação persistente ou migração distribuída.
Publicação pública exigirá medir capacidade real.
