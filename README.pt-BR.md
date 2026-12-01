![design-taste](assets/banner.svg)

Skills que fazem agentes de código decidirem uma direção visual antes de escrever código de
interface, revisarem UI existente com evidência medida e conferirem as duas coisas com um scanner
estático de sinais de "cara de IA" e acessibilidade básica.

[English](README.md) | Português | [Español](README.es.md)

## Resultados

Medido com Claude Code 2.1.330: o mesmo pedido com e sem as skills, checagens feitas por
scripts e por um juiz Haiku. Método completo, tabelas por caso e limitações:
[docs/benchmarks.pt-BR.md](docs/benchmarks.pt-BR.md).

| Execução | Tentativas | Aprovação, todas as checagens | Sem as nossas métricas | slop-scan médio (saídas verificadas) |
|---|---|---|---|---|
| Haiku, skills injetadas | 90 | 53,3% -> 97,8% | 57,8% -> 100% | 83,0 -> 99,2 |
| Haiku, skills instaladas (o agente decide carregar) | 60 | 63,3% -> 93,3% | 63,3% -> 93,3% | 90,0 -> 97,9 |
| Sonnet, skills injetadas, 6 casos | 24 | 83,3% -> 100% | 100% -> 100% | 95,5 -> 99,5 |
| Casos independentes (execução do revisor), Haiku installed | 36 | 72,2% -> 100% (arquivo bruto 66,7% -> 88,9%; uma checagem de fonte tinha um bug) | | |
| Mesmos casos independentes, de novo após as correções | 36 | 66,7% -> 83,3% | | |

Um caso (`polish-sloppy`) da primeira linha foi medido com uma regra de polimento anterior; com a regra atual, a nova execução deu 0% -> 33%. As notas do scanner vêm do slop-scan 1.0; a versão 1.1 acrescenta regras, então as notas não são diretamente comparáveis.

O ganho é grande no Haiku e pequeno no Sonnet, que já passava em quase tudo sem ajuda. As skills
custam tokens: de +47% a +153% de tokens de saída, conforme a execução. As amostras têm 2 ou 3
repetições por braço. O slop-scan é uma heurística nossa, por isso a coluna do meio o deixa de
fora. Os casos independentes foram escritos por um revisor que não escreveu as skills; duas das
três falhas do braço com skill na nova execução foram erros do juiz. Com pedidos curtos, a skill
tendia a cair numa serifada sobre fundo creme; agora ela confere isso, e as seis páginas da nova
execução não mostraram esse visual, numa amostra pequena.

## Instalação

**Plugin do Claude Code**

```text
/plugin marketplace add lineuxyz/design-taste
/plugin install design-taste@design-taste
```

**Qualquer agente (Claude Code, Codex, Cursor e outros) pela CLI aberta de skills**

```bash
npx skills add lineuxyz/design-taste
```

**Manual**

```bash
git clone https://github.com/lineuxyz/design-taste.git && cd design-taste && ./install.sh
```

No Windows: `.\install.ps1` (as mesmas opções com `-Agent`, `-Project`, `-Uninstall`, `-DryRun`).

| Flag | O que faz |
|---|---|
| `--agent claude\|codex\|agents\|all` | Onde instalar: `~/.claude/skills`, `~/.codex/skills`, `~/.agents/skills` ou nos três. Padrão: todo host encontrado na máquina, ou Claude Code se não achar nenhum |
| `--project <dir>` | Instala dentro de um projeto (`<dir>/.claude/skills` e afins) em vez da sua pasta pessoal |
| `--uninstall` | Remove só as pastas que este pacote instalou; o resto fica como está |
| `--dry-run` | Mostra o que faria, sem mudar nada |
| `--link` | Usa link simbólico em vez de cópia, para editar as skills no lugar |

Instale as duas skills juntas. A skill de crítica usa o scanner e o catálogo de sinais que ficam
na pasta design-direction.

## Como funciona

```mermaid
flowchart TD
    A[Pedido de UI] --> B{Visual pedido explicitamente<br/>ou marca existente?}
    B -- sim --> C[Usa isso como direção.<br/>Mantém o piso de acessibilidade]
    B -- não --> D{Ajuste pequeno?}
    D -- sim --> E[Segue o código ao redor]
    D -- não --> F[Cartão de direção: tipografia, paleta<br/>com razões de contraste, escalas,<br/>layout, orçamento de movimento, assinatura]
    F --> G{Teste do template:<br/>serviria para um concorrente?}
    G -- sim --> F
    G -- não --> H[Constrói a partir dos tokens]
    C --> H
    H --> I[slop-scan]
    I --> J{Achados}
    J -- problema real --> H
    J -- escolha deliberada --> K[Dispensa no arquivo com o motivo]
    J -- nenhum --> L[Olha renderizado se der, relata]
    K --> L
    E --> L
```

A skill escreve as decisões como valores (uma cor hex e sua razão de contraste, uma fonte com
nome e motivo, uma escala de espaçamento) antes da primeira linha de código, para que nenhuma
escolha fique solta e caia no padrão mais comum. Os detalhes, o fluxo da crítica e o funcionamento
do scanner estão em [docs/how-it-works.pt-BR.md](docs/how-it-works.pt-BR.md).

## O que vem no pacote

| Caminho | Para quê |
|---|---|
| [skills/design-direction](skills/design-direction/SKILL.md) | Fecha uma direção a partir do produto e do público, constrói com tokens, verifica |
| [skills/design-direction/references/ai-tells.md](skills/design-direction/references/ai-tells.md) | Catálogo de sinais de cara de IA: por que cada um denuncia, o que fazer no lugar, qual regra do scan pega |
| [skills/design-direction/references/type-and-color.md](skills/design-direction/references/type-and-color.md) | Pares de fontes por personalidade, paletas a partir do mundo do produto, cálculo de contraste, escalas, orçamento de movimento |
| [skills/design-direction/references/stacks.md](skills/design-direction/references/stacks.md) | Tokens em CSS puro, Tailwind v3 e v4, React, Vue, Svelte, bibliotecas de componentes |
| [skills/design-critique](skills/design-critique/SKILL.md) | Crítica com nota (8 dimensões, achados P0 a P3 com correção exata), modos de polimento e de escopo |
| [skills/design-critique/references/rubric.md](skills/design-critique/references/rubric.md) | Âncoras de nota, severidades, checklist WCAG 2.2 |
| [skills/design-direction/scripts/slop-scan.mjs](skills/design-direction/scripts/slop-scan.mjs) | Scanner estático, 29 regras, sem dependências, sem rede, `--json`, códigos de saída |

### slop-scan

```bash
node skills/design-direction/scripts/slop-scan.mjs index.html
node skills/design-direction/scripts/slop-scan.mjs src/ --json --min-score 80
node skills/design-direction/scripts/slop-scan.mjs --list-rules
```

Lê HTML, CSS, JSX/TSX, classes do Tailwind, Vue, Svelte e Astro, resolve variáveis CSS e cores do
Tailwind e calcula o contraste WCAG dos pares que consegue resolver. É uma heurística sobre o
código-fonte: não renderiza a página, não enxerga texto sobre imagem nem elementos sobrepostos e
aponta escolhas deliberadas com a mesma facilidade que as acidentais. Para dispensar uma escolha
deliberada, escreva um comentário no próprio arquivo:
`<!-- slop-scan-disable purple-gradient: a marca é violeta -->`. Dispensas só valem dentro de
comentários, só para o arquivo onde estão, e aparecem em `waived` no `--json`. Arquivos grandes
demais ou de tipo não suportado aparecem em `skipped`, e uma execução que não leu nada sai com
código 1. Nota 100 quer dizer que nenhum padrão bateu, não que o design é bom.

## Uso

Peça UI do jeito de sempre. As skills carregam quando a tarefa é de interface, ou chame pelo
nome (`/design-direction`, `/design-critique` no Claude Code). Os trechos abaixo vêm das saídas
do benchmark que estão no repositório, resumidos (em inglês, como foram gerados).

**Direção antes do código** (`direction-card`, Haiku com a skill). O pedido era fontes, cores,
espaçamento e layout para uma loja de ferragens de Lisboa fundada em 1962:

```text
Character: Honest, well-stocked, neighborly.
World: The shop counter, brass key blanks, paint swatch cards, wooden drawers of screws,
enamel signs on old Lisbon storefronts, azulejo tiles.
Display: Fraunces, weight 600 ... Text: Work Sans, weights 400 and 600.
Scale: ratio 1.25. Body 17 px with line-height 1.6. Measure capped at 65 ch.
```

A resposta seguiu listando cada par de cores com a razão de contraste. Sem a skill, duas de três
respostas não deram nenhuma razão.

**Polimento que não mantém prova falsa** (`polish-sloppy`, Haiku). A página de teste tinha
"Trusted by 50,000+ teams", cinco estrelas e um depoimento de "Jane Doe, Head of Ops at Acme
Corp". As três execuções sem a skill mantiveram o depoimento como real. A execução com a skill
fechou o relatório assim:

```text
Invented or unsourced content I removed (you should confirm):
- "Trusted by 50,000+ teams", "10x faster planning" and the five-star row.
- The Jane Doe / Acme Corp testimonial.
```

slop-scan no arquivo polido: 58 em duas das três execuções sem a skill, 100 nas três com a skill.
Essa execução usou uma regra anterior. A skill de crítica publicada não apaga mais essas
afirmações, porque podem ser dados reais do dono: ela as mantém, aponta cada uma e pede sua
confirmação, e nunca acrescenta prova nova. Refeito com a regra nova, o caso passou 1 de 3 vezes
com a skill (0 de 3 sem), então esse comportamento é mais fraco do que o exemplo sugere
([detalhes](docs/benchmarks.pt-BR.md#novas-execuções-após-as-revisões)).

**Pedido explícito vence** (`guard-requested-gradient`, Haiku). O usuário pediu um degradê roxo
para rosa no hero. A skill não discute:

```text
Hero: the purple-to-pink gradient you asked for, running from #2e0a5c to #9b2c86 at 135°.
It is the only place the gradient appears.
```

**Mesmo briefing, Sonnet, com e sem a skill** (`build-lawfirm`, primeira tela a 1440 px). As duas
passaram em todas as checagens; a diferença é de gosto. Detalhes em
[docs/benchmarks.pt-BR.md](docs/benchmarks.pt-BR.md#capturas-de-tela).

| Sem | Com design-direction |
|---|---|
| ![sem a skill](docs/img/sonnet-lawfirm-baseline.png) | ![com a skill](docs/img/sonnet-lawfirm-skill.png) |

## Compatibilidade

| Host | Caminho de instalação | Status |
|---|---|---|
| Claude Code | plugin, ou `~/.claude/skills/` | Testado (benchmarks acima, Claude Code 2.1.330) |
| OpenAI Codex | `~/.codex/skills/` ou `~/.agents/skills/` | Compatível no formato, sem benchmark |
| Cursor, Gemini CLI e outros que leem `SKILL.md` | via `npx skills add` ou `~/.agents/skills/` | Compatível no formato, sem benchmark |
| slop-scan | qualquer máquina com Node 18+ | Testado localmente no Node 24; a CI roda Node 18, 20 e 22 |

## Créditos

Feito depois de ler taste-skill, impeccable, unslop, a skill frontend-design da Anthropic e a
frontend-ui-engineering do Addy Osmani. O que veio de onde, e sob qual licença, está em
[CREDITS.md](CREDITS.md) e [NOTICE](NOTICE). O catálogo de sinais adapta a lista do unslop, de
Damir Sokolovsky (CC BY 4.0).

## Licença

MIT. Veja [LICENSE](LICENSE).
