import type { NormalizedApiSpec, SearchDocument } from '../types'

export function buildSearchIndex(apis: NormalizedApiSpec[]): SearchDocument[] {
  const docs: SearchDocument[] = []

  for (const api of apis) {
    for (const op of api.operations) {
      docs.push({
        id: `${api.id}:${op.id}`,
        apiId: api.id,
        slug: op.slug,
        title: op.summary,
        path: op.path,
        method: op.method,
        tag: op.tag,
        description: op.description,
        isWebhook: op.isWebhook
      })
    }
  }

  return docs
}

export function filterSearchIndex(
  index: SearchDocument[],
  query: string,
  apiId?: string,
  tagFilter?: string
): SearchDocument[] {
  let scoped = apiId ? index.filter((item) => item.apiId === apiId) : index
  if (tagFilter && tagFilter !== 'all') {
    scoped = scoped.filter((item) => item.tag === tagFilter)
  }
  const q = query.trim().toLowerCase()
  if (!q) return scoped.slice(0, 40)

  const scored: Array<{ doc: SearchDocument, score: number }> = []
  for (const doc of scoped) {
    const title = doc.title.toLowerCase()
    const path = doc.path.toLowerCase()
    const method = doc.method.toLowerCase()
    const tag = doc.tag.toLowerCase()
    const desc = doc.description.toLowerCase()

    let score = 0
    if (title === q) score += 100
    else if (title.startsWith(q)) score += 60
    else if (title.includes(q)) score += 40
    if (path.includes(q)) score += 30
    if (method === q || method.includes(q)) score += 20
    if (tag.includes(q)) score += 15
    if (desc.includes(q)) score += 5

    if (score > 0) scored.push({ doc, score })
  }

  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, 40).map((item) => item.doc)
}
