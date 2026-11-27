import { useState } from 'react'
import { Badge } from '@/components/ui/badge.tsx'
import { Button } from '@/components/ui/button.tsx'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card.tsx'
import { Separator } from '@/components/ui/separator.tsx'
import type { MatchTier } from '@/lib/termPairs/types.ts'
import type { DocKind } from '@/lib/fileTypes.ts'
import { formatKindLabel } from '@/lib/fileTypes.ts'
import { escapeRegExp, type FileSearchResult } from '@/lib/searchMatches.ts'

export type ResultRow = {
  slotIndex: number
  fileName: string
  kind: DocKind
  extractError?: string
  search: FileSearchResult
}

type ResultsPanelProps = {
  rows: ResultRow[]
  query: string
}

function tierLabel(t: MatchTier): string {
  switch (t) {
    case 'exact':
      return 'Exact'
    case 'partial':
      return 'Partial'
    case 'semantic':
      return 'Word-form'
    default: {
      const _e: never = t
      return _e
    }
  }
}

function tierBadgeVariant(t: MatchTier): 'default' | 'secondary' | 'outline' {
  switch (t) {
    case 'exact':
      return 'default'
    case 'partial':
      return 'secondary'
    case 'semantic':
      return 'outline'
    default: {
      const _e: never = t
      return _e
    }
  }
}

function Highlight({
  text,
  query,
}: {
  text: string
  query: string
}) {
  const q = query.trim()
  if (!q) return <>{text}</>
  let re: RegExp
  try {
    re = new RegExp(`(${escapeRegExp(q)})`, 'gi')
  } catch {
    return <>{text}</>
  }
  const parts = text.split(re)
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={i}
            className="rounded-sm bg-primary/25 px-0.5 font-medium text-foreground dark:bg-primary/35"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}

const PAIRS_PAGE = 3

function PairBlock({
  query,
  search,
}: {
  query: string
  search: FileSearchResult
}) {
  const pairs = search.rankedPairs
  const total = pairs.length
  const [visible, setVisible] = useState(() => Math.min(PAIRS_PAGE, total))

  if (search.matchCount === 0) {
    return (
      <p className="text-muted-foreground text-sm italic">
        No relevant term–definition pairs found for this file.
      </p>
    )
  }

  const shown = pairs.slice(0, visible)
  const hasMore = visible < total

  return (
    <div className="space-y-4">
      {shown.map((rp, i) => (
        <div key={i}>
          {i > 0 && <Separator className="mb-4" />}
          <div className="space-y-3 rounded-lg border border-border/60 bg-muted/20 p-4">
            <Badge variant={tierBadgeVariant(rp.tier)} className="font-semibold">
              {tierLabel(rp.tier)}
            </Badge>
            {rp.sourcePage !== undefined && (
              <span className="text-muted-foreground text-xs">
                Page {rp.sourcePage}
              </span>
            )}
            <div>
              <span className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                Term
              </span>
              <p className="mt-1 text-pretty text-sm leading-relaxed">
                <Highlight text={rp.term} query={query} />
              </p>
            </div>
            <div>
              <span className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                Definition
              </span>
              <p className="mt-1 text-pretty text-sm leading-relaxed">
                <Highlight text={rp.definition} query={query} />
              </p>
            </div>
          </div>
        </div>
      ))}
      {hasMore && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 w-full sm:min-h-9"
            onClick={() =>
              setVisible((v) => Math.min(v + PAIRS_PAGE, total))
            }
          >
            Show more
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full sm:min-h-9"
            onClick={() => setVisible(total)}
          >
            Show all
          </Button>
        </div>
      )}
    </div>
  )
}

export function ResultsPanel({ rows, query }: ResultsPanelProps) {
  if (rows.length === 0) {
    return (
      <section aria-live="polite">
        <Card>
          <CardHeader>
            <CardTitle>Results</CardTitle>
            <CardDescription>
              Run a search to see matches grouped by file.
            </CardDescription>
          </CardHeader>
        </Card>
      </section>
    )
  }

  return (
    <section className="space-y-4" aria-live="polite">
      <div>
        <h2 className="text-foreground text-lg font-semibold tracking-tight">
          Results
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Ranked: exact match, then partial, then word-form matches (shared word
          roots).
        </p>
      </div>

      <ul className="space-y-4">
        {rows.map((row) => (
          <li key={row.slotIndex}>
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start gap-2 gap-y-2">
                  <Badge variant="outline" className="shrink-0">
                    {formatKindLabel(row.kind)}
                  </Badge>
                  <CardTitle className="min-w-0 flex-1 leading-snug">
                    <span
                      className="block break-words sm:truncate"
                      title={row.fileName}
                    >
                      {row.fileName}
                    </span>
                  </CardTitle>
                  <span className="text-muted-foreground shrink-0 text-sm tabular-nums">
                    {row.extractError
                      ? '—'
                      : `${row.search.matchCount} pair${row.search.matchCount === 1 ? '' : 's'}`}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                {row.extractError ? (
                  <p className="text-destructive text-sm">{row.extractError}</p>
                ) : (
                  <PairBlock
                    key={`${row.slotIndex}-${query}-${row.search.matchCount}`}
                    query={query}
                    search={row.search}
                  />
                )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
