# Agent guide

Read the relevant docs before making changes:

- [Style guide](docs/style-guide.md): UI tokens, typography, spacing, shared components, and UI anti-patterns
- [Architecture](docs/architecture.md): folder layout, state, and rendering conventions
- [Extending the mind map](docs/extending.md): adding operations, node types, edge types, settings, presets, and icons
- [Features](docs/features.md): product behavior and requirements

## Tooling

Always use `bun` for installing dependencies and running scripts (`bun install`, `bun dev`, `bun run build`, `bun run test`, `bun run lint`, `bunx`).

## UI anti-patterns to avoid

Follow [docs/style-guide.md](docs/style-guide.md) for all UI work. In particular:

- **Don't leave button actions, labels, or titles uncapitalized.** Use Title Case for all action text inside buttons, labels, and titles (e.g. "Entity Types", "Add Entity Type", "Remove Type").
- **Don't use inline forms or inline-expanding rows to manage entity lists.** Always use a contextual `Popover` or `Dialog` for create and update actions when managing an entity list (e.g. in the Entity Types sheet).
