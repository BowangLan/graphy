import { expect, test } from 'vitest'
import { getAttributes } from '../../../graph/attributes'
import { createDerivedProjection } from '../../../graph/derived-attributes'
import { isEntityNode } from '../../../graph/model'
import { GRAPH_PRESETS } from '../../../graph/presets'
import { getCardRows, getEditorRows } from './editor-rows'

test('every editor shows the same fields in schema order across the presets', () => {
  for (const preset of GRAPH_PRESETS) {
    const doc = createDerivedProjection()(preset.createDocument())
    for (const node of doc.nodes) {
      if (!isEntityNode(node)) continue
      const entity = doc.entityTypes!.find((t) => t.type === node.type)!
      const fields = getAttributes(entity)
      const { rows, properties, custom } = getEditorRows(
        entity,
        node.data.properties,
      )
      expect(rows.map((r) => r.key)).toEqual(fields.map((f) => f.key))
      expect(getCardRows(entity, node.data.properties)).toEqual(rows)
      expect(custom).toEqual([])
      for (const row of rows) {
        if (row.field?.kind === 'relationship') {
          expect(row.index).toBeUndefined()
          expect(row.derivedValues).toBeDefined()
        } else if (row.index !== undefined) {
          expect(properties[row.index].key).toBe(row.key)
        }
      }
    }
  }
})
