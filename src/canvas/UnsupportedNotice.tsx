export function UnsupportedNotice() {
  return (
    <p
      role="status"
      className="absolute top-4 left-1/2 -translate-x-1/2 border border-border bg-surface px-3 py-2 text-base text-muted"
    >
      This browser can’t show HTML in the canvas. Use Chrome 157 or later.
    </p>
  )
}
