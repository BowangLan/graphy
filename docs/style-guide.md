# Style guide

Vercel-like: deep dark, subtle and muted, medium spacing, square corners. The content on the canvas should stand out more than the UI around it.

Tokens are defined in [`src/index.css`](../src/index.css). Use them instead of raw hex values or Tailwind's default palette.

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
- `text-sm` for UI, `text-base` for reading, `text-2xl` for page titles.
- Weight 400 by default, 500 for labels, 600 for headings.
- Create hierarchy with `text-muted` before reaching for size or weight.
- Add `tabular-nums` to numbers that change.

## Spacing

Medium density, on Tailwind's 4px scale.

| Where                         | Spacing                 |
| ----------------------------- | ----------------------- |
| Between related items         | 8px (`gap-2`)           |
| Between groups                | 16px (`gap-4`)          |
| Panel and card padding        | 16px (`p-4`)            |
| Between sections, screen edge | 24px (`gap-6`, `p-6`)   |
| Control height                | 40px (`h-10`)           |

## Interaction

- Idle controls are `text-muted`; on hover they become `bg-hover text-foreground`.
- Keep motion short: color changes use `transition-colors`, popups fade in 150ms, and sheets slide in 200ms. Turn movement off with `motion-reduce`.
- Selected nodes get a 1px `foreground` outline, 2px outside the border, so the node's own color stays visible.
- Focus rings are set globally, inset by 2px. Use `focus-visible:outline-offset-2` on light fills, where an inset ring wouldn't show.
- Give icon-only buttons an `aria-label`.

## Components

Shared components are in [`src/components/ui`](../src/components/ui), built on [Base UI](https://base-ui.com). Run the app and open `/components` to see them all. Use these before writing new ones.

- Controls: Button, Input, Textarea, Select, Checkbox, RadioGroup, ChoiceGroup, Switch, Slider. Wrap inputs and selects in a Field for a label, description, or error.
- Layout and overlays: Dialog, Sheet, Popover, Menu, Tooltip, Tabs, Card, Separator, Kbd.
- Triggers take a Button through `render`: `<DialogTrigger render={<Button />}>Open</DialogTrigger>`.
- On the canvas, dragging a control inside an item won't move the item. For a custom control, add `data-canvas-interactive`.
