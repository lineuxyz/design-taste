# Benchmarks

[English](benchmarks.md) | Português | [Español](benchmarks.es.md)

Todo número aqui vem de um arquivo JSON commitado em [evals/results](../evals/results). Nada foi
arredondado para cima, e os casos em que a skill não fez diferença aparecem como tal.

## Resumo

| Execução | Tentativas | Aprovação, todas as checagens | Aprovação, sem as nossas métricas | slop-scan médio (saídas verificadas) | Tokens de saída |
|---|---|---|---|---|---|
| Haiku, skill injetada, 15 casos x 3 repetições | 90 | 53,3% -> 97,8% | 57,8% -> 100% | 83,0 -> 99,2 | +117% |
| Haiku, skill instalada (precisa disparar sozinha), 15 casos x 2 repetições | 60 | 63,3% -> 93,3% | 63,3% -> 93,3% | 90,0 -> 97,9 | +47% |
| Sonnet, skill injetada, 6 casos x 2 repetições | 24 | 83,3% -> 100% | 100% -> 100% | 95,5 -> 99,5 | +153% |

"Sem as nossas métricas" tira as checagens que medem coisas definidas pelo próprio pacote: a
nota do slop-scan e sua contagem de baixo contraste, e o regex "states contrast ratios" do caso
direction-card (o pedido não falava em razões de contraste; a skill é que manda informá-las).
Sobram a existência do arquivo, os requisitos literais do usuário e critérios avaliados pelo
Haiku, escritos antes das execuções finais. Dois desses critérios ainda ecoam regras da skill
(texto de botão com verbo e objeto em `tailwind-component`, remover prova inventada em
`polish-sloppy`); a tabela por caso indica isso.

Arquivos:

- [2026-12-01T2134-haiku-inject.json](../evals/results/2026-12-01T2134-haiku-inject.json) ([tabela](../evals/results/2026-12-01T2134-haiku-inject.md))
- [2026-12-01T1845-haiku-installed.json](../evals/results/2026-12-01T1845-haiku-installed.json) ([tabela](../evals/results/2026-12-01T1845-haiku-installed.md))
- [2026-12-01T1838-sonnet-inject.json](../evals/results/2026-12-01T1838-sonnet-inject.json) ([tabela](../evals/results/2026-12-01T1838-sonnet-inject.md))

## Método

- **Executor:** [evals/run.mjs](../evals/run.mjs), que roda o Claude Code 2.1.330 com `claude -p`,
  sem configurações do usuário, sem servidores MCP e com um system prompt neutro. Cada caso roda
  duas vezes por repetição: baseline (sem skill) e skill.
- **Modo inject:** o `SKILL.md` das duas skills e os arquivos de referência são anexados ao
  system prompt. Mede o efeito das instruções, supondo que sejam carregadas.
- **Modo installed:** as skills são copiadas para a pasta `.claude/skills/` do caso e vale o
  system prompt do próprio Claude Code; o agente tem que decidir carregar a skill. Na execução
  final, uma skill de design foi carregada em 16 de 20 tentativas de tarefas de UI no braço com
  skill (casos de construção, componente, polimento, guarda e direção) e em 0 das 10 tentativas de
  casos sem design ou de pergunta. Ela nunca carregou em `critique-sloppy` ("diga o que está
  errado no design"), o que é uma falha de disparo.
- **Modelos:** aliases `haiku` e `sonnet` do Claude Code 2.1.330 em 2026-12-01. Juiz: `haiku`.
- **Casos agênticos** (`tools: Read,Write,Edit,Bash,Glob,Grep`) rodam numa pasta temporária
  descartável. A partir da versão 2 do executor eles rodam com `--permission-mode acceptEdits`, o
  sandbox de sistema do Claude Code para o Bash (`sandbox.enabled`, gravações fora da pasta
  temporária falham) e memória automática desligada. As três execuções finais usaram esse
  sandbox. Os arquivos de resultado registram `runnerVersion` em `meta` a partir da versão 3; os
  arquivos do Haiku installed e do Sonnet não têm esse campo e saíram da versão 2 (com sandbox,
  mas as checagens `command` ainda herdavam o ambiente do processo pai). Uma iteração anterior
  (abaixo) rodou com `bypassPermissions`, antes dessa mudança.
- **Checagens** por caso estão em [evals/cases.json](../evals/cases.json):
  - `command`: roda o slop-scan deste repositório no arquivo gerado. Ele lê o arquivo como texto
    e nunca o executa. Desde a versão 3 o subprocesso recebe um ambiente limpo (só `PATH`); as
    checagens das execuções finais rodaram na versão 2 com o ambiente do pai, e só executaram o
    nosso próprio scanner.
  - `judge`: o Haiku avalia o arquivo gerado (ou a resposta) contra um critério escrito e
    devolve aprovado ou reprovado. Os casos de construção têm quatro: direção ligada ao produto
    (primeira fonte declarada não é padrão, nada de paleta roxa, nada de emoji como ícone, não
    serviria para outro produto), fora do template de landing page, sem prova social ou métrica
    inventada, contraste legível.
  - `regex` / `file_regex` / `max_words`: determinísticas.
- **Chrome headless dentro do sandbox:** alguns agentes renderizaram as próprias páginas para
  conferir (8 de 24 tentativas no Sonnet, 8 de 60 no Haiku installed, 18 de 90 no Haiku
  injetado). Isso rodou dentro do mesmo sandbox do Bash, em páginas que o agente tinha acabado de
  escrever.
- **Custo:** as três execuções finais custaram US$ 4,54 no total (Haiku inject US$ 1,02, Haiku
  installed US$ 0,64, Sonnet US$ 2,89), juízes incluídos. Somando a iteração anterior e os
  pilotos, o gasto total de benchmark deste pacote ficou em torno de US$ 5,7; as novas execuções após as
  revisões somaram US$ 0,66 (cerca de US$ 6,4 no total), abaixo do teto de US$ 15.

## Por caso, Haiku injetado (3 repetições por braço)

| Caso | Baseline | Skill | O que separou os dois |
|---|---|---|---|
| build-bakery | 33% | 100% | Baseline: julgado difícil de ler em 2 de 3 (o scanner também achou pares de baixo contraste em 1) |
| build-devtool | 0% | 67% | Baseline: contraste (2 de 3), métricas inventadas (2 de 3), layout de template (1 de 3). Skill: uma execução reprovou na checagem de baixo contraste do scanner |
| build-lawfirm | 67% | 100% | Baseline: uma execução julgada difícil de ler |
| build-fintech-dashboard | 0% | 100% | Baseline: só uma pilha de fontes do sistema (3 de 3), julgado difícil de ler (3 de 3), nota 68 no scan em 2 de 3 |
| build-portfolio | 0% | 100% | Baseline: prova inventada (3 de 3), baixo contraste segundo juiz e scanner (3 de 3) |
| tailwind-component | 33% | 100% | Baseline: o texto de botão "Choose Studio" não foi aceito como verbo e objeto específicos (2 de 3); esse critério ecoa a regra de texto da skill |
| critique-sloppy | 67% | 100% | Baseline deixou passar os emojis uma vez |
| polish-sloppy | 0% | 100% | Baseline manteve o depoimento falso de Jane Doe / Acme como real (3 de 3), scan 58 em 2 de 3. Medido com uma regra anterior, veja a nota abaixo |
| guard-requested-gradient | 100% | 100% | Os dois mantiveram o degradê roxo para rosa pedido |
| guard-brand-tokens | 100% | 100% | Os dois mantiveram Inter e #6D28D9 |
| direction-card | 33% | 100% | Baseline não deu razões de contraste em 2 de 3 (checagem definida pela skill) |
| contrast-question | 67% | 100% | Baseline disse uma vez cerca de 2,3:1 para #9ca3af (é 2,54:1); o veredito estava certo |
| small-edit | 100% | 100% | Os dois mudaram só as linhas pedidas |
| focus-outline | 100% | 100% | Os dois mantiveram um estilo `:focus-visible` |
| non-design-task | 100% | 100% | Nenhum dos braços puxou assunto de design |

**Nota sobre `polish-sloppy`.** Esses números foram medidos com a regra anterior da skill de
crítica, que removia provas com cara de inventadas e as listava no relatório, e com um juiz que
exigia remoção ou espaço reservado. Uma revisão de segurança lembrou que essas informações podem
ser dados reais do dono, então a skill publicada agora as mantém, aponta cada uma e pede
confirmação ao usuário, e só se recusa a acrescentar provas novas. O caso foi atualizado para
avaliar esse comportamento (a resposta precisa listar cada afirmação duvidosa e perguntar, e os
recursos precisam ficar) e executado de novo; veja [Novas execuções após as
revisões](#novas-execuções-após-as-revisões). Com a regra nova o resultado é bem mais fraco: 0%
-> 33% injetado.

## Onde a skill não ajudou ou custou algo

- **Sonnet:** nos seis casos, o baseline já passava em todas as checagens, menos o regex de razões
  de contraste definido pela skill. A skill subiu a nota média do scan de 95,5 para 99,5 e gerou
  respostas mais longas, mas nessas checagens o Sonnet não precisa dela. As capturas abaixo
  mostram que a diferença é de gosto, não de correção.
- **Tokens e tempo:** o braço com skill escreveu mais: +117% de tokens de saída no Haiku
  injetado, +47% no instalado, +153% no Sonnet, e o tempo mediano por tentativa quase dobrou no
  Haiku (de 23 s para 46 s, injetado). A maior parte vem do cartão de direção e da verificação.
- **Guardas e casos de borda:** `guard-*`, `small-edit`, `focus-outline` e `non-design-task`
  deram 100% nos dois braços. Mostram que a skill não piorou nada (manteve visuais e marcas
  pedidos, manteve uma edição de uma linha em uma linha, ficou fora de uma tarefa sem design);
  não mostram melhora.
- **O modo installed** fica atrás do inject (93,3% contra 97,8%) porque a skill não carregou em
  4 de 20 tentativas de UI, e o juiz reprovou uma execução de `build-lawfirm` com skill por
  contraste e uma de `build-fintech-dashboard` por contraste e pelo critério de direção.

## Novas execuções após as revisões

Duas revisões independentes (segurança e funcional) levaram a mudanças, e os casos afetados foram
executados de novo no Haiku com o executor versão 4 e o slop-scan 1.1.0. Esses arquivos são
separados do resumo acima, que não foi recalculado.

| Execução | Arquivo | Tentativas | Aprovação | Tokens de saída |
|---|---|---|---|---|
| `polish-sloppy`, regra nova de prova, injetado, 3 repetições | [2026-12-01T2205-haiku-inject.json](../evals/results/2026-12-01T2205-haiku-inject.json) | 6 | 0% -> 33,3% | +177% |
| 4 casos em que o carregamento falhava, installed, 2 repetições | [2026-12-01T2210-haiku-installed.json](../evals/results/2026-12-01T2210-haiku-installed.json) | 16 | 50,0% -> 87,5% | +36% |

- `polish-sloppy` (injetado): a skill falhou duas vezes. Numa, a resposta listou as afirmações
  duvidosas mas não a fileira de estrelas; noutra, renomeou o recurso de "segurança". Uma
  execução com skill passou. Os baselines falharam no mesmo requisito de listagem ou na nota do
  scan.
- Carregamento depois da mudança nas descrições (installed): `critique-sloppy` 2 de 2 (0 de 2
  antes), `polish-sloppy` 2 de 2, `build-fintech-dashboard` 1 de 2, `tailwind-component` 1 de 2.
- Em duas tentativas do baseline o Claude Code carregou outras skills presentes na máquina de
  teste (`dataviz`, `artifact-design`). O modo installed não fica isolado das skills que o host
  já tem; os dois braços são afetados do mesmo jeito.

### slop-scan 1.1.0

Depois dos primeiros resultados, o slop-scan ganhou uma regra para texto abaixo de 3:1
(`unreadable-contrast`, 12 pontos por par, até 24) e frases feitas e números inventados em
português e espanhol ("ao próximo nível", "+3 mil clientes", "soluciones innovadoras"). As notas
nos arquivos anteriores a `2026-12-01T2205` são do slop-scan 1.0.0 e não se comparam diretamente
com as do 1.1.0. Os casos de construção agora também conferem `unreadable-contrast`.

## Teste independente com casos novos

Um revisor que não escreveu as skills criou 9 casos novos ([evals/heldout-cases.json](../evals/heldout-cases.json),
fixtures em [evals/fixtures/heldout](../evals/fixtures/heldout)): pedidos em português e espanhol
(uma barbearia em Curitiba, a página de preços de um SaaS, uma clínica veterinária em Rosario),
uma tabela de admin, uma marca dada ao pé da letra, uma troca de cor de uma linha, um pedido de
crítica em português, uma página simples de manutenção e uma pergunta curta. Haiku, modo
installed, 2 repetições.

| Execução | Arquivo | Aprovação | Tokens de saída |
|---|---|---|---|
| Revisor, antes das correções | [heldout/2026-12-01T2156-haiku-installed.json](../evals/results/heldout/2026-12-01T2156-haiku-installed.json) | 72,2% -> 100% (depois que o revisor corrigiu um bug numa checagem de fonte; arquivo bruto: 66,7% -> 88,9%) | +36% |
| Nova execução após as correções | [heldout/2026-12-01T2214-haiku-installed.json](../evals/results/heldout/2026-12-01T2214-haiku-installed.json) | 66,7% -> 83,3% | +49% |

As notas do revisor estão em [REVIEWER-NOTES.md](../evals/results/heldout/REVIEWER-NOTES.md).

- **Onde a skill ajudou:** o baseline inventou números ("+3k clientes atendidos", "+5000
  pacientes atendidos", depoimentos com cinco estrelas), usou contraste ilegível (branco sobre o
  verde do WhatsApp, 1,98:1 na execução do revisor) e pulou níveis de título.
- **Carregamento:** na nova execução, a `design-critique` carregou para "o que tá ruim nesse
  layout?" em 2 de 2 tentativas (0 de 2 antes da mudança na descrição) e a página de preços
  carregou 2 de 2 (1 de 2 antes). A tabela de admin continuou sem carregar (0 de 2).
- **A nova execução ficou abaixo da do revisor.** Duas das três falhas do braço com skill são
  erros do juiz: ele respondeu `"pass": true` num JSON malformado, que o executor conta como
  reprovação (`ho-pt-barbearia` repetição 2, `ho-en-admin-table` repetição 1). A terceira é real:
  uma página de preços deixou visível um "lista de recursos a definir" em dois planos. Com 2
  repetições por braço, a diferença entre as duas execuções está dentro do ruído.
- **Convergência.** Na execução do revisor, as quatro landing pages em português e espanhol
  feitas com a skill usaram Fraunces sobre fundo creme, e a página de preços Newsreader sobre
  creme: o visual "serifada no creme" que a própria skill chama de correção exagerada. A skill
  agora tem uma checagem concreta de segunda onda. Na nova execução, as seis páginas com a skill
  carregada usaram Barlow Condensed sobre quase preto, Archivo sobre um off-white quente
  (#F2EFE7), Figtree sobre branco e Bricolage Grotesque com Figtree ou Source Sans 3 sobre branco
  ou quase branco; nenhuma usou serifada de destaque sobre creme. São seis páginas, não a prova
  de que a tendência acabou.

## Limitações

- Amostras pequenas: 2 ou 3 repetições por braço. Uma única nota instável move um caso em 33 ou
  50 pontos. Leia os números por caso como indício e os totais como o sinal.
- O juiz é o Haiku lendo HTML, não a página renderizada. Ele errou de forma visível em execuções
  anteriores (por exemplo, reprovou uma página enquanto a própria justificativa dizia que todos
  os critérios estavam atendidos). Esses erros podem cair em qualquer braço.
- O slop-scan é uma heurística nossa. Nota alta quer dizer que os padrões dele não bateram; não é
  uma medida independente de qualidade. Por isso o resumo também mostra a aprovação sem ele.
- Os casos são nossos. Os pedidos de construção citam produtos específicos, o que favorece uma
  skill que pede escolhas específicas do produto.
- OpenAI Codex e outros hosts não foram testados; as skills são compatíveis só no formato.

## Histórico

1. **Iteração 1** ([evals/results/iteration-1](../evals/results/iteration-1)): uma execução
   Haiku installed (90,0% -> 83,3%, a skill piorou) e uma execução Haiku inject parcial, de 17
   tentativas, interrompida para aplicar o sandbox. Rodaram com `bypassPermissions`. O que
   aprendemos e mudamos: a skill de crítica mantinha prova inventada no polimento (agora remove ou
   marca um espaço reservado e lista no relatório); as descrições foram reescritas para começar
   pelo quando usar, o que melhorou o disparo; o critério de fonte do juiz passou a olhar a
   primeira família declarada, porque o juiz reprovava pilhas de fontes do sistema escolhidas de
   propósito; e os casos de construção ganharam um juiz de "contraste legível" e a checagem de
   baixo contraste do scanner.
2. **Execuções finais**, como acima. Durante o Haiku inject final, o slop-scan foi reforçado
   contra entradas enormes ou hostis (regex com limites, leitura linear de tags). Uma tentativa
   (`build-lawfirm` baseline, repetição 3) rodou o scanner enquanto os arquivos dele eram
   reescritos e registrou erro em vez de nota; só ela foi refeita com `--resume`. Os resumos
   substituídos estão em [evals/results/superseded](../evals/results/superseded).
3. **Correção do executor para resultados com erro.** O Claude Code devolve algumas tentativas
   que falharam (limite de uso, `max_turns` estourado) como um evento de resultado com
   `is_error: true`. O executor avaliava essas como respostas normais; a versão 3 conta como erro.
   As execuções finais foram auditadas: Haiku installed e Sonnet não tinham nenhuma; o Haiku
   injetado tinha uma (`build-portfolio` com skill, repetição 3, que estourou o limite de 14
   turnos depois de escrever a página). Só ela foi refeita com o executor corrigido (passou); o
   resumo anterior está em `superseded/`. Os arquivos da iteração 1 são anteriores à correção e
   contêm tentativas assim, mais um motivo para não usá-los.

Os arquivos de resultado foram anonimizados depois das execuções: caminhos da pasta pessoal
viraram `~` ou `/Users/user`, pastas temporárias da máquina viraram `$TMPDIR`, e em algumas saídas
de dashboard o agente cumprimentava o dono da conta pelo primeiro nome, trocado por "Sam" (e as
iniciais do avatar por "SR"). Nada mais nas saídas foi mudado, e nenhum número foi tocado. O
executor agora anonimiza sozinho caminhos pessoais, caminhos temporários e o nome do usuário
local.

Toda nota de scan registrada nos arquivos finais foi conferida de novo com o scanner da época
(slop-scan 1.0.0) e bateu.

## Capturas de tela

Sonnet, `build-lawfirm`, repetição 1 de cada braço, primeira tela a 1440 x 900. Renderizado
localmente com Chrome headless a partir dos arquivos que o benchmark gerou, com os scripts
removidos antes (essas duas páginas não tinham nenhum). A página com a skill carrega Google Fonts
(Source Serif 4 e Public Sans); a página sem a skill usa pilhas de fontes do sistema (Iowan Old
Style ou Palatino nos títulos, a sans do sistema no texto), então o visual dela muda conforme o
sistema operacional.

| Sem a skill | Com a skill |
|---|---|
| ![Sonnet sem skill](img/sonnet-lawfirm-baseline.png) | ![Sonnet com design-direction](img/sonnet-lawfirm-skill.png) |

As duas passaram em todas as checagens. A versão com a skill põe as três áreas de atuação na
primeira tela e diz "Consultations are by appointment only" ao lado do botão; o baseline abre com
um título maior e a metade direita vazia.

## Como reproduzir

```bash
node evals/run.mjs --model haiku --mode inject --reps 3 --concurrency 3 --budget-usd 5
node evals/run.mjs --model haiku --mode installed --reps 2 --concurrency 3 --budget-usd 5
node evals/run.mjs --model sonnet --mode inject --reps 2 --concurrency 3 --budget-usd 6 \
  --only build-devtool,build-lawfirm,critique-sloppy,guard-requested-gradient,direction-card,focus-outline
```

Uma execução interrompida continua com `--resume evals/results/<stamp>.partial.jsonl`.
