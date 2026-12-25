/** Dash pattern [dash, gap] for edges connected to a selected node. */
export const FLOW_DASH: [number, number] = [6, 8]
const FLOW_CYCLE = FLOW_DASH[0] + FLOW_DASH[1]
/** World pixels per second. */
const FLOW_SPEED = 28

export const advanceFlow = (offset: number, milliseconds: number) =>
  (offset + (milliseconds / 1000) * FLOW_SPEED) % FLOW_CYCLE
