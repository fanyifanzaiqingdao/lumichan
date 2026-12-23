import revision from '../../public/api/data/sample-copy-v4.json' with { type: 'json' }

// Only approved text paths change. Stable IDs retain reordered records and media.
export function applySampleCopy(page, name) {
  if (page.sampleCopyRevision === revision.revision) return page
  const result = structuredClone(page)
  for (const { path, value } of revision.pages[name] || []) {
    let node = result
    for (let i = 0; i < path.length; i++) {
      const part = path[i]
      const key = typeof part === 'object' ? (Array.isArray(node) ? node.findIndex(item => item?.[part.key] === part.value) : -1) : part
      if (key === -1 || node == null) break
      if (i === path.length - 1) node[key] = structuredClone(value)
      else { node[key] ??= typeof path[i + 1] === 'number' ? [] : {}; node = node[key] }
    }
  }
  result.sampleCopyRevision = revision.revision
  return result
}
