import { Moon, Shield, Sun, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button.tsx'

type SiteHeaderProps = {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onClearCache: () => void
  clearingCache: boolean
  onPrivacy: () => void
}

export function SiteHeader({
  theme,
  onToggleTheme,
  onClearCache,
  clearingCache,
  onPrivacy,
}: SiteHeaderProps) {
  return (
    <header className="w-full border-b border-border/80 bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/85">
      <div className="mx-auto flex w-full max-w-2xl items-center gap-2 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:gap-3 sm:px-6 lg:max-w-3xl lg:px-8">
        <img
          className="h-9 w-auto max-w-[min(40vw,8.5rem)] shrink-0 object-contain md:h-10"
          src="/logo.png"
          alt=""
          width={160}
          height={48}
          decoding="async"
          fetchPriority="high"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-base font-semibold leading-tight tracking-tight text-foreground md:text-lg">
            Dolus
          </h1>
          <p className="mt-0.5 text-pretty text-xs text-muted-foreground md:text-sm">
            vibe coded by Lu Bu
          </p>
        </div>
        <nav
          className="flex shrink-0 flex-wrap items-center justify-end gap-0.5 sm:gap-1"
          aria-label="App actions"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 gap-1 px-2 sm:min-h-9 sm:px-2.5"
            onClick={onPrivacy}
            title="Privacy (demo)"
          >
            <Shield className="size-4 shrink-0" aria-hidden />
            <span className="hidden sm:inline">Privacy</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <Sun className="size-4" aria-hidden />
            ) : (
              <Moon className="size-4" aria-hidden />
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 gap-1.5 px-2 sm:min-h-9 sm:px-3"
            onClick={onClearCache}
            disabled={clearingCache}
            aria-busy={clearingCache}
            title="Clear downloaded app cache and reset in-memory document data"
          >
            <Trash2 className="size-4 shrink-0" aria-hidden />
            <span className="hidden sm:inline">
              {clearingCache ? 'Clearing…' : 'Clear cache'}
            </span>
          </Button>
        </nav>
      </div>
    </header>
  )
}
