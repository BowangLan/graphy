/** Class strings shared by several components. */

export const control =
  'h-8 w-full border border-border-strong bg-background px-2.5 text-base text-foreground transition-colors placeholder:text-muted hover:border-muted data-invalid:border-danger disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50'

export const fade =
  'transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none'

export const popup = `border border-border bg-surface text-base text-foreground outline-none ${fade}`

export const popupItem =
  'flex min-h-7 cursor-default items-center gap-1.5 px-2.5 text-base text-muted outline-none select-none data-disabled:opacity-50 data-highlighted:bg-hover data-highlighted:text-foreground'

/** Small toggles, where an inset focus ring would be hidden by the fill. */
export const toggle =
  'shrink-0 border border-border-strong bg-background transition-colors hover:border-muted focus-visible:outline-offset-2 data-checked:border-foreground data-checked:bg-foreground data-disabled:pointer-events-none'

export const toggleLabel =
  'flex w-fit items-center gap-1.5 text-base has-data-disabled:opacity-50'
