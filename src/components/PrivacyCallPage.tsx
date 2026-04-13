import { Clock, MessageCircle, Phone, PhoneOff } from 'lucide-react'
import { useEffect, useId } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { cn } from '@/lib/utils'

type PrivacyCallPageProps = {
  onDecline: () => void
}

const iosFont =
  'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'

function IncomingCallAvatar({ variant }: { variant: 'mobile' | 'desktop' }) {
  const mobile = variant === 'mobile'
  return (
    <div
      className={cn(
        'relative flex items-center justify-center',
        mobile ? 'size-[7.25rem]' : 'size-[5.75rem]',
      )}
    >
      <span
        className="call-incoming-ring pointer-events-none absolute inset-0 rounded-full border-2 border-white/25"
        aria-hidden
      />
      <span
        className="call-incoming-ring pointer-events-none absolute inset-0 rounded-full border-2 border-white/20 [animation-delay:0.73s]"
        aria-hidden
      />
      <span
        className="call-incoming-ring pointer-events-none absolute inset-0 rounded-full border-2 border-white/12 [animation-delay:1.46s]"
        aria-hidden
      />
      <div
        className={cn(
          'call-avatar-breathe relative z-10 flex size-full items-center justify-center rounded-full font-normal text-white',
          mobile
            ? 'bg-[#3a3a3c] text-[2.35rem] ring-1 ring-white/10'
            : 'bg-gradient-to-b from-zinc-500 to-zinc-800 text-[2rem] font-medium shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-white/25',
        )}
        aria-hidden
      >
        M
      </div>
    </div>
  )
}

/** Full-screen incoming-call UI. Mobile: iPhone-style full-screen call. Desktop: framed device. */
export function PrivacyCallPage({ onDecline }: PrivacyCallPageProps) {
  const titleId = useId()

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDecline()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [onDecline])

  return (
    <div
      className={cn(
        'fixed inset-0 z-100 flex min-h-dvh flex-col',
        'bg-gradient-to-b from-[#2a2a2a] via-[#1f1f1f] to-[#141414]',
        'sm:items-center sm:justify-center sm:bg-gradient-to-br sm:from-[#1c1c1c] sm:via-[#141414] sm:to-[#0d0d0d] sm:p-6 sm:py-8 lg:p-10',
      )}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className={cn(
          'relative flex min-h-0 w-full flex-1 flex-col overflow-hidden',
          'bg-gradient-to-b from-[#323232] via-[#262626] to-[#1c1c1c]',
          'sm:bg-[#1c1c1e]',
          'min-h-dvh sm:min-h-0 sm:h-full sm:max-h-[min(92dvh,820px)]',
          'sm:max-w-[min(100%,390px)] sm:flex-none sm:rounded-[2.75rem]',
          'sm:border-10 sm:border-zinc-900 sm:shadow-2xl sm:ring-1 sm:ring-white/10',
        )}
      >
        {/* Notch — desktop frame only */}
        <div
          className="pointer-events-none absolute top-0 left-1/2 z-20 hidden h-7 w-[34%] min-w-28 -translate-x-1/2 rounded-b-3xl bg-[#0a0a0a] sm:block"
          aria-hidden
        />

        <div
          className={cn(
            'flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden',
            'pt-[max(0.5rem,env(safe-area-inset-top))] sm:pt-[max(2.5rem,env(safe-area-inset-top))]',
            'pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]',
          )}
          style={{ fontFamily: iosFont }}
        >
          <div className="call-ui-enter flex min-h-full flex-1 flex-col px-6 text-center text-white opacity-0 sm:px-7">
            {/* Monogram + expanding rings (incoming-call feel) */}
            <div className="mt-2 flex flex-col items-center sm:mt-1">
              <div className="sm:hidden">
                <IncomingCallAvatar variant="mobile" />
              </div>
              <div className="hidden sm:block">
                <IncomingCallAvatar variant="desktop" />
              </div>
            </div>

            <h1
              id={titleId}
              className={cn(
                'mt-5 max-w-[90vw] text-[2.125rem] font-normal leading-tight tracking-[-0.02em] text-white',
                'sm:mt-8 sm:max-w-none sm:text-[clamp(1.875rem,6vw,2.25rem)] sm:tracking-tight',
              )}
            >
              Si Mama ko
            </h1>
            <p
              className={cn(
                'mt-1.5 text-[1.25rem] font-normal leading-snug text-white/55',
                'sm:mt-2 sm:text-lg sm:text-white/90',
              )}
            >
              Calling...
            </p>

            {/* Remind / Message — iOS-style icon wells */}
            <div
              className={cn(
                'flex shrink-0 justify-center gap-[4.5rem] pb-10 pt-8 sm:flex-1 sm:py-10',
                'sm:gap-20',
              )}
              aria-hidden
            >
              <div className="flex flex-col items-center gap-2">
                <div
                  className={cn(
                    'flex items-center justify-center rounded-full bg-white/[0.18] sm:bg-white/12',
                    'size-[3.375rem] sm:size-12',
                  )}
                >
                  <Clock className="size-[1.375rem] text-white sm:size-6" strokeWidth={2} aria-hidden />
                </div>
                <span className="text-[0.8125rem] font-normal text-white sm:text-[13px]">
                  Remind Me
                </span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <div
                  className={cn(
                    'flex items-center justify-center rounded-full bg-white/[0.18] sm:bg-white/12',
                    'size-[3.375rem] sm:size-12',
                  )}
                >
                  <MessageCircle className="size-[1.375rem] text-white sm:size-6" strokeWidth={2} aria-hidden />
                </div>
                <span className="text-[0.8125rem] font-normal text-white sm:text-[13px]">
                  Message
                </span>
              </div>
            </div>

            {/* Decline / Accept */}
            <div
              className={cn(
                'mt-auto flex shrink-0 justify-center gap-12 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2',
                'sm:gap-14 sm:pb-2 sm:pt-0 lg:gap-16',
              )}
            >
              <div className="flex flex-col items-center gap-1.5 sm:gap-2">
                <Button
                  type="button"
                  size="icon"
                  className={cn(
                    'touch-manipulation rounded-full border-0 bg-[#ff3b30] text-white',
                    'size-14 min-h-14 min-w-14 shadow-none active:scale-[0.96] sm:size-14',
                    'hover:bg-[#ff3b30]/92 sm:shadow-md sm:hover:bg-[#ff3b30]/90',
                  )}
                  onClick={onDecline}
                  aria-label="Decline call and return to document search"
                >
                  <PhoneOff className="size-5 sm:size-[1.35rem]" strokeWidth={2.25} aria-hidden />
                </Button>
                <span className="text-[0.8125rem] font-normal text-white sm:text-[15px]">
                  Decline
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5 sm:gap-2">
                <Button
                  type="button"
                  size="icon"
                  className={cn(
                    'call-accept-pulse touch-manipulation rounded-full border-0 bg-[#34c759] text-white',
                    'size-14 min-h-14 min-w-14 disabled:opacity-100 sm:size-14 sm:shadow-md',
                    'hover:bg-[#34c759]/92 sm:hover:bg-[#34c759]/90',
                  )}
                  disabled
                  aria-label="Accept call (unavailable in demo)"
                >
                  <Phone className="size-5 -rotate-[38deg] sm:size-[1.35rem] sm:-rotate-40" strokeWidth={2.25} aria-hidden />
                </Button>
                <span className="text-[0.9375rem] font-normal text-white/90 sm:text-[15px] sm:text-white/80">
                  Accept
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p
        className="pointer-events-none absolute bottom-3 left-0 right-0 hidden px-4 text-center text-xs text-zinc-500 sm:block sm:static sm:mt-4 sm:max-w-[min(100%,390px)] sm:px-0"
        aria-hidden
      >
        Demo incoming call — Decline or press Esc to return.
      </p>
    </div>
  )
}
