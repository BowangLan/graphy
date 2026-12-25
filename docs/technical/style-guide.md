# Style guide

Vercel-like: deep dark, subtle and muted, compact spacing, square corners. The content on the canvas should stand out more than the UI around it.

Tokens are defined in [`src/index.css`](../../src/index.css). Use them instead of raw hex values or Tailwind's default palette.

## Color

Dark only. There is no light theme.

| Token           | Value     | Use                                         |
| --------------- | --------- | ------------------------------------------- |
| `background`    | `#000000` | Page and canvas                             |
| `surface`       | `#0a0a0a` | Panels, toolbars, cards                     |
| `hover`         | `#1a1a1a` | Hovered or selected controls                |
| `border`        | `#242424` | Default borders and dividers                |
| `border-strong` | `#454545` | Borders that need emphasis, such as inputs  |
| `grid`          | `#2a2a2a` | Canvas dot grid                             |
| `foreground`    | `#ededed` | Primary text, active controls, focus rings  |
| `muted`         | `#a1a1a1` | Secondary text and idle controls            |
| `danger`        | `#ff6166` | Errors and destructive actions              |

- Use them as utilities: `bg-surface`, `border-border`, `text-muted`.
- Stay monochrome. Use color only when it carries meaning, such as an error or a data series.
- People can color nodes with the `node-*` tokens (red, orange, yellow, green, teal, blue, purple, pink). Keep these to map content, not the interface.
- The primary action is inverted: `bg-foreground text-background`. Use at most one per view.

## Shape and depth

- Border radius is 0 everywhere. The `rounded-sm` to `rounded-4xl` utilities are removed; don't use `rounded-full` or arbitrary radii.
- Separate things with 1px borders and small surface changes. No shadows, gradients, or glows.

## Type

- Geist for everything.
- Default font size is `13px` (`text-base` on `body`).
- `text-xs` (11px) for keys, badges, and micro metadata; `text-sm` (12px) for secondary labels, descriptions, and compact options; `text-base` (13px) for UI and reading; `text-lg` (14px) for panel titles; `text-2xl` (18px) for page titles.
- Weight 400 by default, 500 for labels, 600 for headings.
- Create hierarchy with `text-muted` before reaching for size or weight.
- Add `tabular-nums` to numbers that change.

## Spacing

Compact density, on Tailwind's 4px scale (with 2px half-steps where helpful).

| Where                         | Spacing                 |
| ----------------------------- | ----------------------- |
| Between related items         | 6px (`gap-1.5`)         |
| Between groups                | 12px (`gap-3`)          |
| Panel and card padding        | 12px (`p-3`)            |
| Between sections, screen edge | 16px (`gap-4`, `p-4`)   |
| Control height                | 32px (`h-8`)            |
| Small control / option height | 28px (`h-7`)            |

## Interaction

- Idle controls are `text-muted`; on hover they become `bg-hover text-foreground`.
- Keep motion short: color changes use `transition-colors`, popups fade in 150ms, sheets slide in 200ms, and nodes glide to a new place in 400ms. Turn movement off with `motion-reduce`.
- Selected nodes get a 1px `foreground` outline, 2px outside the border, so the node's own color stays visible.
- Focus rings are set globally, inset by 2px. Use `focus-visible:outline-offset-2` on light fills, where an inset ring wouldn't show.
- Give icon-only buttons an `aria-label`.

## Components

Shared components are in [`src/components/ui`](../../src/components/ui), built on [Base UI](https://base-ui.com). Run the app and open `/components` to see them all. Use these before writing new ones.

- Controls: Button, Input, Textarea, Select, Checkbox, RadioGroup, ChoiceGroup, Switch, Slider. Wrap inputs and selects in a Field for a label, description, or error.
- Layout and overlays: Dialog, Sheet, Popover, Menu, Tooltip, Tabs, Card, Separator, Kbd.
- Triggers take a Button through `render`: `<DialogTrigger render={<Button />}>Open</DialogTrigger>`.
- On the canvas, dragging a control inside an item won't move the item. For a custom control, add `data-canvas-interactive`.

## Anti-patterns

- **Uncapitalized buttons, labels, and titles.** Capitalize (Title Case) all action text inside buttons, labels, and titles (pages, sheets, dialogs, panels, sections). Write "Entity Types", "New Entity Type", and "Remove Type" — not "Entity types", "New entity type", or "Remove type". Keep full-sentence descriptions and helper text in sentence case.
- **Inline forms or expanding rows for entity lists.** When managing a list of entities (for example, in the Entity Types sheet), always use a contextual `Popover` or `Dialog` for create and update actions. Don't embed a permanent creation form alongside the list or expand list rows inline like an accordion to edit an item.
