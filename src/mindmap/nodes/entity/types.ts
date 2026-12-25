import type { RollupSpec } from '../../../graph/queries'

export type SheetRowColumn = {
  key: string
  label: string
  width: number
  isRollup?: boolean
  rollupSpec?: RollupSpec
  isOther?: boolean
}

export type CompareDiffKey = {
  key: string
  allSame: boolean
}

export type RowAnchorsChangeHandler = (
  nodeId: string,
  anchors: Map<string, number> | null,
) => void
