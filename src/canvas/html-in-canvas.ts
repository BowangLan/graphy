// Types for the HTML-in-Canvas API (Chrome 157+), which TypeScript's DOM lib
// doesn't include yet. https://developer.chrome.com/docs/web-platform/html-in-canvas

declare global {
  interface HTMLCanvasElement {
    requestPaint(): void
  }

  interface CanvasRenderingContext2D {
    drawElementImage(
      element: Element,
      dx: number,
      dy: number,
      dwidth: number,
      dheight: number,
    ): void
  }
}

declare module 'react' {
  interface HTMLAttributes<T> {
    /** Lets a canvas descendant be drawn with drawElementImage. */
    drawable?: T extends HTMLElement ? '' : never
  }
}

export const supportsHtmlInCanvas =
  'requestPaint' in HTMLCanvasElement.prototype &&
  'drawElementImage' in CanvasRenderingContext2D.prototype
