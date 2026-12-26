import type { Point } from '../geometry'

/** Targets that handle their own pointer and keyboard input. */
const INTERACTIVE = [
  'a',
  'button',
  'input',
  'label',
  'select',
  'textarea',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="tab"]',
  '[data-canvas-interactive]',
].join()

export function isInteractive(target: EventTarget | null) {
  return target instanceof Element && target.closest(INTERACTIVE) !== null
}

const EDITABLE = [
  'input',
  'textarea',
  '[contenteditable]:not([contenteditable="false"])',
].join()

/** Targets that should keep native text editing / browser context menus. */
export function isEditable(target: EventTarget | null) {
  return target instanceof Element && target.closest(EDITABLE) !== null
}

/** Whether Shift, Ctrl or Cmd is held, to extend a selection. */
export function isAdditive(event: {
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
}) {
  return event.shiftKey || event.ctrlKey || event.metaKey
}

export function toCanvasPoint(
  canvas: HTMLCanvasElement,
  event: { clientX: number; clientY: number },
): Point {
  const rect = canvas.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}
