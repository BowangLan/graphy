import { describe, expect, it } from 'vitest'
import type { EntityNode, MindMapNode } from '../../graph/model'
import { createNode } from '../../graph/node-types'
import {
  formatNodeAsMarkdown,
  formatNodesAsMarkdown,
  getNodeTitle,
} from './copy'
import { computeActionBarPlacement } from './types'

describe('computeActionBarPlacement', () => {
  const barSize = { width: 140, height: 28 }
  const viewport = { width: 1200, height: 800 }

  it('places centered above the node when there is headroom', () => {
    const result = computeActionBarPlacement({
      nodeRect: { x: 400, y: 200, width: 200, height: 60 },
      barSize,
      viewport,
      safeTop: 60,
      safeBottom: 60,
    })
    expect(result).toEqual({
      x: 430,
      y: 162,
      placement: 'above',
      visible: true,
    })
  })

  it('flips below the node when too close to top chrome', () => {
    const result = computeActionBarPlacement({
      nodeRect: { x: 400, y: 65, width: 200, height: 60 },
      barSize,
      viewport,
      safeTop: 60,
      safeBottom: 60,
    })
    expect(result).toEqual({
      x: 430,
      y: 135,
      placement: 'below',
      visible: true,
    })
  })

  it('clamps horizontally inside viewport margins', () => {
    const left = computeActionBarPlacement({
      nodeRect: { x: -40, y: 200, width: 100, height: 60 },
      barSize,
      viewport,
      safeTop: 60,
      safeBottom: 60,
    })
    expect(left.x).toBe(16)

    const right = computeActionBarPlacement({
      nodeRect: { x: 1140, y: 200, width: 100, height: 60 },
      barSize,
      viewport,
      safeTop: 60,
      safeBottom: 60,
    })
    expect(right.x).toBe(1200 - 140 - 16)
  })

  it('hides when the node is completely off-screen', () => {
    const result = computeActionBarPlacement({
      nodeRect: { x: -300, y: 200, width: 200, height: 60 },
      barSize,
      viewport,
      safeTop: 60,
      safeBottom: 60,
    })
    expect(result.visible).toBe(false)
  })
})

describe('node copy formatting helpers', () => {
  it('formats entity nodes as Markdown with properties and notes', () => {
    const base = createNode('e1', 'entity:service', { x: 0, y: 0 }) as EntityNode
    const entity: EntityNode = {
      ...base,
      data: {
        label: 'API Gateway',
        properties: [
          { key: 'Tier', value: 'P0' },
          { key: 'Owner', value: '' },
        ],
        notes: 'Handles edge traffic.',
      },
    }
    expect(getNodeTitle(entity)).toBe('API Gateway')
    expect(formatNodeAsMarkdown(entity)).toBe(
      '# API Gateway\n\n- **Tier:** P0\n\nHandles edge traffic.',
    )
  })

  it('formats multiple nodes separated by horizontal rules', () => {
    const a: MindMapNode = {
      ...createNode('a', 'text', { x: 0, y: 0 }),
      type: 'text',
      data: { text: 'First thought' },
    }
    const b: MindMapNode = {
      ...createNode('b', 'text', { x: 100, y: 0 }),
      type: 'text',
      data: { text: 'Second thought' },
    }
    expect(formatNodesAsMarkdown([a, b])).toBe(
      'First thought\n\n---\n\nSecond thought',
    )
  })
})
