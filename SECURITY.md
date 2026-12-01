# Security

## What this pack does on your machine

- **Skills** (`skills/*/SKILL.md` and `references/*.md`) are plain instructions. They change how
  your agent plans and writes UI code. They do not run anything by themselves.
- **slop-scan** (`skills/design-direction/scripts/slop-scan.mjs`) is a Node script your agent may
  run on files you point it at. It only reads files: it never writes, never executes the code it
  reads, never opens a network connection, and has no npm dependencies. It skips `node_modules`,
  build output and files over 1.5 MB.
- **install.sh / install.ps1** copy the `skills/` folders into your agent's skills folder
  (`~/.claude/skills`, `~/.codex/skills`, `~/.agents/skills`, or a project folder you name). They
  use no network and no sudo, back up any folder they would replace that they did not install,
  and `--uninstall` removes only folders marked as installed by this pack.
- **evals/run.mjs** is for maintainers. It runs the `claude` CLI in throwaway temp folders with
  `--permission-mode acceptEdits`, Claude Code's OS sandbox enabled for Bash and auto-memory off,
  so benchmark agents can write files in their temp folder and nowhere else. The run refuses to
  start agentic cases if the sandbox is not available (`failIfUnavailable`). The sandbox is a
  guard, not a guarantee: it limits writes, not reads, and it has only been tested on macOS. Run
  benchmarks on a machine or in a container you trust, and only when you want to spend API
  credit.

## What it does not do

No hooks, no background processes, no telemetry, no MCP servers, no downloads at install or run
time.

## The skills can suggest loading web fonts

The design-direction skill may produce pages that load fonts from Google Fonts. That is a request
from the visitor's browser to Google when the page is viewed. If that matters for your project
(privacy rules, offline use), tell the agent to self-host fonts or use the system stacks listed in
`references/type-and-color.md`.

## Reporting a problem

Open a GitHub issue at https://github.com/lineuxyz/design-taste/issues. For anything that should
not be public (for example a way to make slop-scan read files outside the paths it is given),
use GitHub's private vulnerability reporting on the repository's Security tab. Expect a first
reply within a week.
