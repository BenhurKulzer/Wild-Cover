# SDD ledger — plan: 2026-12-23-animal-agents.md

Execução aprovada diretamente pelo usuário.
Plano e desenho foram revisados juntos.
Pre-flight: Game alimenta AnimalRoom e cliente.
Pre-flight: contratos compartilhados mantêm interfaces consistentes.
Ruling: sem Git existente; preservar diretório atual.
Ruling: execução nativa autorizada; dispensar nova confirmação.
Task 1: iniciada com testes das regras.

Task 1: complete — regras, bots, combate, extração.
Task 2: complete — salas, privacidade, reconexão.
Task 3: complete — floresta, interface, previsão.
Task 4: complete — build e Playwright produção.
Correção: reserva persistente antes do primeiro ingresso.
Correção: recompensas privadas removidas dos eventos públicos.
Correção: tocas vazias exigem investigação contínua.
Verificação: 14 testes Vitest aprovados inicialmente.
Verificação: teste adicional confirma progresso dos bots.
Verificação: dois testes Playwright produção aprovados.
Benchmark: 68 entidades; cenários 1/8 humanos.
Revisão final independente em andamento.

Final review: três problemas importantes corrigidos.
Final: fixed teletransporte — regressão RED→GREEN.
Final: fixed reconexão atravessando reinício — RED→GREEN.
Final: fixed timestamp excedente — regressão RED→GREEN.
Suite final: 18/18 testes Vitest aprovados.
Revisão não identificou falhas críticas adicionais.
Nenhum item menor foi adiado pelo revisor.
Compensação histórica permanece limitação documentada do protótipo.
Publicação externa permanece próxima ação separada.

Verificação final: 18 testes Vitest aprovados.
Verificação final: dois Playwright produção aprovados.
Compilação TypeScript e build aprovados.
Prévia local respondeu HTTP 200.
Saúde Colyseus respondeu status ok.
Arquivos preservados no diretório autorizado original.
Git inexistente; integração de branch inaplicável.

Correção posterior: movimentação e câmera fluidas.
Reprodução: loop visual variava velocidade em 2,37×.
Correção: renderização interpolada entre passos fixos.
Correção: comandos confirmados somente após simulação.
Correção: câmera acompanha referência suavizada única.
Cobertura: 60/120/144 Hz e latência variável.
Playwright: dois testes de produção aprovados.
Esperas assíncronas substituem atrasos fixos frágeis.

Combate e equipamentos: implementação integrada.
Mira segue cursor independentemente da locomoção.
Câmera usa coordenadas absolutas, horizontal/vertical.
Botão direito e Alt+arraste controlam órbita.
Arma visível: tiro, recarga e reabastecimento.
Telefone acompanha hack; lupa acompanha investigação.
Escolha animal preserva população pública existente.
Confirmação de dano enviada somente ao atacante.
Vida possui indicação imediata e trilha animada.
Verificação: 39 testes unitários/integrados aprovados.

Validação integrada final: 39 testes aprovados.
Navegador: três testes de produção aprovados.
Inclui seleção de raposa e câmera orbital.
Inclui primeiro disparo livre e recarga.
Capturas reais confirmam arma visível equipada.
Compilação TypeScript e produção aprovadas.

Controles atualizados conforme solicitação posterior.
A/D giram câmera sem deslocar animal.
W/S avançam e recuam pela câmera.
Espaço também dispara na mira atual.
Dez regressões cobrem teclas e FPS.
Suíte atual: 49 testes aprovados.

Controles revisados novamente conforme preferência atual.
A/D restaurados como deslocamento lateral normal.
Mouse gira câmera acompanhando mira alinhada.
Clique captura cursor sem perder disparo.
Espaço continua funcionando para disparar.
Escape libera cursor e abre menu.
Teste de rede usa trajeto desobstruído.

Correção final: Escape alterna menu explicitamente.
Regressão reproduzida antes da correção.
Suíte final: 58 testes aprovados.
Build de produção e TypeScript aprovados.
Git inicializado em main por autorização.
Origin configurado para BenhurKulzer/Wild-Cover.
Histórico dividido em Conventional Commits ingleses.
Push da branch main autorizado explicitamente.

Cenário final de navegador aprovado.
Câmera, espaço, clique, recarga e Escape validados.
Dois cenários anteriores de interface também aprovados.
