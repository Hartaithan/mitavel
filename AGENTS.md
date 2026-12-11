# Mitavel - Project Agent Guide

## 1. Repository & Project Structure

```text
mitavel/
+-- assets/                     # static assets (@/assets/*)
+-- design/
|   +-- DESIGN.md               # design system (tokens, typography, charts, responsive rules)
|   +-- mockups/                # current screen mockups grouped by area
+-- docs/                       # high-level product, architecture, and roadmap docs
+-- openspec/                   # config.yaml, specs/ (source of truth), changes/
+-- src/                        # source root (@/*)
|   +-- app/                    # Expo Router thin routes (compose features, no domain logic)
|   +-- components/             # shared app-level composite components
|   +-- constants/              # shared cross-feature constants
|   +-- features/               # feature-based domain modules
|   |   +-- simulation-engine/  # pure TS core (zero React, Expo, or storage imports)
|   |   +-- <feature>/          # internal slices as needed: components/, constants/, hooks/,
|   |                           # models/, schema/, utils/, co-located *.test.ts
|   +-- hooks/                  # shared reusable React hooks (use-*.ts)
|   +-- i18n/                   # localization setup and locale dictionaries
|   +-- models/                 # shared cross-feature TypeScript types
|   +-- providers/              # app-level React providers
|   +-- store/                  # Zustand root store, Zod schemas/migrations, storage adapters
|   +-- ui/                     # React Native Reusables / Uniwind UI primitives
|   +-- utils/                  # shared pure utilities + co-located *.test.ts
|   +-- global.css              # Uniwind global stylesheet
+-- tests/                      # shared test setup, fixtures, mocks, integration tests
```

## 2. File & Code Conventions

- Use `kebab-case` for all files and directories under `src/` and `tests/`, except Expo Router conventions (`_layout.tsx`, `[id].tsx`, `+not-found.tsx`, `(tabs)`).
- Co-locate unit tests (`*.test.ts`) next to source files; place cross-feature integration tests and canonical fixtures under `tests/`.
- Use path aliases `@/*` (`./src/*`) and `@/assets/*` (`./assets/*`).
- Keep `src/features/simulation-engine/` strictly pure TypeScript with zero React, Expo, or storage imports.
- Keep all canonical examples, test fixtures, and docs anonymized (no real personal bank names or real user portfolio figures).
- Install React Native Reusables primitives under `src/ui/` via `@react-native-reusables/cli` (Uniwind) and keep CLI-generated files untouched (formatting only) until manual customization is needed.
- Avoid nested ternary operators; use explicit `if` statements, early returns, or a small helper function instead.

## 3. OpenSpec + `design/` Workflow

- `openspec/specs/` is the source of truth for implemented behavior; `docs/` holds high-level product/architecture/roadmap context; `design/` holds visual tokens and mockups.
- UI changes follow this loop:
  1. `openspec-propose` - draft `proposal.md` and `specs/` (behavior, invariants, edge cases only).
  2. `design/mockups/<area>/` - build or update mockups from the draft specs and `design/DESIGN.md` (updating `design/DESIGN.md` if new tokens or patterns emerge).
  3. `openspec-update-change` - sync behavior discoveries back into `specs/`, reference `design/DESIGN.md` and exact `design/mockups/<area>/` paths in `design.md`, and finalize `tasks.md`.
  4. `openspec-apply-change` - implement tasks against agreed `specs/`, `design.md`, and mockups.
  5. `openspec-archive-change` - merge delta specs into `openspec/specs/` and archive the change.
- Keep `design/mockups/` clean: overwrite current mockups per area rather than keeping `v1`/`v2`/`final` copies (git preserves history).
- Never put colors, spacing, or pixel layout details into `openspec/specs/`.
- Whenever user-requested edits or implementation changes diverge from active OpenSpec artifacts (`proposal.md`, `specs/`, `design.md`, `tasks.md`) or project docs (`docs/`, `design/`), synchronize those documents immediately in the same turn.

## 4. Task-per-Commit Discipline

- During `openspec-apply-change`, implement one atomic task (or commit-sized task group) from `tasks.md` at a time unless asked to batch tasks.
- After each task: run `npm run check` and relevant unit tests, mark the task complete in `tasks.md`, summarize what changed, and propose a one-line commit message so the user can commit cleanly before the next task.
