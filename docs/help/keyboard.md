# Keyboard shortcuts

Navigate your map, add nodes, and toggle focus layout without leaving the keyboard.

To view shortcuts inside the app, press `?` or click the keyboard button in the bottom-right toolbar.

## Reference

| Key                    | Node selected                   | Editing                | Nothing selected         |
| ---------------------- | ------------------------------- | ---------------------- | ------------------------ |
| `Tab`                  | Add a child                     | Finish and add a child | Move to the next control |
| `Enter`                | Add a sibling                   | Finish                 | –                        |
| `Ctrl/Cmd+D`           | Duplicate selection             | –                      | –                        |
| `Ctrl/Cmd+Enter`       | Start or leave the focus layout | Finish                 | –                        |
| `Space` (tap)          | Edit                            | Type a space           | –                        |
| `Shift+Enter`          | –                               | New line               | –                        |
| Arrow keys             | Select the nearest node that way | Move the cursor       | Pan                      |
| `Alt+←` or `Alt+→`     | Select a connected node, against or along its edge | –   | –                        |
| `Delete` or `Backspace` | Delete                         | Delete text            | –                        |
| `Escape`               | Exit Solo, unwind mode, or deselect | Undo this edit | Exit Solo or unwind mode |
| `G`                    | Toggle Group Rail               | –                      | Toggle Group Rail        |
| `,` / `.`              | Previous or Next Group          | –                      | Previous or Next Group   |
| `1`–`9`                | Jump to Group 1–9               | –                      | Jump to Group 1–9        |
| `0`                    | Fit All Groups                  | –                      | Fit All Groups           |

`Delete` and `Escape` also work on a selected edge.

## Tips

- Adding a sibling to a node without a parent adds another unconnected node below it.
- `Ctrl/Cmd+Enter` works when **Focus node behavior** is set to Highlight (in [Settings](settings.md)) and one node is selected. The focus layout shows only the node and those connected to it, and follows the arrow keys and nodes you add. Press it again or press `Escape` to return to the earlier layout with the node still selected; another `Escape` deselects it. Clicking another node or empty canvas also returns. It does nothing while an explore mode or an unfolded card is open.
- Holding `Space` and dragging pans the canvas, with or without a node selected. Only a tap starts editing.
