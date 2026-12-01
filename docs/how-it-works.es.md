# Cómo funciona

[English](how-it-works.md) | [Português](how-it-works.pt-BR.md) | Español

design-taste tiene dos skills y un script. Las skills cambian lo que hace el agente antes y
después de escribir código de interfaz. El script les da a ambas una verificación medible que no
depende de la opinión del modelo sobre su propio trabajo.

## design-direction: decidir, luego construir

```mermaid
flowchart TD
    A[Pedido de UI] --> B{¿Estilo pedido explícitamente<br/>o marca existente?}
    B -- sí --> C[Se usa como dirección.<br/>Se mantiene el piso de accesibilidad.<br/>Se dispensan reglas del scan con el motivo]
    B -- no --> D{¿Cambio pequeño en UI existente?}
    D -- sí --> E[Sigue el código de alrededor.<br/>Sin tarjeta de dirección]
    D -- no --> F[Lee el brief: producto, público,<br/>acción principal, contenido real]
    F --> G[Elige el modo: Persuade, Operate,<br/>Read o Showcase]
    G --> H[Escribe la tarjeta de dirección:<br/>tipografía, paleta con contraste,<br/>escalas, layout, presupuesto de movimiento, firma]
    H --> I{Prueba de plantilla:<br/>¿le serviría a un competidor?}
    I -- sí --> H
    I -- no --> J[Construye: tokens, layout,<br/>componentes, textos, estados]
    C --> J
    J --> K[Corre slop-scan]
    K --> L{¿Hallazgos?}
    L -- problema real --> J
    L -- decisión deliberada --> M[Dispensa en el archivo con el motivo]
    L -- ninguno --> N[Renderiza y mira a 1440 y 390 px<br/>si hay navegador]
    M --> N
    E --> N
    N --> O[Informe: dirección, puntaje,<br/>supuestos, lo que no se verificó]
```

La tarjeta de dirección es la idea central. Los modelos terminan siempre en la misma página
porque cada decisión abierta cae en el valor más común: Inter, índigo, un hero centrado,
`rounded-2xl`. Escribir las decisiones como valores antes de la primera línea de código (un color
hex con su relación de contraste, una tipografía con nombre y motivo, una escala de espaciado)
cierra esas decisiones. La prueba de plantilla atrapa las tarjetas que siguen siendo genéricas.

Las excepciones van primero en la skill a propósito. Una skill que impone su gusto sobre un pedido
explícito, rediseña una marca que ya existe o convierte un arreglo de una línea en un rediseño
deja peor al agente. El benchmark tiene casos para cada una de esas situaciones.

## design-critique: medir, luego juzgar

```mermaid
flowchart TD
    A[Pedido de revisión o pulido] --> B[Lee los archivos.<br/>Corre slop-scan --json.<br/>Renderiza si puede]
    B --> C[Dice la intención: producto, público,<br/>acción principal, modo]
    C --> D[Puntúa 8 dimensiones de 0 a 4<br/>con las anclas de la rúbrica]
    D --> E[Hallazgos P0-P3:<br/>dónde, evidencia, arreglo exacto]
    E --> F{Modo}
    F -- crítica --> G[Informe. Sin editar]
    F -- pulido --> H[Arregla en orden: accesibilidad,<br/>jerarquía y espaciado, color,<br/>tipografía, textos, detalles, movimiento]
    H --> I[Vuelve a correr slop-scan,<br/>muestra antes y después]
    F -- acotado --> J[Cambia solo la parte pedida]
```

Cada hallazgo necesita ubicación, evidencia y un arreglo exacto. El contraste se calcula con la
fórmula de WCAG, no se estima. Las decisiones pedidas por el usuario o propias de la marca quedan
registradas como intencionales y solo se evalúa su ejecución.

## slop-scan

```mermaid
flowchart LR
    A[Archivos o carpeta] --> B[Junta .html .css .jsx .tsx<br/>.vue .svelte .astro<br/>salta node_modules, dist]
    B --> C[Extrae: reglas CSS, estilos inline,<br/>clases, etiquetas, texto visible]
    C --> D[Contexto del proyecto: variables CSS,<br/>colores de página, familias tipográficas]
    D --> E[29 reglas:<br/>18 de aspecto IA, 11 de accesibilidad]
    E --> F[Dispensas en comentarios,<br/>por archivo, y --ignore]
    F --> G[Puntaje = 100 menos penalidades con tope]
    G --> H[Texto o --json con waived y skipped.<br/>Salida 0 aprueba, 2 bajo el mínimo,<br/>1 error o nada analizado]
```

Qué lee:

- CSS de hojas de estilo, bloques `<style>` y atributos `style`, con `var()` resuelto desde
  `:root`, `html`, `body` y el `@theme` de Tailwind v4.
- Clases de Tailwind, incluidas variantes (`md:`, `hover:`), opacidad (`/50`) y valores
  arbitrarios (`bg-[#123456]`), resueltas contra la paleta por defecto de Tailwind v4.
- Etiquetas y atributos de imágenes, inputs, labels, botones, encabezados y la raíz del documento.
- El texto visible, sin scripts, estilos, comentarios ni bloques de código, para las reglas de
  textos.

Qué no puede hacer:

- Ver la página renderizada. Elementos superpuestos, texto sobre imágenes, el color final después
  de la cascada y el layout en distintos anchos necesitan un navegador.
- Conocer la intención. Un degradado violeta para un festival synthwave que lo pidió está bien;
  el scan lo marca igual y la dispensa deja constancia de por qué se queda.
- Probar calidad. Un 100 significa que ninguno de sus patrones coincidió.

Cada regla tiene un peso por hallazgo y un tope, para que un problema repetido no domine el
puntaje. `--list-rules` las muestra todas. Las pruebas de `tests/slop-scan.test.mjs` cubren cada
regla con fixtures que deben disparar y casi aciertos que no.

## Por qué dos skills y no una

Construir y revisar se activan con pedidos distintos ("arma una landing" frente a "por qué esto se
ve barato") y necesitan comportamientos por defecto distintos: quien construye tiene que
comprometerse y actuar, quien critica no debe editar si no se lo piden. Ambas comparten el mismo
catálogo de señales y el mismo scanner, así que coinciden en qué cuenta como problema. Instala el
paquete completo; la skill de crítica lee el scanner y el catálogo desde la carpeta
design-direction que tiene al lado.
