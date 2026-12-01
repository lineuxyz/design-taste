# Como funciona

[English](how-it-works.md) | Português | [Español](how-it-works.es.md)

O design-taste tem duas skills e um script. As skills mudam o que o agente faz antes e depois de
escrever código de interface. O script dá às duas uma checagem mensurável, que não depende da
opinião do modelo sobre o próprio trabalho.

## design-direction: decidir, depois construir

```mermaid
flowchart TD
    A[Pedido de UI] --> B{Visual pedido explicitamente<br/>ou marca existente?}
    B -- sim --> C[Usa isso como direção.<br/>Mantém o piso de acessibilidade.<br/>Dispensa regras do scan com o motivo]
    B -- não --> D{Ajuste pequeno em UI existente?}
    D -- sim --> E[Segue o código ao redor.<br/>Sem cartão de direção]
    D -- não --> F[Lê o briefing: produto, público,<br/>ação principal, conteúdo real]
    F --> G[Escolhe o modo: Persuade, Operate,<br/>Read ou Showcase]
    G --> H[Escreve o cartão de direção:<br/>tipografia, paleta com contraste,<br/>escalas, layout, orçamento de movimento, assinatura]
    H --> I{Teste do template:<br/>serviria para um concorrente?}
    I -- sim --> H
    I -- não --> J[Constrói: tokens, layout,<br/>componentes, texto, estados]
    C --> J
    J --> K[Roda o slop-scan]
    K --> L{Achados?}
    L -- problema real --> J
    L -- escolha deliberada --> M[Dispensa no arquivo com o motivo]
    L -- nenhum --> N[Renderiza e olha em 1440 e 390 px<br/>se houver navegador]
    M --> N
    E --> N
    N --> O[Relatório: direção, nota,<br/>suposições, o que não foi verificado]
```

O cartão de direção é a ideia central. Os modelos acabam sempre na mesma página porque toda
escolha em aberto cai no valor mais comum: Inter, índigo, hero centralizado, `rounded-2xl`.
Escrever as escolhas como valores antes da primeira linha de código (uma cor hex com a razão de
contraste, uma fonte com nome e motivo, uma escala de espaçamento) fecha essas escolhas. O teste do
template pega os cartões que ainda estão genéricos.

As exceções vêm primeiro na skill de propósito. Uma skill que impõe o próprio gosto sobre um
pedido explícito do usuário, repagina uma marca que já existe ou transforma um ajuste de uma linha
num redesign deixa o agente pior. O benchmark tem casos para cada uma dessas situações.

## design-critique: medir, depois julgar

```mermaid
flowchart TD
    A[Pedido de revisão ou polimento] --> B[Lê os arquivos.<br/>Roda slop-scan --json.<br/>Renderiza se der]
    B --> C[Diz a intenção: produto, público,<br/>ação principal, modo]
    C --> D[Dá nota a 8 dimensões, 0 a 4,<br/>com as âncoras da rubrica]
    D --> E[Achados P0-P3:<br/>onde, evidência, correção exata]
    E --> F{Modo}
    F -- crítica --> G[Relatório. Sem editar]
    F -- polimento --> H[Corrige nesta ordem: acessibilidade,<br/>hierarquia e espaçamento, cor,<br/>tipografia, texto, detalhes, movimento]
    H --> I[Roda o slop-scan de novo,<br/>mostra antes e depois]
    F -- escopo --> J[Mexe só na parte pedida]
```

Todo achado precisa de local, evidência e correção exata. O contraste é calculado com a fórmula
da WCAG, não estimado. Escolhas pedidas pelo usuário ou da marca ficam registradas como
intencionais e só a execução delas é avaliada.

## slop-scan

```mermaid
flowchart LR
    A[Arquivos ou pasta] --> B[Coleta .html .css .jsx .tsx<br/>.vue .svelte .astro<br/>ignora node_modules, dist]
    B --> C[Extrai: regras CSS, estilos inline,<br/>classes, tags, texto visível]
    C --> D[Contexto do projeto: variáveis CSS,<br/>cores da página, famílias de fonte]
    D --> E[29 regras:<br/>18 de cara de IA, 11 de acessibilidade]
    E --> F[Dispensas em comentários,<br/>por arquivo, e --ignore]
    F --> G[Nota = 100 menos penalidades com teto]
    G --> H[Texto ou --json com waived e skipped.<br/>Saída 0 passou, 2 abaixo do mínimo,<br/>1 erro ou nada lido]
```

O que ele lê:

- CSS de folhas de estilo, blocos `<style>` e atributos `style`, com `var()` resolvido a partir de
  `:root`, `html`, `body` e do `@theme` do Tailwind v4.
- Classes do Tailwind, incluindo variantes (`md:`, `hover:`), opacidade (`/50`) e valores
  arbitrários (`bg-[#123456]`), resolvidas contra a paleta padrão do Tailwind v4.
- Tags e atributos de imagens, inputs, labels, botões, títulos e da raiz do documento.
- O texto visível, sem scripts, estilos, comentários e blocos de código, para as regras de texto.

O que ele não faz:

- Ver a página renderizada. Elementos sobrepostos, texto sobre imagem, a cor final depois da
  cascata e o layout em várias larguras pedem um navegador.
- Saber a intenção. Um degradê violeta para um festival synthwave que pediu isso está certo; o
  scan aponta mesmo assim, e a dispensa registra por que ele fica.
- Provar qualidade. Nota 100 quer dizer que nenhum dos padrões bateu.

Cada regra tem um peso por achado e um teto, para que um problema repetido não domine a nota.
`--list-rules` mostra todas. Os testes em `tests/slop-scan.test.mjs` cobrem cada regra com
fixtures que devem disparar e quase-acertos que não devem.

## Por que duas skills e não uma

Construir e revisar disparam em pedidos diferentes ("faz uma landing page" e "por que isso parece
barato") e precisam de comportamentos padrão diferentes: quem constrói tem que se comprometer e
agir, quem critica não pode editar sem pedido. As duas usam o mesmo catálogo de sinais e o mesmo
scanner, então concordam sobre o que é problema. Instale o pacote inteiro; a skill de crítica lê o
scanner e o catálogo da pasta design-direction ao lado dela.
