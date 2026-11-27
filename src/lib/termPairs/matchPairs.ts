import { stemmer } from 'stemmer'
import type { MatchTier, RankedPair, TermDefinitionPair } from './types.ts'

const STOP = new Set(
  'a an the and or but if in on at to for of as is was are were been be by it its this that with from not what why how where when does do did can could would should will tell me about explain describe define show find much many'.split(
    ' ',
  ),
)

const CONCEPTS: Record<string, string> = {
  book: 'booking',
  reserv: 'booking',
  cost: 'price',
  fee: 'price',
  price: 'price',
  rate: 'price',
  charg: 'price',
}

function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

function tokenize(s: string): string[] {
  const m = s.toLowerCase().match(/[a-z0-9]+/g)
  return m ?? []
}

function stemSet(tokens: string[]): Set<string> {
  const out = new Set<string>()
  for (const t of tokens) {
    if (t.length < 2 || STOP.has(t)) continue
    const stem = stemmer(t)
    out.add(CONCEPTS[stem] ?? stem)
  }
  return out
}

function classifyTier(pair: TermDefinitionPair, query: string): MatchTier | null {
  const nq = normalize(query)
  if (!nq) return null

  const nt = normalize(pair.term)
  const nd = normalize(pair.definition)

  if (nt === nq || nd === nq) return 'exact'

  if (nt.includes(nq) || nd.includes(nq)) return 'partial'

  const qTokens = tokenize(query).filter((t) => !STOP.has(t))
  if (qTokens.length === 0) return null

  const qStems = stemSet(qTokens)
  const termStems = stemSet(tokenize(pair.term))
  const defStems = stemSet(tokenize(pair.definition))

  const pairStems = new Set([...termStems, ...defStems])
  let stemOverlap = 0
  for (const qs of qStems) {
    if (pairStems.has(qs)) stemOverlap++
  }

  if (asksForPrice(query)) {
    const subjectStems = [...qStems].filter((stem) => stem !== 'price')
    const subjectOverlap = subjectStems.filter((stem) =>
      pairStems.has(stem),
    ).length
    if (subjectOverlap < Math.ceil(subjectStems.length * 0.75)) return null
  }

  const minOverlap =
    qStems.size <= 2 ? qStems.size : Math.ceil(qStems.size * 0.75)
  if (stemOverlap >= minOverlap) {
    return 'semantic'
  }

  return null
}

function tierRank(t: MatchTier): number {
  switch (t) {
    case 'exact':
      return 0
    case 'partial':
      return 1
    case 'semantic':
      return 2
    default: {
      const _e: never = t
      return _e
    }
  }
}

function scorePair(
  pair: TermDefinitionPair,
  query: string,
  tier: MatchTier,
): number {
  const nq = normalize(query)
  const nt = normalize(pair.term)
  const nd = normalize(pair.definition)

  switch (tier) {
    case 'exact':
      return 100 + Math.min(nt.length, nd.length) / 10
    case 'partial': {
      const i = Math.min(
        nt.includes(nq) ? nt.indexOf(nq) : 999,
        nd.includes(nq) ? nd.indexOf(nq) : 999,
      )
      return 80 - Math.min(i, 50) / 5
    }
    case 'semantic': {
      const qStems = stemSet(tokenize(query))
      const pairStems = new Set([
        ...stemSet(tokenize(pair.term)),
        ...stemSet(tokenize(pair.definition)),
      ])
      let overlap = 0
      for (const stem of qStems) {
        if (pairStems.has(stem)) overlap++
      }
      const coverage = qStems.size === 0 ? 0 : overlap / qStems.size
      return 50 + coverage * 50
    }
    default: {
      const _e: never = tier
      return _e
    }
  }
}

const MAX_RESULTS = 30

function asksForPrice(query: string): boolean {
  return (
    /\bhow much\b|\b(?:cost|price|fee|fees|rate|rates)\b/i.test(query) &&
    !/\brate[- ]limit(?:ing)?\b/i.test(query)
  )
}

function hasExplicitAmount(pair: TermDefinitionPair): boolean {
  const text = `${pair.term} ${pair.definition}`
  return /(?:[₱$€£]\s*\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s*(?:pesos?|php|usd|dollars?|\/\s*(?:hour|hr|day|month)|per\s+(?:hour|hr|day|month)))/i.test(
    text,
  )
}

export function rankPairsForQuery(
  structuredPairs: TermDefinitionPair[],
  query: string,
): RankedPair[] {
  const q = query.trim()
  if (!q) return []
  const priceQuery = asksForPrice(q)

  const seen = new Set<string>()
  const ranked: RankedPair[] = []

  for (const p of structuredPairs) {
    if (priceQuery && !hasExplicitAmount(p)) continue
    const k = `${p.term}\0${p.definition}\0${p.source}`
    if (seen.has(k)) continue
    seen.add(k)
    const tier = classifyTier(p, q)
    if (tier === null) continue
    ranked.push({
      ...p,
      tier,
      score: scorePair(p, q, tier),
    })
  }

  ranked.sort((a, b) => {
    const tr = tierRank(a.tier) - tierRank(b.tier)
    if (tr !== 0) return tr
    return b.score - a.score
  })

  return ranked.slice(0, MAX_RESULTS)
}
