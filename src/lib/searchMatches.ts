import type { RankedPair } from './termPairs/types.ts'

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export type { RankedPair }

export interface FileSearchResult {
  fullText: string
  /** Number of relevant term–definition pairs after ranking */
  matchCount: number
  rankedPairs: RankedPair[]
}
