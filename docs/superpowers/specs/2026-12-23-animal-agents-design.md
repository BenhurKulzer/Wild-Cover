# Agentes animais: proposta inicial

Status: aprovado; protótipo implementado e validado.

## Intenção e decisões confirmadas

Shooter multiplayer 3D para navegador.
Animais comuns escondem agentes disfarçados.
Missões e observação incentivam encontros.
Extração define vitória principal da rodada.
Eliminar será opcional, oferecendo vantagens.
Bots agentes completam oito vagas totais.
Animais comuns existem além dessas vagas.

Three.js renderiza mundo e personagens.
Vite executa desenvolvimento do cliente.
Vitest verifica regras e integrações pertinentes.
Playwright verifica partidas entre navegadores.
Colyseus gerencia salas e sincronização.
Node.js executa servidor em TypeScript.
Hospedagem própria evita assinatura Colyseus Cloud.

## Escopo proposto pelo construtor

Detalhes seguintes são propostas iniciais.
Valores precisam de testes jogáveis.

Primeira versão prioriza computadores com mouse.
Câmera acompanha personagem em terceira pessoa.
Visual utiliza animais geométricos estilizados.
Floresta compacta contém lago e tocas.
Cenário apresenta cobertura e caminhos alternativos.
Três espécies oferecem diversidade visual inicial.
Velocidades e resistência começam iguais.
Diferenças entre espécies ficam para depois.

Cada sala contém oito agentes.
Sessenta animais comuns completam cenário.
Jogadores usam nomes na interface privada.
Personagens exibem aparência animal compartilhada.
Bots comuns também recebem acessórios semelhantes.
Nenhuma marca pública identifica jogadores humanos.

## Entrada e ciclo das partidas

Jogador escolhe apelido e entra automaticamente.
Também poderá compartilhar código da sala.
Uma pessoa já permite iniciar partida.
Bots agentes ocupam vagas não preenchidas.
Outros humanos entram durante preparação.
Entradas tardias aguardam próxima preparação.
Fila aguardando não recebe informações secretas.

Preparação dura trinta segundos iniciais.
Ataques ficam bloqueados durante preparação.
Disputa dura até seis minutos.
Resultados permanecem durante dez segundos.
Depois, sala inicia nova preparação.
Último humano mantém janela de reconexão.
Após tolerância, ausência humana encerra simulação.
Servidor não mantém partidas somente artificiais.

## Missões e informações individuais

Cada agente recebe três missões iniciais.
Todas permanecem disponíveis durante disputa.
Cada missão concluída concede uma informação.
Conclusão individual não esgota objetivo compartilhado.
Cada missão recompensa somente uma vez.
Informações ficam limitadas a três unidades.
Caçadas podem substituir missões ainda pendentes.

Entrega exige seguir determinado animal mensageiro.
Mensageiro percorre trajeto com paradas predefinidas.
Interação próxima durante três segundos intercepta pacote.

Transmissor exige interação durante oito segundos.
Agente permanece dentro do alcance indicado.
Movimento ou dano cancela interação corrente.

Esconderijo distribui documentos entre três tocas.
Uma toca contém informação daquele agente.
Inspecionar toca exige três segundos contínuos.
Toca correta varia conforme agente designado.

Vigilância fica prevista para expansão posterior.
Primeira versão implementa três missões anteriores.
Locais variam entre pontos previamente validados.
Pontos precisam permitir acesso e fuga.

## Alvos secretos e combate

Cada agente recebe outro agente vivo.
Alvo nunca corresponde ao próprio agente.
Designação ocorre numa cadeia aleatória circular.
Descrição informa espécie, cores e acessório.
Animais comuns compartilham combinações de aparência.
Interface nunca revela localização exata automaticamente.

Eliminar alvo concede uma informação adicional.
Outras eliminações apenas removem concorrentes ativos.
Vítimas não deixam informações coletáveis inicialmente.
Após eliminação, cadeia remove agente eliminado.
Perseguidor recebe próximo integrante vivo disponível.
Último sobrevivente permanece sem alvo ativo.
Ainda precisa cumprir requisitos de extração.

Agentes possuem cem pontos de vida.
Disparos causam quarenta pontos de dano.
Três acertos eliminam agente saudável.
Intervalo mínimo entre disparos: quatrocentos milissegundos.
Carregador comporta seis disparos consecutivos.
Reserva inicial contém doze munições adicionais.
Recarga leva dois segundos completos.
Dois pontos reabastecem reservas pelo cenário.
Reposição exige três segundos de interação.
Limite individual continua dezoito munições totais.
Mesmo ponto possui recarga individual de vinte segundos.

Disparos utilizam teste instantâneo de trajetória.
Coberturas bloqueiam tiros e deslocamento.
Servidor verifica munição, intervalo e colisões.
Cliente nunca decide danos ou eliminações.
Disparos alertam região durante cinco segundos.
Animais próximos fogem ao ouvir tiros.
Acertar animal comum também denuncia região.
Animais comuns sobrevivem e fogem inicialmente.
Agentes eliminados não retornam naquela rodada.
Espectadores acompanham câmera fixa da arena.
Estado privado dos sobreviventes permanece oculto.

## Extração e resolução dos empates

Três informações habilitam solicitar extração.
Agente escolhe uma entre duas zonas.
Solicitação anuncia região aos concorrentes ativos.
Contagem exige vinte segundos dentro da zona.
Dano reinicia contagem de vinte segundos.
Sair cancela solicitação atualmente em andamento.
Nova solicitação pode acontecer imediatamente.
Zonas aceitam solicitações simultâneas e independentes.
Primeira extração concluída encerra rodada inteira.

Cronômetro esgotado considera somente agentes vivos.
Maior quantidade de informações determina vencedor.
Empate favorece obtenção anterior daquela pontuação.
Mesmo instante usa ordem sorteada previamente.
Nenhum sobrevivente implica empate coletivo.
Todos zerados também implicam empate coletivo.
Não existe prorrogação nesta primeira versão.

## Bots e comportamento animal

Animais comuns caminham, pausam e comem.
Também descansam e reagem aos disparos.
Pontos navegáveis restringem trajetos possíveis.
Bots evitam árvores, pedras e água.
Deslocamento usa colisões simplificadas compartilhadas.

Agentes bots alternam disfarce e objetivos.
Podem investigar, perseguir, combater e extrair.
Utilizam mesmos comandos dos jogadores humanos.
Percepção depende de alcance e obstáculos.
Audição recebe eventos locais de ruído.
Conhecimento nunca inclui identidades secretas automaticamente.
Reações possuem atrasos e erros controlados.
Aleatoriedade reproduzível permite testes das partidas.
Nenhum comportamento depende de modelos externos.

## Arquitetura e confidencialidade dos disfarces

Cliente apresenta gráficos, interface e áudio.
Servidor mantém simulação e estado oficiais.
Colyseus utiliza WebSocket entre cliente e servidor.
Código compartilhado define comandos e parâmetros.
Movimento local utiliza previsão e reconciliação.
Outros personagens recebem interpolação de posições.

Estado público contém aparências e movimentos.
Também contém ações visualmente perceptíveis.
Identidades, missões e alvos permanecem privados.
Servidor envia dados privados individualmente.
Estado público não distingue agentes secretos.
IDs públicos seguem mesmo formato indistinguível.
Identificadores de conexão nunca identificam personagens publicamente.
Seleção de atualizações não deve denunciar agentes.

Simulação começa em trinta atualizações por segundo.
Rede começa em vinte atualizações por segundo.
São parâmetros iniciais, sujeitos a medição.
Decisões animais usam frequência reduzida independente.
Movimento contínuo mantém simulação e colisões consistentes.
Animações decorativas executam apenas no navegador.
Reinício de servidor descarta rodada atual.
Reconexão permite recuperar personagem durante quinze segundos.
Nesse intervalo, personagem permanece vulnerável e imóvel.
Depois, bot assume comandos restantes da rodada.
Retorno posterior aguarda próxima rodada disponível.

## Opções consideradas e escolha

Colyseus oferece salas e sincronização prontas.
Foi opção escolhida pelo usuário.
Socket.IO oferece eventos, salas e reconexão.
Exigiria desenvolver sincronização específica das entidades.
ws oferece transporte WebSocket mais básico.
Exigiria também gerenciar ciclo das conexões.
Geckos.io oferece comunicação baseada em WebRTC.
Exigiria configuração adicional de conectividade UDP.
Rust permanece possibilidade para evolução posterior.
Não integra primeira implementação proposta aqui.

## Hospedagem proposta e limites

Desenvolvimento começa localmente, sem mensalidade contratada.
Publicação inicial pode utilizar Render gratuito.
Mesmo serviço pode servir cliente compilado.
Servidor respeitará porta fornecida pelo ambiente.
WebSocket utilizará conexão segura em publicação.
Uma instância inicial mantém salas em memória.
Redis e banco persistente ficam dispensados inicialmente.
Hospedagem gratuita possui limites e interrupções.
Capacidade real exige testes antes da publicação.
Nenhuma publicação externa está sendo realizada agora.

## Verificação e critérios de aceitação

Vitest verifica transições e cronômetros da rodada.
Também verifica missões, recompensas e eliminações.
Testes verificam ausência de vazamentos privados.
Testes verificam percepção limitada dos bots.
Playwright conecta dois navegadores numa sala.
Ambos observam posições e resultados consistentes.
Pessoa sozinha enfrenta sete agentes bots.
Todos sessenta animais comuns permanecem simulados.
Todas missões permitem vitória sem eliminações.
Extração conclui rodada e apresenta vencedor.
Nova rodada restaura população e objetivos.

Carga usa oito conexões com 68 personagens.
Registrar duração das atualizações, memória e tráfego.
Medir numa configuração de servidor documentada.
Não prometer capacidade antes dessas medições.

## Decisões delegadas ao construtor

Organização interna e nomes dos módulos.
Bibliotecas auxiliares e versões compatíveis atuais.
Geometria, cores e posicionamento dos obstáculos.
Pontos navegáveis e algoritmos de percurso.
Sons procedurais e componentes da interface.
Ajustes necessários após primeiras sessões jogáveis.
Mudanças significativas precisam retornar à discussão.
