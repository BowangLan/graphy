# Agent guide

Read the relevant docs before making changes:

- [Help docs](docs/help/README.md): user-facing behavior and controls (split by topic under [`docs/help/`](docs/help))
- [Product requirements](docs/technical/requirements.md): feature requirements and current scope boundaries
- [Style guide](docs/technical/style-guide.md): UI tokens, typography, spacing, shared components, and UI anti-patterns
- [Architecture](docs/technical/architecture.md): folder layout, state, and rendering conventions
- [Extending the mind map](docs/technical/extending.md): adding operations, node types, edge types, settings, presets, and icons

## Tooling

Always use `bun` for installing dependencies and running scripts (`bun install`, `bun dev`, `bun run build`, `bun run test`, `bun run lint`, `bunx`).

## UI anti-patterns to avoid

Follow [docs/technical/style-guide.md](docs/technical/style-guide.md) for all UI work. In particular:

- **Don't leave button actions, labels, or titles uncapitalized.** Use Title Case for all action text inside buttons, labels, and titles (e.g. "Entity Types", "Add Entity Type", "Remove Type").
- **Don't use inline forms or inline-expanding rows to manage entity lists.** Always use a contextual `Popover` or `Dialog` for create and update actions when managing an entity list (e.g. in the Entity Types sheet).

## Agent skills

The [AI Hero skills](https://www.aihero.dev/skills) are installed in `.agents/skills/`. Use `$ask-matt` in Codex to choose a workflow. Run `bunx skills update` to update the project skills.

### Issue tracker

Track specs and tickets in [Graphy GitHub Issues](https://github.com/BowangLan/graphy/issues). See [Issue tracker](docs/agents/issue-tracker.md).

### Triage labels

Use the five default [triage labels](docs/agents/triage-labels.md).

### Domain docs

Graphy uses one glossary and one set of architecture decision records. See [Domain docs](docs/agents/domain.md).
