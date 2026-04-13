export type PairSource =
  | 'txt-pattern'
  | 'txt-fallback'
  | 'slide'
  | 'pdf-heading'
  | 'docx-glossary'

export interface TermDefinitionPair {
  term: string
  definition: string
  source: PairSource
}

export type MatchTier = 'exact' | 'partial' | 'semantic'

export interface RankedPair extends TermDefinitionPair {
  tier: MatchTier
  /** Higher = stronger relevance within tier */
  score: number
}
