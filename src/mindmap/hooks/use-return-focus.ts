import { useCallback, useLayoutEffect, useRef } from 'react'
import { usePopupSound } from '../sounds/use-map-sounds'

/**
 * For a dialog without a trigger: returns a `finalFocus` that goes back to
 * what had focus, so a selected node's keys work again right away.
 */
export function useReturnFocus(open: boolean) {
  usePopupSound(open)
  const previousFocusRef = useRef<Element | null>(null)

  // Runs before the dialog moves focus into itself.
  useLayoutEffect(() => {
    if (open) previousFocusRef.current = document.activeElement
  }, [open])

  return useCallback(() => {
    const previous = previousFocusRef.current
    return previous instanceof HTMLElement && previous !== document.body
      ? previous
      : false
  }, [])
}
