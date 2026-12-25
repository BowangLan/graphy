/** Parameters for a damped harmonic oscillator. */
export type SpringConfig = {
  /** Hooke's law stiffness (N/m). Higher values snap faster. */
  readonly stiffness: number
  /** Viscous damping (N·s/m). Higher values reduce oscillation. */
  readonly damping: number
  /** Mass (kg). Defaults to 1. */
  readonly mass?: number
  /** Distance from target below which the spring may settle. */
  readonly restDelta?: number
  /** Speed below which the spring may settle. */
  readonly restSpeed?: number
}

/** 1D spring state (value + velocity in units/sec). */
export type SpringState = {
  value: number
  velocity: number
}

/** Standard physics presets shared across the canvas. */
export const SPRING_PRESETS = {
  /** Smooth, crisp motion for layout shifts and camera framing. */
  layout: {
    stiffness: 200,
    damping: 26,
    mass: 1,
    restDelta: 0.05,
    restSpeed: 0.5,
  },
  /** Tight, responsive spring for grid-snapped dragging. */
  dragSnap: {
    stiffness: 520,
    damping: 36,
    mass: 1,
    restDelta: 0.05,
    restSpeed: 0.5,
  },
  /** Camera framing spring, coupled to `layout` so nodes and view move in lockstep. */
  camera: {
    stiffness: 200,
    damping: 26,
    mass: 1,
    restDelta: 0.05,
    restSpeed: 0.5,
  },
} as const satisfies Record<string, SpringConfig>

/** Tighter settle thresholds for zoom (scale units rather than pixels). */
export const ZOOM_REST = {
  restDelta: 0.0005,
  restSpeed: 0.005,
} as const

/**
 * Advances a 1D damped harmonic oscillator toward `target` by `dt` seconds
 * using the exact analytical closed-form solution. Unconditionally stable and
 * frame-rate independent for any `dt >= 0`.
 *
 * Returns `true` when the spring has settled at `target`.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  dt: number,
  config: SpringConfig,
): boolean {
  const {
    stiffness,
    damping,
    mass = 1,
    restDelta = 0.05,
    restSpeed = 0.5,
  } = config

  if (dt <= 0) {
    return (
      Math.abs(state.value - target) <= restDelta &&
      Math.abs(state.velocity) <= restSpeed
    )
  }

  const x0 = state.value - target
  const v0 = state.velocity
  const omega0 = Math.sqrt(stiffness / mass)
  const zeta = damping / (2 * Math.sqrt(stiffness * mass))

  let x: number
  let v: number

  if (Math.abs(zeta - 1) < 1e-4) {
    // Critically damped
    const e = Math.exp(-omega0 * dt)
    const c = v0 + omega0 * x0
    x = target + e * (x0 + c * dt)
    v = e * (v0 - omega0 * c * dt)
  } else if (zeta < 1) {
    // Underdamped
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta)
    const e = Math.exp(-zeta * omega0 * dt)
    const a = x0
    const b = (v0 + zeta * omega0 * x0) / omegaD
    const cos = Math.cos(omegaD * dt)
    const sin = Math.sin(omegaD * dt)
    x = target + e * (a * cos + b * sin)
    v =
      e *
      ((b * omegaD - a * zeta * omega0) * cos -
        (a * omegaD + b * zeta * omega0) * sin)
  } else {
    // Overdamped
    const gamma = omega0 * Math.sqrt(zeta * zeta - 1)
    const r1 = -zeta * omega0 + gamma
    const r2 = -zeta * omega0 - gamma
    const c1 = (v0 - r2 * x0) / (2 * gamma)
    const c2 = x0 - c1
    const e1 = Math.exp(r1 * dt)
    const e2 = Math.exp(r2 * dt)
    x = target + c1 * e1 + c2 * e2
    v = c1 * r1 * e1 + c2 * r2 * e2
  }

  if (Math.abs(x - target) <= restDelta && Math.abs(v) <= restSpeed) {
    state.value = target
    state.velocity = 0
    return true
  }

  state.value = x
  state.velocity = v
  return false
}
