import { cloudLayout } from './cloud'
import { columnsLayout } from './columns'
import type { Layout } from './types'

export type { Layout }

export const LAYOUT_TYPES = ['cloud', 'columns'] as const

export type LayoutType = (typeof LAYOUT_TYPES)[number]

/** For maps that open without an arrangement of their own, like presets. */
export const DEFAULT_LAYOUT: LayoutType = 'columns'

export const layouts: Record<LayoutType, Layout> = {
  cloud: cloudLayout,
  columns: columnsLayout,
}

export * from './axis'
export * from './compare'
export * from './corral'
export * from './gravity'
export * from './groups'
export * from './part-waters'
export * from './path-ribbon'
export * from './pivot-matrix'
export * from './sheet-columns'
