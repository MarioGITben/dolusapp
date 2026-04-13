import { stemmer } from 'stemmer'
import { keywordFallbackPairs } from './keywordFallback.ts'
import type { MatchTier, RankedPair, TermDefinitionPair } from './types.ts'

const STOP = new Set(
  'a an the and or but if in on at to for of as is was are were been be by it its this that with from not'.split(
    ' ',
  ),
)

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
    out.add(stemmer(t))
  }
  return out
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0
  let inter = 0
  for (const x of a) {
    if (b.has(x)) inter++
  }
  const union = a.size + b.size - inter
  return union === 0 ? 0 : inter / union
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

  let stemOverlap = false
  for (const qs of qStems) {
    if (termStems.has(qs) || defStems.has(qs)) {
      stemOverlap = true
      break
    }
  }

  const jac = jaccard(qStems, defStems)

  if (stemOverlap || jac >= 0.14) {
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
      const defStems = stemSet(tokenize(pair.definition))
      return 50 + jaccard(qStems, defStems) * 50
    }
    default: {
      const _e: never = tier
      return _e
    }
  }
}

const MAX_RESULTS = 30

export function rankPairsForQuery(
  fullText: string,
  structuredPairs: TermDefinitionPair[],
  query: string,
): RankedPair[] {
  const q = query.trim()
  if (!q) return []

  const seen = new Set<string>()
  const merged: TermDefinitionPair[] = []

  for (const p of structuredPairs) {
    const k = `${p.term}\0${p.definition}\0${p.source}`
    if (seen.has(k)) continue
    seen.add(k)
    merged.push(p)
  }

  for (const p of keywordFallbackPairs(fullText, q)) {
    const k = `${p.term}\0${p.definition}\0${p.source}`
    if (seen.has(k)) continue
    seen.add(k)
    merged.push(p)
  }

  const ranked: RankedPair[] = []
  for (const pair of merged) {
    const tier = classifyTier(pair, q)
    if (tier === null) continue
    ranked.push({
      ...pair,
      tier,
      score: scorePair(pair, q, tier),
    })
  }

  ranked.sort((a, b) => {
    const tr = tierRank(a.tier) - tierRank(b.tier)
    if (tr !== 0) return tr
    return b.score - a.score
  })

  return ranked.slice(0, MAX_RESULTS)
}
