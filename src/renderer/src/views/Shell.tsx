import { type ReactNode, useEffect } from 'react'
import { ArrowLeft, Check, Loader2, Moon, Settings, TriangleAlert } from 'lucide-react'
import type { Capability } from '@shared/types'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { SaveStatus } from '@/hooks/useMouse'
import { cn } from '@/lib/utils'

export interface RailItem {
  key: Capability
  label: string
  icon: typeof Settings
}

export function SaveState({ status }: { status: SaveStatus }) {
  if (status === 'idle') return null
  return (
    <span className={cn('flex items-center gap-1 text-xs font-medium', status === 'saved' ? 'text-success' : status === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
      {status === 'saving' ? <Loader2 className="size-3.5 animate-spin" /> : status === 'saved' ? <Check className="size-3.5" /> : <TriangleAlert className="size-3.5" />}
      {status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved to device' : 'Not saved'}
    </span>
  )
}

function RailButton({ label, icon: Icon, active, onClick }: { label: string; icon: typeof Settings; active: boolean; onClick: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onClick={onClick}
          className={cn(
            'flex size-10 items-center justify-center rounded-lg transition-colors',
            active ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-surface-2 hover:text-foreground'
          )}
        >
          <Icon className="size-5" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

interface Props {
  name: string
  rail: RailItem[]
  section: Capability
  onSection: (c: Capability) => void
  onBack: () => void
  right?: ReactNode
  asleep?: string | null
  /** the device is busy (firmware update, Wootility), not asleep: spinner instead of moon, content stays readable */
  busy?: boolean
  loading?: boolean
  children: ReactNode
}

/** Device page frame: back + name, header actions, icon rail (device settings pinned at the bottom), content. */
export function Shell({ name, rail, section, onSection, onBack, right, asleep, busy, loading, children }: Props) {
  useEffect(() => {
    ;(window as unknown as { __nav: (c: Capability) => void }).__nav = onSection // used by the screenshot tool
  }, [onSection])
  return (
    <div className="flex h-full flex-col">
      {/* Same columns as the body below: the back button sits over the rail, the name lines up with the panel. */}
      <header className="flex h-16 shrink-0 items-center gap-group px-4">
        <div className="flex w-14 shrink-0 justify-center">
          <Button size="icon" variant="ghost" aria-label="Back to devices" onClick={onBack}>
            <ArrowLeft className="size-5" />
          </Button>
        </div>
        <h1 className="text-xl font-bold">{name}</h1>
        <div className="ml-auto flex items-center gap-group">{right}</div>
      </header>
      {asleep && (
        <div className="mx-4 mb-4 flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/8 px-4 py-3 text-sm">
          {busy ? <Loader2 className="size-4 animate-spin text-primary" /> : <Moon className="size-4 text-primary" />} {asleep}
        </div>
      )}
      <div className="flex min-h-0 flex-1 gap-group px-4 pb-4">
        <nav className="flex w-14 shrink-0 flex-col items-center gap-item rounded-xl border bg-rail py-2">
          {rail.map((r) => (
            <RailButton key={r.key} label={r.label} icon={r.icon} active={section === r.key} onClick={() => onSection(r.key)} />
          ))}
          <div className="mt-auto">
            <RailButton label="Device settings" icon={Settings} active={section === 'device'} onClick={() => onSection('device')} />
          </div>
        </nav>
        <div className={cn('flex min-w-0 flex-1 gap-group', asleep && (busy ? '[&_button:not([data-keep])]:pointer-events-none' : 'pointer-events-none opacity-50'))}>
          {loading ? (
            <div className="flex flex-1 items-center justify-center text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  )
}
