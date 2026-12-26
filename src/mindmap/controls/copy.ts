import { isEntityNode, type MindMapNode } from '../../graph/model'

/** Returns a concise human-readable title for any node. */
export function getNodeTitle(node: MindMapNode): string {
  const raw = isEntityNode(node) ? node.data.label : node.data.text
  return raw.trim() || 'Untitled'
}

/** Formats a single node (label/text, properties, and notes) as Markdown. */
export function formatNodeAsMarkdown(node: MindMapNode): string {
  if (!isEntityNode(node)) {
    return node.data.text
  }
  const lines: string[] = [`# ${node.data.label || 'Untitled'}`]
  const visibleProps = node.data.properties.filter((prop) => prop.value.trim())
  if (visibleProps.length > 0) {
    lines.push('')
    for (const prop of visibleProps) {
      lines.push(`- **${prop.key}:** ${prop.value}`)
    }
  }
  if (node.data.notes?.trim()) {
    lines.push('', node.data.notes.trim())
  }
  return lines.join('\n')
}

/** Formats multiple nodes as a Markdown document. */
export function formatNodesAsMarkdown(nodes: readonly MindMapNode[]): string {
  return nodes.map(formatNodeAsMarkdown).join('\n\n---\n\n')
}

/** Copies plain text to the system clipboard, ignoring permission errors gracefully. */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false
  }
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
