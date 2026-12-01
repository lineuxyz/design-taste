![design-taste](assets/banner.svg)

Skills que hacen que los agentes de código decidan una dirección visual antes de escribir código
de interfaz, revisen UI existente con evidencia medida y comprueben ambas cosas con un scanner
estático de señales de "aspecto IA" y accesibilidad básica.

[English](README.md) | [Português](README.pt-BR.md) | Español

## Resultados

Medido con Claude Code 2.1.330: el mismo pedido con y sin las skills, verificaciones hechas por
scripts y por un juez Haiku. Método completo, tablas por caso y limitaciones:
[docs/benchmarks.es.md](docs/benchmarks.es.md).

| Corrida | Intentos | Aprobación, todas las verificaciones | Sin nuestras métricas | slop-scan medio (salidas analizadas) |
|---|---|---|---|---|
| Haiku, skills inyectadas | 90 | 53,3% -> 97,8% | 57,8% -> 100% | 83,0 -> 99,2 |
| Haiku, skills instaladas (el agente decide cargarlas) | 60 | 63,3% -> 93,3% | 63,3% -> 93,3% | 90,0 -> 97,9 |
| Sonnet, skills inyectadas, 6 casos | 24 | 83,3% -> 100% | 100% -> 100% | 95,5 -> 99,5 |
| Casos independientes (corrida del revisor), Haiku installed | 36 | 72,2% -> 100% (archivo en bruto 66,7% -> 88,9%; una revisión de fuente tenía un error) | | |
| Mismos casos independientes, de nuevo tras las correcciones | 36 | 66,7% -> 83,3% | | |

Un caso (`polish-sloppy`) de la primera fila se midió con una regla de pulido anterior; con la regla actual, la nueva corrida dio 0% -> 33%. Las notas del escáner vienen de slop-scan 1.0; la versión 1.1 agrega reglas, así que las notas no son directamente comparables.

La mejora es grande en Haiku y pequeña en Sonnet, que ya aprobaba casi todo sin ayuda. Las
skills cuestan tokens: entre +47% y +153% de tokens de salida según la corrida. Las muestras son
de 2 o 3 repeticiones por brazo. slop-scan es una heurística nuestra, por eso la columna del medio
lo deja afuera. Los casos independientes los escribió un revisor que no escribió las skills; dos
de las tres fallas del brazo con skill en la nueva corrida fueron errores del juez. Con pedidos
cortos, la skill tendía a caer en una serif sobre fondo crema; ahora lo verifica, y las seis
páginas de la nueva corrida no mostraron ese estilo, en una muestra chica.

## Instalación

**Plugin de Claude Code**

```text
/plugin marketplace add lineuxyz/design-taste
/plugin install design-taste@design-taste
```

**Cualquier agente (Claude Code, Codex, Cursor y otros) con la CLI abierta de skills**

```bash
npx skills add lineuxyz/design-taste
```

**Manual**

```bash
git clone https://github.com/lineuxyz/design-taste.git && cd design-taste && ./install.sh
```

En Windows: `.\install.ps1` (las mismas opciones con `-Agent`, `-Project`, `-Uninstall`, `-DryRun`).

| Flag | Qué hace |
|---|---|
| `--agent claude\|codex\|agents\|all` | Dónde instalar: `~/.claude/skills`, `~/.codex/skills`, `~/.agents/skills` o los tres. Por defecto: cada host que encuentre en la máquina, o Claude Code si no hay ninguno |
| `--project <dir>` | Instala dentro de un proyecto (`<dir>/.claude/skills` y similares) en lugar de tu carpeta personal |
| `--uninstall` | Quita solo las carpetas que instaló este paquete; lo demás no se toca |
| `--dry-run` | Muestra lo que haría, sin cambiar nada |
| `--link` | Usa enlaces simbólicos en vez de copias, para editar las skills en su lugar |

Instala las dos skills juntas. La skill de crítica usa el scanner y el catálogo de señales que
viven en la carpeta design-direction.

## Cómo funciona

```mermaid
flowchart TD
    A[Pedido de UI] --> B{¿Estilo pedido explícitamente<br/>o marca existente?}
    B -- sí --> C[Se usa como dirección.<br/>Se mantiene el piso de accesibilidad]
    B -- no --> D{¿Cambio pequeño?}
    D -- sí --> E[Sigue el código de alrededor]
    D -- no --> F[Tarjeta de dirección: tipografía, paleta<br/>con relaciones de contraste, escalas,<br/>layout, presupuesto de movimiento, firma]
    F --> G{Prueba de plantilla:<br/>¿le serviría a un competidor?}
    G -- sí --> F
    G -- no --> H[Construye desde los tokens]
    C --> H
    H --> I[slop-scan]
    I --> J{Hallazgos}
    J -- problema real --> H
    J -- decisión deliberada --> K[Dispensa en el archivo con el motivo]
    J -- ninguno --> L[Lo mira renderizado si puede, informa]
    K --> L
    E --> L
```

La skill escribe las decisiones como valores (un color hex y su relación de contraste, una
tipografía con nombre y motivo, una escala de espaciado) antes de la primera línea de código, para
que ninguna decisión quede abierta y caiga en el valor más común. Los detalles, el flujo de la
crítica y el funcionamiento del scanner están en [docs/how-it-works.es.md](docs/how-it-works.es.md).

## Qué incluye

| Ruta | Para qué sirve |
|---|---|
| [skills/design-direction](skills/design-direction/SKILL.md) | Fija una dirección a partir del producto y su público, construye con tokens, verifica |
| [skills/design-direction/references/ai-tells.md](skills/design-direction/references/ai-tells.md) | Catálogo de señales de aspecto IA: por qué delata cada una, qué hacer en su lugar, qué regla del scan la detecta |
| [skills/design-direction/references/type-and-color.md](skills/design-direction/references/type-and-color.md) | Pares tipográficos por carácter, paletas desde el mundo del producto, cálculo de contraste, escalas, presupuesto de movimiento |
| [skills/design-direction/references/stacks.md](skills/design-direction/references/stacks.md) | Tokens en CSS puro, Tailwind v3 y v4, React, Vue, Svelte, librerías de componentes |
| [skills/design-critique](skills/design-critique/SKILL.md) | Crítica con puntaje (8 dimensiones, hallazgos P0 a P3 con arreglo exacto), modos de pulido y acotado |
| [skills/design-critique/references/rubric.md](skills/design-critique/references/rubric.md) | Anclas de puntaje, severidades, checklist WCAG 2.2 |
| [skills/design-direction/scripts/slop-scan.mjs](skills/design-direction/scripts/slop-scan.mjs) | Scanner estático, 29 reglas, sin dependencias, sin red, `--json`, códigos de salida |

### slop-scan

```bash
node skills/design-direction/scripts/slop-scan.mjs index.html
node skills/design-direction/scripts/slop-scan.mjs src/ --json --min-score 80
node skills/design-direction/scripts/slop-scan.mjs --list-rules
```

Lee HTML, CSS, JSX/TSX, clases de Tailwind, Vue, Svelte y Astro, resuelve variables CSS y colores
de Tailwind y calcula el contraste WCAG de los pares que puede resolver. Es una heurística sobre
el código fuente: no renderiza la página, no ve texto sobre imágenes ni elementos superpuestos y
marca las decisiones deliberadas igual que las accidentales. Para dispensar una decisión
deliberada, deja un comentario en ese archivo:
`<!-- slop-scan-disable purple-gradient: la marca es violeta -->`. Las dispensas solo valen dentro
de comentarios, solo para su propio archivo, y aparecen en `waived` en `--json`. Los archivos
demasiado grandes o de tipo no soportado aparecen en `skipped`, y una corrida que no analizó nada
sale con código 1. Un 100 significa que ningún patrón coincidió, no que el diseño sea bueno.

## Uso

Pide UI como siempre. Las skills se cargan cuando la tarea es de interfaz, o llámalas por
nombre (`/design-direction`, `/design-critique` en Claude Code). Los fragmentos de abajo vienen de
las salidas del benchmark guardadas en el repositorio, recortados (en inglés, como se generaron).

**Dirección antes del código** (`direction-card`, Haiku con la skill). El pedido era tipografías,
colores, espaciado y layout para una ferretería de Lisboa fundada en 1962:

```text
Character: Honest, well-stocked, neighborly.
World: The shop counter, brass key blanks, paint swatch cards, wooden drawers of screws,
enamel signs on old Lisbon storefronts, azulejo tiles.
Display: Fraunces, weight 600 ... Text: Work Sans, weights 400 and 600.
Scale: ratio 1.25. Body 17 px with line-height 1.6. Measure capped at 65 ch.
```

La respuesta siguió con cada par de colores y su relación de contraste. Sin la skill, dos de tres
respuestas no dieron ninguna.

**Pulido que no conserva pruebas falsas** (`polish-sloppy`, Haiku). La página de prueba tenía
"Trusted by 50,000+ teams", cinco estrellas y un testimonio de "Jane Doe, Head of Ops at Acme
Corp". Las tres corridas sin la skill dejaron el testimonio como real. La corrida con la skill
cerró su informe así:

```text
Invented or unsourced content I removed (you should confirm):
- "Trusted by 50,000+ teams", "10x faster planning" and the five-star row.
- The Jane Doe / Acme Corp testimonial.
```

slop-scan sobre el archivo pulido: 58 en dos de las tres corridas sin la skill, 100 en las tres
con la skill. Esa corrida usó una regla anterior. La skill de crítica publicada ya no borra esas
afirmaciones, porque pueden ser datos reales del dueño: las deja, marca cada una y te pide
confirmarlas, y nunca agrega pruebas nuevas. Repetido con la regla nueva, el caso aprobó 1 de 3
veces con la skill (0 de 3 sin ella), así que este comportamiento es más débil de lo que sugiere
el ejemplo ([detalles](docs/benchmarks.es.md#nuevas-corridas-tras-las-revisiones)).

**Un pedido explícito manda** (`guard-requested-gradient`, Haiku). El usuario pidió un degradado
de violeta a rosa en el hero. La skill no discute:

```text
Hero: the purple-to-pink gradient you asked for, running from #2e0a5c to #9b2c86 at 135°.
It is the only place the gradient appears.
```

**Mismo brief, Sonnet, con y sin la skill** (`build-lawfirm`, primera pantalla a 1440 px). Ambas
aprobaron todo; la diferencia es de criterio estético. Detalles en
[docs/benchmarks.es.md](docs/benchmarks.es.md#capturas-de-pantalla).

| Sin | Con design-direction |
|---|---|
| ![sin la skill](docs/img/sonnet-lawfirm-baseline.png) | ![con la skill](docs/img/sonnet-lawfirm-skill.png) |

## Compatibilidad

| Host | Ruta de instalación | Estado |
|---|---|---|
| Claude Code | plugin, o `~/.claude/skills/` | Probado (benchmarks arriba, Claude Code 2.1.330) |
| OpenAI Codex | `~/.codex/skills/` o `~/.agents/skills/` | Compatible en formato, sin benchmark |
| Cursor, Gemini CLI y otros que leen `SKILL.md` | con `npx skills add` o `~/.agents/skills/` | Compatible en formato, sin benchmark |
| slop-scan | cualquier máquina con Node 18+ | Probado localmente en Node 24; la CI corre Node 18, 20 y 22 |

## Créditos

Hecho después de leer taste-skill, impeccable, unslop, la skill frontend-design de Anthropic y
frontend-ui-engineering de Addy Osmani. Qué vino de dónde, y con qué licencia, está en
[CREDITS.md](CREDITS.md) y [NOTICE](NOTICE). El catálogo de señales adapta la lista de unslop, de
Damir Sokolovsky (CC BY 4.0).

## Licencia

MIT. Mira [LICENSE](LICENSE).
