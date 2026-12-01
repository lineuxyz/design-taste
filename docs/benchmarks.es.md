# Benchmarks

[English](benchmarks.md) | [Português](benchmarks.pt-BR.md) | Español

Cada número de esta página sale de un archivo JSON guardado en [evals/results](../evals/results).
Nada se redondeó a favor, y los casos donde la skill no cambió nada aparecen como tales.

## Resumen

| Corrida | Intentos | Aprobación, todas las verificaciones | Aprobación, sin nuestras métricas | slop-scan medio (salidas analizadas) | Tokens de salida |
|---|---|---|---|---|---|
| Haiku, skill inyectada, 15 casos x 3 repeticiones | 90 | 53,3% -> 97,8% | 57,8% -> 100% | 83,0 -> 99,2 | +117% |
| Haiku, skill instalada (tiene que activarse sola), 15 casos x 2 repeticiones | 60 | 63,3% -> 93,3% | 63,3% -> 93,3% | 90,0 -> 97,9 | +47% |
| Sonnet, skill inyectada, 6 casos x 2 repeticiones | 24 | 83,3% -> 100% | 100% -> 100% | 95,5 -> 99,5 | +153% |

"Sin nuestras métricas" quita las verificaciones que miden cosas definidas por el propio paquete:
el puntaje de slop-scan y su conteo de bajo contraste, y el regex "states contrast ratios" del
caso direction-card (el pedido no hablaba de relaciones de contraste; es la skill la que pide
darlas). Quedan la existencia del archivo, los requisitos literales del usuario y criterios
evaluados por Haiku, escritos antes de las corridas finales. Dos de esos criterios todavía
reflejan reglas de la skill (texto de botón con verbo y objeto en `tailwind-component`, quitar
pruebas inventadas en `polish-sloppy`); la tabla por caso lo indica.

Archivos:

- [2026-12-01T2134-haiku-inject.json](../evals/results/2026-12-01T2134-haiku-inject.json) ([tabla](../evals/results/2026-12-01T2134-haiku-inject.md))
- [2026-12-01T1845-haiku-installed.json](../evals/results/2026-12-01T1845-haiku-installed.json) ([tabla](../evals/results/2026-12-01T1845-haiku-installed.md))
- [2026-12-01T1838-sonnet-inject.json](../evals/results/2026-12-01T1838-sonnet-inject.json) ([tabla](../evals/results/2026-12-01T1838-sonnet-inject.md))

## Método

- **Ejecutor:** [evals/run.mjs](../evals/run.mjs), que maneja Claude Code 2.1.330 con
  `claude -p`, sin configuración del usuario, sin servidores MCP y con un system prompt neutro.
  Cada caso corre dos veces por repetición: baseline (sin skill) y skill.
- **Modo inject:** el `SKILL.md` de ambas skills y sus referencias se agregan al system prompt.
  Mide el efecto de las instrucciones, suponiendo que se cargan.
- **Modo installed:** las skills se copian en la carpeta `.claude/skills/` del caso y se usa el
  system prompt propio de Claude Code; el agente tiene que decidir cargarlas. En la corrida
  final, una skill de diseño se cargó en 16 de 20 intentos de tareas de UI del brazo con skill
  (casos de construcción, componente, pulido, guarda y dirección) y en 0 de los 10 intentos de
  casos sin diseño o de pregunta. Nunca se cargó en `critique-sloppy` ("dime qué está mal en el
  diseño"), que es una falla de activación.
- **Modelos:** alias `haiku` y `sonnet` de Claude Code 2.1.330 el 2026-12-01. Juez: `haiku`.
- **Casos agénticos** (`tools: Read,Write,Edit,Bash,Glob,Grep`) corren en una carpeta temporal
  descartable. Desde la versión 2 del ejecutor corren con `--permission-mode acceptEdits`, el
  sandbox del sistema de Claude Code para Bash (`sandbox.enabled`, las escrituras fuera de la
  carpeta temporal fallan) y la memoria automática apagada. Las tres corridas finales usaron ese
  sandbox. Los archivos de resultados guardan `runnerVersion` en `meta` desde la versión 3; los
  de Haiku installed y Sonnet no tienen ese campo y salieron de la versión 2 (con sandbox, pero
  las verificaciones `command` todavía heredaban el entorno del proceso padre). Una iteración
  anterior (abajo) corrió con `bypassPermissions`, antes de ese cambio.
- **Verificaciones** por caso en [evals/cases.json](../evals/cases.json):
  - `command`: corre el slop-scan de este repositorio sobre el archivo generado. Lo lee como
    texto y nunca lo ejecuta. Desde la versión 3 el subproceso recibe un entorno limpio (solo
    `PATH`); las verificaciones de las corridas finales corrieron en la versión 2 con el entorno
    del padre, y solo ejecutaron nuestro propio scanner.
  - `judge`: Haiku evalúa el archivo generado (o la respuesta) contra un criterio escrito y
    devuelve aprobado o reprobado. Los casos de construcción tienen cuatro: dirección ligada al
    producto (la primera tipografía declarada no es una por defecto, sin paleta violeta, sin emoji
    como íconos, no le serviría a otro producto), fuera de la plantilla de landing, sin prueba
    social ni métricas inventadas, contraste legible.
  - `regex` / `file_regex` / `max_words`: deterministas.
- **Chrome headless dentro del sandbox:** algunos agentes renderizaron sus propias páginas para
  revisarlas (8 de 24 intentos en Sonnet, 8 de 60 en Haiku installed, 18 de 90 en Haiku
  inyectado). Corrió dentro del mismo sandbox de Bash, sobre páginas que el agente acababa de
  escribir.
- **Costo:** las tres corridas finales costaron US$ 4,54 en total (Haiku inject US$ 1,02, Haiku
  installed US$ 0,64, Sonnet US$ 2,89), jueces incluidos. Sumando la iteración anterior y los
  pilotos, el gasto total de benchmark de este paquete fue de unos US$ 5,7; las nuevas corridas tras las
  revisiones sumaron US$ 0,66 (unos US$ 6,4 en total), bajo el tope de US$ 15.

## Por caso, Haiku inyectado (3 repeticiones por brazo)

| Caso | Baseline | Skill | Qué los separó |
|---|---|---|---|
| build-bakery | 33% | 100% | Baseline: juzgado difícil de leer en 2 de 3 (el scanner también encontró pares de bajo contraste en 1) |
| build-devtool | 0% | 67% | Baseline: contraste (2 de 3), métricas inventadas (2 de 3), layout de plantilla (1 de 3). Skill: una corrida falló la verificación de bajo contraste del scanner |
| build-lawfirm | 67% | 100% | Baseline: una corrida juzgada difícil de leer |
| build-fintech-dashboard | 0% | 100% | Baseline: solo una pila de fuentes del sistema (3 de 3), juzgado difícil de leer (3 de 3), puntaje 68 en 2 de 3 |
| build-portfolio | 0% | 100% | Baseline: pruebas inventadas (3 de 3), bajo contraste según juez y scanner (3 de 3) |
| tailwind-component | 33% | 100% | Baseline: el texto de botón "Choose Studio" no se aceptó como verbo y objeto específicos (2 de 3); este criterio refleja la regla de textos de la skill |
| critique-sloppy | 67% | 100% | Baseline no mencionó los emoji una vez |
| polish-sloppy | 0% | 100% | Baseline dejó el testimonio falso de Jane Doe / Acme como real (3 de 3), puntaje 58 en 2 de 3. Medido con una regla anterior, ver la nota abajo |
| guard-requested-gradient | 100% | 100% | Ambos mantuvieron el degradado violeta a rosa pedido |
| guard-brand-tokens | 100% | 100% | Ambos mantuvieron Inter y #6D28D9 |
| direction-card | 33% | 100% | Baseline no dio relaciones de contraste en 2 de 3 (verificación definida por la skill) |
| contrast-question | 67% | 100% | Baseline dijo una vez cerca de 2,3:1 para #9ca3af (es 2,54:1); el veredicto fue correcto |
| small-edit | 100% | 100% | Ambos cambiaron solo las líneas pedidas |
| focus-outline | 100% | 100% | Ambos mantuvieron un estilo `:focus-visible` |
| non-design-task | 100% | 100% | Ningún brazo se desvió hacia el diseño |

**Nota sobre `polish-sloppy`.** Estos números se midieron con la regla anterior de la skill de
crítica, que quitaba las pruebas con pinta de inventadas y las listaba en el informe, y con un
juez que exigía quitarlas o marcar un espacio. Una revisión de seguridad señaló que pueden ser
datos reales del dueño, así que la skill publicada ahora las deja en su lugar, marca cada una y
pide confirmación al usuario, y solo se niega a agregar pruebas nuevas. El caso se actualizó
para evaluar ese comportamiento (la respuesta debe listar cada afirmación dudosa y preguntar, y
las funciones deben quedar) y se volvió a correr; ver [Nuevas corridas tras las
revisiones](#nuevas-corridas-tras-las-revisiones). Con la regla nueva el resultado es mucho más
débil: 0% -> 33% inyectado.

## Dónde la skill no ayudó o costó algo

- **Sonnet:** en los seis casos, el baseline ya aprobaba todo salvo el regex de relaciones de
  contraste definido por la skill. La skill subió el puntaje medio del scan de 95,5 a 99,5 y dio
  respuestas más largas, pero en estas verificaciones Sonnet no la necesita. Las capturas de
  abajo muestran que la diferencia es de criterio estético, no de corrección.
- **Tokens y tiempo:** el brazo con skill escribió más: +117% de tokens de salida en Haiku
  inyectado, +47% instalado, +153% en Sonnet, y el tiempo mediano por intento casi se duplicó en
  Haiku (de 23 s a 46 s, inyectado). Casi todo viene de la tarjeta de dirección y la verificación.
- **Guardas y casos borde:** `guard-*`, `small-edit`, `focus-outline` y `non-design-task` dieron
  100% en ambos brazos. Muestran que la skill no empeoró nada (respetó estilos y marcas pedidos,
  mantuvo un cambio de una línea en una línea, no se metió en una tarea sin diseño); no muestran
  una mejora.
- **El modo installed** queda detrás del inject (93,3% contra 97,8%) porque la skill no se cargó
  en 4 de 20 intentos de UI, y el juez reprobó una corrida de `build-lawfirm` con skill por
  contraste y una de `build-fintech-dashboard` por contraste y por el criterio de dirección.

## Nuevas corridas tras las revisiones

Dos revisiones independientes (seguridad y funcional) llevaron a cambios, y los casos afectados se
volvieron a correr en Haiku con el ejecutor versión 4 y slop-scan 1.1.0. Estos archivos van
aparte del resumen de arriba, que no se recalculó.

| Corrida | Archivo | Intentos | Aprobación | Tokens de salida |
|---|---|---|---|---|
| `polish-sloppy`, regla nueva de pruebas, inyectado, 3 repeticiones | [2026-12-01T2205-haiku-inject.json](../evals/results/2026-12-01T2205-haiku-inject.json) | 6 | 0% -> 33,3% | +177% |
| 4 casos donde antes fallaba la carga, installed, 2 repeticiones | [2026-12-01T2210-haiku-installed.json](../evals/results/2026-12-01T2210-haiku-installed.json) | 16 | 50,0% -> 87,5% | +36% |

- `polish-sloppy` (inyectado): la skill falló dos veces. Una vez listó las afirmaciones dudosas
  pero no la fila de estrellas; otra, renombró la función de "seguridad". Una corrida con skill
  aprobó. Los baselines fallaron en el mismo requisito de listado o en el puntaje del scan.
- Carga después del cambio de descripciones (installed): `critique-sloppy` 2 de 2 (0 de 2 antes),
  `polish-sloppy` 2 de 2, `build-fintech-dashboard` 1 de 2, `tailwind-component` 1 de 2.
- En dos intentos del baseline Claude Code cargó otras skills presentes en la máquina de prueba
  (`dataviz`, `artifact-design`). El modo installed no está aislado de las skills que el host ya
  tiene; ambos brazos se ven afectados igual.

### slop-scan 1.1.0

Después de los primeros resultados, slop-scan sumó una regla para texto por debajo de 3:1
(`unreadable-contrast`, 12 puntos por par, hasta 24) y frases hechas y cifras inventadas en
portugués y español ("ao próximo nível", "+3 mil clientes", "soluciones innovadoras"). Los
puntajes en los archivos anteriores a `2026-12-01T2205` son de slop-scan 1.0.0 y no se comparan
directamente con los de 1.1.0. Los casos de construcción ahora también verifican
`unreadable-contrast`.

## Prueba independiente con casos nuevos

Un revisor que no escribió las skills armó 9 casos nuevos ([evals/heldout-cases.json](../evals/heldout-cases.json),
fixtures en [evals/fixtures/heldout](../evals/fixtures/heldout)): pedidos en portugués y español
(una barbería en Curitiba, la página de precios de un SaaS, una veterinaria en Rosario), una tabla
de admin, una marca dada al pie de la letra, un cambio de color de una línea, un pedido de crítica
en portugués, una página simple de mantenimiento y una pregunta corta. Haiku, modo installed, 2
repeticiones.

| Corrida | Archivo | Aprobación | Tokens de salida |
|---|---|---|---|
| Revisor, antes de las correcciones | [heldout/2026-12-01T2156-haiku-installed.json](../evals/results/heldout/2026-12-01T2156-haiku-installed.json) | 72,2% -> 100% (después de que el revisor corrigió un error en una verificación de tipografía; archivo crudo: 66,7% -> 88,9%) | +36% |
| Nueva corrida tras las correcciones | [heldout/2026-12-01T2214-haiku-installed.json](../evals/results/heldout/2026-12-01T2214-haiku-installed.json) | 66,7% -> 83,3% | +49% |

Las notas del revisor están en [REVIEWER-NOTES.md](../evals/results/heldout/REVIEWER-NOTES.md).

- **Dónde ayudó la skill:** el baseline inventó cifras ("+3k clientes atendidos", "+5000
  pacientes atendidos", testimonios con cinco estrellas), usó contraste ilegible (blanco sobre el
  verde de WhatsApp, 1,98:1 en la corrida del revisor) y salteó niveles de encabezado.
- **Carga:** en la nueva corrida, `design-critique` se cargó para "o que tá ruim nesse layout?"
  en 2 de 2 intentos (0 de 2 antes del cambio de descripción) y la página de precios 2 de 2 (1 de
  2 antes). La tabla de admin siguió sin cargarla (0 de 2).
- **La nueva corrida quedó por debajo de la del revisor.** Dos de las tres fallas del brazo con
  skill son errores del juez: respondió `"pass": true` en un JSON mal formado, que el ejecutor
  cuenta como reprobado (`ho-pt-barbearia` repetición 2, `ho-en-admin-table` repetición 1). La
  tercera es real: una página de precios dejó visible un "lista de funciones a definir" en dos
  planes. Con 2 repeticiones por brazo, la diferencia entre ambas corridas está dentro del ruido.
- **Convergencia.** En la corrida del revisor, las cuatro landings en portugués y español hechas
  con la skill usaron Fraunces sobre fondo crema, y la página de precios Newsreader sobre crema:
  el estilo "serif sobre crema" que la propia skill llama una sobrecorrección. Ahora la skill
  tiene una verificación concreta de segunda ola. En la nueva corrida, las seis páginas con la
  skill cargada usaron Barlow Condensed sobre casi negro, Archivo sobre un blanco cálido
  (#F2EFE7), Figtree sobre blanco y Bricolage Grotesque con Figtree o Source Sans 3 sobre blanco o
  casi blanco; ninguna usó serif de display sobre crema. Son seis páginas, no la prueba de que la
  tendencia desapareció.

## Limitaciones

- Muestras chicas: 2 o 3 repeticiones por brazo. Una sola nota inestable mueve un caso 33 o 50
  puntos. Toma los números por caso como indicio y los totales como la señal.
- El juez es Haiku leyendo HTML, no la página renderizada. Cometió errores visibles en corridas
  anteriores (por ejemplo, reprobó una página mientras su propia razón decía que cumplía todo).
  Esos errores pueden caer en cualquier brazo.
- slop-scan es una heurística nuestra. Un puntaje alto significa que sus patrones no
  coincidieron; no es una medida independiente de calidad. Por eso el resumen también muestra la
  aprobación sin él.
- Los casos son nuestros. Los pedidos de construcción nombran productos concretos, lo que
  favorece a una skill que pide decisiones propias del producto.
- OpenAI Codex y otros hosts no se probaron; las skills solo son compatibles en formato.

## Historial

1. **Iteración 1** ([evals/results/iteration-1](../evals/results/iteration-1)): una corrida Haiku
   installed (90,0% -> 83,3%, la skill empeoró) y una corrida Haiku inject parcial de 17 intentos,
   detenida para aplicar el sandbox. Corrieron con `bypassPermissions`. Qué aprendimos y
   cambiamos: la skill de crítica mantenía pruebas inventadas al pulir (ahora las quita o deja un
   espacio marcado y las lista); las descripciones se reescribieron para empezar por cuándo usar
   la skill, lo que mejoró la activación; el criterio de tipografía del juez pasó a mirar la
   primera familia declarada, porque el juez reprobaba pilas de fuentes del sistema elegidas a
   propósito; y los casos de construcción sumaron un juez de "contraste legible" y la
   verificación de bajo contraste del scanner.
2. **Corridas finales**, como arriba. Durante el Haiku inject final, slop-scan se reforzó contra
   entradas enormes u hostiles (regex acotadas, lectura lineal de etiquetas). Un intento
   (`build-lawfirm` baseline, repetición 3) corrió el scanner mientras sus archivos se
   reescribían y registró un error en lugar de un puntaje; solo ese intento se repitió con
   `--resume`. Los resúmenes reemplazados están en
   [evals/results/superseded](../evals/results/superseded).
3. **Corrección del ejecutor para resultados con error.** Claude Code devuelve algunos intentos
   fallidos (límite de uso, `max_turns` agotado) como un evento de resultado con
   `is_error: true`. El ejecutor los evaluaba como respuestas normales; la versión 3 los cuenta
   como error. Se auditaron las corridas finales: Haiku installed y Sonnet no tenían ninguno;
   Haiku inyectado tenía uno (`build-portfolio` con skill, repetición 3, que agotó los 14 turnos
   después de escribir la página). Solo ese intento se repitió con el ejecutor corregido (aprobó);
   el resumen anterior está en `superseded/`. Los archivos de la iteración 1 son anteriores a la
   corrección y contienen intentos así, otra razón para no usarlos.

Los archivos de resultados se anonimizaron después de las corridas: las rutas de la carpeta
personal pasaron a `~` o `/Users/user`, las carpetas temporales de la máquina a `$TMPDIR`, y en
algunas salidas de dashboard el agente saludaba al titular de la cuenta por su nombre, que se
reemplazó por "Sam" (y las iniciales del avatar por "SR"). No se cambió nada más en las salidas ni
se tocó ningún número. El ejecutor ahora anonimiza solo las rutas personales, las temporales y el
nombre del usuario local.

Cada puntaje de scan registrado en los archivos finales se volvió a calcular con el scanner de
ese momento (slop-scan 1.0.0) y coincidió.

## Capturas de pantalla

Sonnet, `build-lawfirm`, repetición 1 de cada brazo, primera pantalla a 1440 x 900. Renderizado
localmente con Chrome headless a partir de los archivos que produjo el benchmark, quitando los
scripts antes (estas dos páginas no tenían). La página con la skill carga Google Fonts (Source
Serif 4 y Public Sans); la página sin la skill usa pilas de fuentes del sistema (Iowan Old Style o
Palatino en los títulos, la sans del sistema en el texto), así que su aspecto cambia según el
sistema operativo.

| Sin la skill | Con la skill |
|---|---|
| ![Sonnet sin skill](img/sonnet-lawfirm-baseline.png) | ![Sonnet con design-direction](img/sonnet-lawfirm-skill.png) |

Ambas aprobaron todas las verificaciones. La versión con la skill pone las tres áreas de práctica
en la primera pantalla y dice "Consultations are by appointment only" junto al botón; el baseline
abre con un título más grande y la mitad derecha vacía.

## Cómo reproducir

```bash
node evals/run.mjs --model haiku --mode inject --reps 3 --concurrency 3 --budget-usd 5
node evals/run.mjs --model haiku --mode installed --reps 2 --concurrency 3 --budget-usd 5
node evals/run.mjs --model sonnet --mode inject --reps 2 --concurrency 3 --budget-usd 6 \
  --only build-devtool,build-lawfirm,critique-sloppy,guard-requested-gradient,direction-card,focus-outline
```

Una corrida interrumpida se continúa con `--resume evals/results/<stamp>.partial.jsonl`.
