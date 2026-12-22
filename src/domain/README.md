# Domain modules

One folder per bounded context: `profile`, `exercise`, `equipment`, `program`, `cycle`, `workout`,
`stats`, `body`, `nutrition`, `coach`. Each holds typed models, validation schemas and pure
business rules for that context. No React, no IO — persistence goes through repository interfaces
in `src/data`, calculations that span contexts live in `src/engine`.
Modules are filled in by the phase that delivers them (see DEVELOPMENT_ROADMAP).
