import type { KeyboardEvent } from 'react'

/** A key handler that runs `action` on Enter, except while composing text. */
export const onEnter = (action: () => void) => (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
    event.preventDefault()
    action()
  }
}
