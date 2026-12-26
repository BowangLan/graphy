# Settings

Customize the canvas grid, snapping, scrolling, edge shape, default node color, and focus behavior.

Click the settings button in the bottom-right toolbar, or press `Ctrl/Cmd+,` when you aren't editing text.

## Options

| Setting             | Choices                                              | Default   |
| ------------------- | ---------------------------------------------------- | --------- |
| Sound Effects       | On or off                                            | On        |
| Grid                | Dots, lines, or none                                 | Dots      |
| Snap to grid        | On or off                                            | Off       |
| Scroll to           | Pan or zoom                                          | Pan       |
| Edge shape          | Curved, organic, arc, straight, smooth step, or elbow | Curved   |
| New node color      | None, or one of the eight colors                     | None      |
| Focus node behavior | Highlight or focus layout                            | Highlight |
| Hide other nodes    | On or off (in focus layout)                          | Off       |
| Expand focused node | On or off (in focus layout)                          | Off       |

## Sounds

Open **Settings → Sounds** to choose a sound for each node, connection, or interface event. Use the switch beside an event to mute it while keeping its sound. Selecting a sound previews it when the event and **Sound Effects** are on. Press the play button to hear it again.

**Sound Effects** mutes everything without clearing individual choices. **Reset Event Sounds** restores the default sounds and turns all events back on, leaving the master switch and general settings unchanged.

## How settings behave

- Changes apply right away and are saved in this browser. They aren't part of a map.
- Sound Effects plays short cues for hovering over, selecting, editing, adding, moving, connecting, and deleting nodes, as well as opening panels and changing views or settings.
- Snapping applies while dragging, to the top-left corner of the node you drag. It works even with the grid hidden, and other selected nodes keep their distance from it.
- Changing the edge shape updates every connection on the map, not just new ones.
- A new node color shows as a left border. Existing nodes keep their current color.
