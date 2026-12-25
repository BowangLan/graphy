# Architecture

How the code is organized and why. To add something, see [extending the mind map](extending.md). For what the app does, see [features](features.md).

## Requirements

- Node types and their components extend to kinds of node beyond text.
- Connection points extend to custom ones.
- The icon library can be swapped.
- The canvas is built on HTML-in-Canvas.
- The graph engine can be tested on its own, and stays easy to maintain as operations are added.
- The interface uses Geist and a shared set of basic control and layout components.

## Parts

| Folder | What it does |
| ------ | ------------ |
| [`src/graph`](../src/graph) | The engine: the data model, layout and every operation |
| [`src/mindmap`](../src/mindmap) | The mind map UI: turns input into operations and draws the result |
| [`src/canvas`](../src/canvas) | A general canvas with pan, zoom, dragging and box selection. Knows nothing about mind maps |
| [`src/icons`](../src/icons) | Our icon names, and the library that draws them |
| [`src/components/ui`](../src/components/ui) | Shared components, covered in the [style guide](style-guide.md) |

The engine has no React, Zustand or browser code, which the linter enforces, so its tests run on their own.

## Data

A map is plain JSON (`MindMapDocument` in [`model.ts`](../src/graph/model.ts)). Each node and edge has a `type` that looks up its behavior.

## State

- A [Zustand](https://zustand.docs.pmnd.rs) store per map holds the document, the selection and the current edit ([`store.ts`](../src/mindmap/store.ts)). Components read it with `useGraph` and change it with `run` from `useRun`.
- Every change is an operation: an [Effect](https://effect.website) that takes the current state and returns the next one. If it fails, it gives a typed error and the map stays as it was.
- Anything an operation needs from outside, such as new IDs or rendered heights, comes from `GraphEnvironment` in [`operation.ts`](../src/graph/operation.ts). Tests supply predictable values.
- Settings are a separate store ([`settings.ts`](../src/mindmap/settings.ts)) saved in the browser. The engine gets the ones it needs, such as the color of new nodes, through `GraphEnvironment`.
- Short-lived UI state, such as the camera or an edge being dragged, stays in the components.

## Canvas

Node content is real HTML drawn into the canvas with the [HTML-in-Canvas API](https://developer.chrome.com/docs/web-platform/html-in-canvas). That keeps it sharp at any zoom and its controls working, but needs Chrome 157 or later.
