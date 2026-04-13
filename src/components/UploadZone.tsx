import { ChevronDown, Upload, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { DragEventHandler } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.tsx'
import { Badge } from '@/components/ui/badge.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Card, CardContent } from '@/components/ui/card.tsx'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible.tsx'
import { formatKindLabel, getDocKind } from '../lib/fileTypes.ts'
import { tryAddFiles, type Slot } from '../lib/uploadSlots.ts'
import { cn } from '@/lib/utils'

export type { Slot }

const ACCEPT =
  '.txt,.docx,.pdf,.ppt,.pptx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation'

type UploadZoneProps = {
  slots: Slot[]
  onSlotsChange: (slots: Slot[]) => void
  bannerErrors: string[]
  onBannerErrors: (errors: string[]) => void
  onBannerDismiss: () => void
}

export function UploadZone({
  slots,
  onSlotsChange,
  bannerErrors,
  onBannerErrors,
  onBannerDismiss,
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const [dragActive, setDragActive] = useState(false)
  const [open, setOpen] = useState(false)

  const fileCount = slots.filter((s) => s !== null).length

  const openPicker = () => inputRef.current?.click()

  const handleFiles = (list: FileList | null) => {
    if (!list?.length) return
    const prevCount = slots.filter((s) => s !== null).length
    const { next, errors } = tryAddFiles(Array.from(list), slots)
    onSlotsChange(next)
    const nextCount = next.filter((s) => s !== null).length
    if (nextCount > prevCount) setOpen(true)
    if (errors.length) onBannerErrors(errors)
  }

  const onDrop: DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault()
    setDragActive(false)
    handleFiles(e.dataTransfer.files)
  }

  const removeAt = (index: number) => {
    const next = [...slots] as Slot[]
    next[index] = null
    onSlotsChange(next)
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card>
        <CollapsibleTrigger
          className={cn(
            'flex w-full items-start gap-3 border-b border-border/60 bg-muted/15 px-4 py-3 text-left transition-colors hover:bg-muted/30',
            open && 'border-border/80',
          )}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                id={`${inputId}-label`}
                className="text-base font-semibold leading-none"
              >
                Documents
              </span>
              {fileCount > 0 && (
                <Badge variant="secondary" className="tabular-nums">
                  {fileCount}
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground mt-1 text-xs leading-snug">
              Up to 4 files: TXT, DOCX, PDF, or PPTX (not legacy .ppt).
            </p>
          </div>
          <ChevronDown
            className={cn(
              'text-muted-foreground mt-0.5 size-5 shrink-0 transition-transform duration-200',
              open && 'rotate-180',
            )}
            aria-hidden
          />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="space-y-4 pt-4">
        {bannerErrors.length > 0 && (
          <Alert variant="destructive" className="relative pr-12">
            <AlertTitle>Could not add some files</AlertTitle>
            <AlertDescription>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm">
                {bannerErrors.map((msg, i) => (
                  <li key={i}>{msg}</li>
                ))}
              </ul>
            </AlertDescription>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute top-2 right-2"
              onClick={onBannerDismiss}
              aria-label="Dismiss messages"
            >
              <X className="size-4" />
            </Button>
          </Alert>
        )}

        <div
          className={cn(
            'flex min-h-[7.5rem] cursor-default flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors md:min-h-[8.5rem]',
            dragActive
              ? 'border-primary bg-primary/5'
              : 'border-muted-foreground/25 bg-muted/30 hover:border-muted-foreground/40',
          )}
          onDragEnter={(e) => {
            e.preventDefault()
            setDragActive(true)
          }}
          onDragLeave={(e) => {
            e.preventDefault()
            if (!e.currentTarget.contains(e.relatedTarget as Node))
              setDragActive(false)
          }}
          onDragOver={(e) => {
            e.preventDefault()
          }}
          onDrop={onDrop}
        >
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            className="sr-only"
            accept={ACCEPT}
            multiple
            onChange={(e) => {
              handleFiles(e.target.files)
              e.target.value = ''
            }}
          />
          <Upload
            className="text-muted-foreground size-8 shrink-0 opacity-80"
            aria-hidden
          />
          <div className="text-sm text-muted-foreground">
            <Button
              type="button"
              variant="link"
              className="h-auto min-h-11 p-0 text-base font-medium"
              onClick={openPicker}
            >
              Click to upload
            </Button>
            <span className="block sm:inline"> or drag files here</span>
          </div>
        </div>

        <ul className="space-y-2" aria-label="Selected files">
          {slots.map((slot, index) => (
            <li
              key={index}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"
            >
              {slot ? (
                <>
                  <Badge variant="secondary" className="shrink-0" title={formatKindLabel(getDocKind(slot.file))}>
                    {formatKindLabel(getDocKind(slot.file))}
                  </Badge>
                  <span
                    className="min-w-0 flex-1 truncate text-sm font-medium"
                    title={slot.file.name}
                  >
                    {slot.file.name}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="min-h-11 min-w-11 shrink-0 sm:min-h-9 sm:min-w-9"
                    aria-label={`Remove ${slot.file.name}`}
                    onClick={() => removeAt(index)}
                  >
                    <X className="size-4" />
                  </Button>
                </>
              ) : (
                <span className="text-muted-foreground w-full text-sm italic">
                  Empty slot
                </span>
              )}
            </li>
          ))}
        </ul>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  )
}
