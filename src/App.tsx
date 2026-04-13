import { Wifi, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEventHandler } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.tsx'
import { Button } from '@/components/ui/button.tsx'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card.tsx'
import { Input } from '@/components/ui/input.tsx'
import { Label } from '@/components/ui/label.tsx'
import { Progress } from '@/components/ui/progress.tsx'
import { PrivacyCallPage } from '@/components/PrivacyCallPage.tsx'
import { SiteHeader } from '@/components/SiteHeader.tsx'
import { UploadZone } from '@/components/UploadZone.tsx'
import type { Slot } from '@/lib/uploadSlots.ts'
import { ResultsPanel, type ResultRow } from '@/components/ResultsPanel.tsx'
import { extractText } from '@/lib/extractText.ts'
import { fileFingerprint, type DocKind } from '@/lib/fileTypes.ts'
import { rankPairsForQuery } from '@/lib/termPairs/matchPairs.ts'
import type { TermDefinitionPair } from '@/lib/termPairs/types.ts'
import { useTheme } from '@/hooks/useTheme.ts'

const EMPTY_SLOTS: Slot[] = [null, null, null, null]

function cacheKey(slotIndex: number, file: File): string {
  return `${slotIndex}:${fileFingerprint(file)}`
}

type CachedExtraction = {
  text: string
  error?: string
  kind: DocKind
  pairs: TermDefinitionPair[]
}

export default function App() {
  const { theme, toggleTheme } = useTheme()
  const [slots, setSlots] = useState<Slot[]>(EMPTY_SLOTS)
  const [query, setQuery] = useState('')
  const [bannerErrors, setBannerErrors] = useState<string[]>([])
  const [extractCache, setExtractCache] = useState<
    Record<string, CachedExtraction>
  >({})
  const [progress, setProgress] = useState<number | null>(null)
  const [searching, setSearching] = useState(false)
  const [resultRows, setResultRows] = useState<ResultRow[]>([])
  const [clearingCache, setClearingCache] = useState(false)
  const [cacheNotice, setCacheNotice] = useState<string | null>(null)
  const [privacyCallOpen, setPrivacyCallOpen] = useState(false)
  const [offlinePrepProgress, setOfflinePrepProgress] = useState<number | null>(0)
  const [offlineToastOpen, setOfflineToastOpen] = useState(false)

  const occupied = useMemo(
    () =>
      slots
        .map((s, i) => (s ? { slotIndex: i, file: s.file } : null))
        .filter((x): x is { slotIndex: number; file: File } => x !== null),
    [slots],
  )

  const canSearch =
    occupied.length > 0 && query.trim().length > 0 && !searching

  useEffect(() => {
    setResultRows([])
  }, [slots])

  useEffect(() => {
    let cancelled = false
    let toastDismiss: ReturnType<typeof setTimeout> | undefined

    const iv = window.setInterval(() => {
      setOfflinePrepProgress((p) => {
        if (p === null || p >= 88) return p
        return Math.min(88, p + 5 + Math.random() * 9)
      })
    }, 160)

    const finish = () => {
      if (cancelled) return
      window.clearInterval(iv)
      setOfflinePrepProgress(100)
      window.setTimeout(() => {
        if (cancelled) return
        setOfflinePrepProgress(null)
        setOfflineToastOpen(true)
        toastDismiss = window.setTimeout(() => {
          if (!cancelled) setOfflineToastOpen(false)
        }, 6500)
      }, 380)
    }

    const run = async () => {
      if ('serviceWorker' in navigator) {
        try {
          await Promise.race([
            navigator.serviceWorker.ready,
            new Promise<void>((r) => setTimeout(r, 4000)),
          ])
        } catch {
          /* ignore */
        }
      }
      await new Promise((r) => setTimeout(r, 350))
      if (!cancelled) finish()
    }

    void run()

    return () => {
      cancelled = true
      window.clearInterval(iv)
      if (toastDismiss) window.clearTimeout(toastDismiss)
    }
  }, [])

  const runSearch = useCallback(async () => {
    const q = query.trim()
    if (!q || occupied.length === 0) return

    setSearching(true)
    setProgress(0)
    setBannerErrors([])

    const n = occupied.length
    const nextCache: Record<string, CachedExtraction> = { ...extractCache }
    const extracted: {
      slotIndex: number
      file: File
      text: string
      error?: string
      kind: DocKind
      pairs: TermDefinitionPair[]
    }[] = []

    try {
      for (let i = 0; i < occupied.length; i++) {
        const { slotIndex, file } = occupied[i]
        const key = cacheKey(slotIndex, file)
        let entry = nextCache[key]

        if (!entry) {
          const outcome = await extractText(file)
          if (outcome.ok) {
            entry = {
              text: outcome.text,
              kind: outcome.kind,
              pairs: outcome.pairs,
            }
          } else {
            entry = {
              text: '',
              error: outcome.error,
              kind: outcome.kind,
              pairs: [],
            }
          }
          nextCache[key] = entry
        }

        extracted.push({
          slotIndex,
          file,
          text: entry.text,
          error: entry.error,
          kind: entry.kind,
          pairs: entry.pairs,
        })

        setProgress(Math.round(((i + 1) / n) * 100))
      }

      setExtractCache(nextCache)

      const rows: ResultRow[] = extracted.map((item) => {
        if (item.error) {
          return {
            slotIndex: item.slotIndex,
            fileName: item.file.name,
            kind: item.kind,
            extractError: item.error,
            search: {
              fullText: '',
              matchCount: 0,
              rankedPairs: [],
            },
          }
        }
        const rankedPairs = rankPairsForQuery(item.text, item.pairs, q)
        return {
          slotIndex: item.slotIndex,
          fileName: item.file.name,
          kind: item.kind,
          search: {
            fullText: item.text,
            matchCount: rankedPairs.length,
            rankedPairs,
          },
        }
      })

      rows.sort((a, b) => a.slotIndex - b.slotIndex)
      setResultRows(rows)
    } finally {
      setProgress(null)
      setSearching(false)
    }
  }, [extractCache, occupied, query])

  const onSubmit: FormEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault()
    void runSearch()
  }

  const handleClearCache = useCallback(async () => {
    setClearingCache(true)
    setCacheNotice(null)
    try {
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
      setExtractCache({})
      setResultRows([])
      setBannerErrors([])
      setCacheNotice(
        'Browser cache cleared and document data reset. Reload the page to download a fresh copy of the app for offline use.',
      )
    } catch {
      setCacheNotice('Something went wrong while clearing caches.')
    } finally {
      setClearingCache(false)
    }
  }, [])

  if (privacyCallOpen) {
    return (
      <PrivacyCallPage onDecline={() => setPrivacyCallOpen(false)} />
    )
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="sticky top-0 z-50">
        <SiteHeader
          theme={theme}
          onToggleTheme={toggleTheme}
          onClearCache={() => void handleClearCache()}
          clearingCache={clearingCache}
          onPrivacy={() => setPrivacyCallOpen(true)}
        />
        {offlinePrepProgress !== null && (
          <div
            className="h-[3px] w-full overflow-hidden bg-muted/50"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(offlinePrepProgress)}
            aria-label="Preparing offline support"
          >
            <div
              className="h-full bg-primary transition-[width] duration-300 ease-out"
              style={{ width: `${offlinePrepProgress}%` }}
            />
          </div>
        )}
      </div>

      {offlineToastOpen && (
        <div
          className="animate-in fade-in slide-in-from-bottom-3 fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-50 w-[min(100%,22rem)] -translate-x-1/2 px-4 duration-300"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start gap-3 rounded-xl border border-border bg-card/95 px-4 py-3 text-sm shadow-lg backdrop-blur-md supports-backdrop-filter:bg-card/90">
            <Wifi
              className="mt-0.5 size-5 shrink-0 text-primary"
              aria-hidden
            />
            <p className="min-w-0 flex-1 text-pretty text-card-foreground">
              You&apos;re set — this app can work offline after assets are cached.
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              onClick={() => setOfflineToastOpen(false)}
              aria-label="Dismiss offline notice"
            >
              <X className="size-4" aria-hidden />
            </Button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:max-w-3xl lg:px-8">
        {cacheNotice && (
          <Alert className="relative pr-10">
            <AlertTitle>Cache</AlertTitle>
            <AlertDescription>{cacheNotice}</AlertDescription>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute top-2 right-2"
              onClick={() => setCacheNotice(null)}
              aria-label="Dismiss"
            >
              <X className="size-4" aria-hidden />
            </Button>
          </Alert>
        )}

        <Alert>
          <AlertTitle>How it works</AlertTitle>
          <AlertDescription className="text-pretty">
            Add up to four files, then search for term–definition style matches.
            After your first visit while online, this app can load offline from
            your browser cache.
          </AlertDescription>
        </Alert>

        <UploadZone
          slots={slots}
          onSlotsChange={setSlots}
          bannerErrors={bannerErrors}
          onBannerErrors={(errs) => setBannerErrors(errs)}
          onBannerDismiss={() => setBannerErrors([])}
        />

        <div className="sticky top-0 z-40 -mx-4 border-b border-border/80 bg-background/95 px-4 pb-3 pt-1 shadow-sm backdrop-blur-md supports-backdrop-filter:bg-background/80 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <Card className="shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Search</CardTitle>
              <CardDescription>
                Stays pinned while you scroll results. Exact, then partial,
                then semantic matches.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                className="flex flex-col gap-3 sm:flex-row sm:items-end"
                onSubmit={onSubmit}
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <Label htmlFor="q">Search term</Label>
                  <Input
                    id="q"
                    type="search"
                    placeholder="Keyword or phrase"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    disabled={searching}
                    autoComplete="off"
                    enterKeyHint="search"
                    className="h-11 min-h-11 sm:h-9 sm:min-h-9"
                  />
                </div>
                <Button
                  type="submit"
                  className="min-h-11 w-full shrink-0 sm:min-h-9 sm:w-auto sm:px-6"
                  disabled={!canSearch}
                >
                  Search
                </Button>
              </form>
              {progress !== null && (
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <Progress value={progress} />
                  </div>
                  <span className="text-muted-foreground w-10 shrink-0 text-right text-sm tabular-nums">
                    {progress}%
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <ResultsPanel rows={resultRows} query={query} />
      </main>
    </div>
  )
}
