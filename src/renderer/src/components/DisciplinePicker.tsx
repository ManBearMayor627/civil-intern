import * as React from 'react'
import { Checkbox as CheckboxPrimitive, RadioGroup } from 'radix-ui'
import { Check, Image as ImageIcon, List } from 'lucide-react'
import { SUB_DISCIPLINES, type SubDiscipline } from '@shared/types'
import { DISCIPLINE_GUIDE } from '@/lib/disciplines'
import { cn } from '@/lib/utils'
import { CheckboxField } from '@/components/ui/radix'

// --- Pictures / List preference ------------------------------------------------------

export type DisciplineStyle = 'pictures' | 'list'
const STYLE_KEY = 'civilintern.disciplineStyle'
const styleListeners = new Set<() => void>()

function readStyle(): DisciplineStyle {
  return localStorage.getItem(STYLE_KEY) === 'list' ? 'list' : 'pictures'
}

/** The student's choice of picture tiles or a plain list, shared by every picker on screen. */
export function useDisciplineStyle(): [DisciplineStyle, (s: DisciplineStyle) => void] {
  const style = React.useSyncExternalStore((l) => {
    styleListeners.add(l)
    return () => styleListeners.delete(l)
  }, readStyle)
  const setStyle = React.useCallback((s: DisciplineStyle) => {
    localStorage.setItem(STYLE_KEY, s)
    for (const l of styleListeners) l()
  }, [])
  return [style, setStyle]
}

/** Small segmented switch: Pictures | List. */
export function DisciplineStyleSwitch() {
  const [style, setStyle] = useDisciplineStyle()
  return (
    <RadioGroup.Root
      value={style}
      onValueChange={(v) => setStyle(v as DisciplineStyle)}
      aria-label="Show sub-disciplines as"
      orientation="horizontal"
      className="inline-flex rounded-md border border-border bg-surface-2 p-0.5"
    >
      {(
        [
          ['pictures', 'Pictures', ImageIcon],
          ['list', 'List', List]
        ] as const
      ).map(([value, label, Icon]) => (
        <RadioGroup.Item
          key={value}
          value={value}
          className="inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=checked]:bg-surface data-[state=checked]:text-foreground data-[state=checked]:shadow-sm"
        >
          <Icon aria-hidden="true" className="size-3.5" />
          {label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}

// --- Picker -----------------------------------------------------------------------------

type PickerProps =
  | { selection: 'multi'; isSelected: (d: SubDiscipline) => boolean; onToggle: (d: SubDiscipline, on: boolean) => void }
  | { selection: 'single'; value: SubDiscipline | null; onChange: (d: SubDiscipline) => void }

/**
 * Sub-discipline chooser in the student's preferred style: picture tiles or a plain list.
 * "multi" (Profile interests) uses checkboxes; "single" (one per search) uses radio buttons.
 * Radix primitives throughout, so Tab, Space and the arrow keys work as expected.
 */
export function DisciplinePicker(props: PickerProps & { idPrefix: string; ariaLabel?: string }) {
  const [style] = useDisciplineStyle()
  const label = props.ariaLabel ?? 'Sub-disciplines'

  if (props.selection === 'single') {
    return (
      <RadioGroup.Root
        value={props.value ?? ''}
        onValueChange={(v) => props.onChange(v as SubDiscipline)}
        aria-label={label}
        className={style === 'pictures' ? TILE_GRID : 'grid gap-3 sm:grid-cols-2'}
      >
        {SUB_DISCIPLINES.map((d) =>
          style === 'pictures' ? (
            <RadioGroup.Item
              key={d}
              value={d}
              id={`${props.idPrefix}-${d}`}
              title={DISCIPLINE_GUIDE[d].tagline}
              className={tileClass(props.value === d)}
            >
              <Tile d={d} on={props.value === d} />
            </RadioGroup.Item>
          ) : (
            <label key={d} className="flex cursor-pointer items-center gap-3 text-sm">
              <RadioGroup.Item
                value={d}
                id={`${props.idPrefix}-${d}`}
                className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-input bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=checked]:border-primary"
              >
                <RadioGroup.Indicator className="size-2.5 rounded-full bg-primary" />
              </RadioGroup.Item>
              {d}
            </label>
          )
        )}
      </RadioGroup.Root>
    )
  }

  if (style === 'list') {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {SUB_DISCIPLINES.map((d) => (
          <CheckboxField
            key={d}
            id={`${props.idPrefix}-${d}`}
            label={d}
            checked={props.isSelected(d)}
            onCheckedChange={(on) => props.onToggle(d, on)}
          />
        ))}
      </div>
    )
  }

  return (
    <div className={TILE_GRID}>
      {SUB_DISCIPLINES.map((d) => {
        const on = props.isSelected(d)
        return (
          <CheckboxPrimitive.Root
            key={d}
            id={`${props.idPrefix}-${d}`}
            checked={on}
            onCheckedChange={(v) => props.onToggle(d, v === true)}
            title={DISCIPLINE_GUIDE[d].tagline}
            className={tileClass(on)}
          >
            <Tile d={d} on={on} />
          </CheckboxPrimitive.Root>
        )
      })}
    </div>
  )
}

const TILE_GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4'

const tileClass = (on: boolean) =>
  cn(
    'group relative overflow-hidden rounded-lg border-2 bg-surface-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    on ? 'border-primary shadow-md' : 'border-border hover:border-input hover:shadow-sm'
  )

/** Picture, corner check and printed name. The name is the tile's accessible label. */
function Tile({ d, on }: { d: SubDiscipline; on: boolean }) {
  return (
    <>
      <img
        src={DISCIPLINE_GUIDE[d].image}
        alt=""
        draggable={false}
        className={cn('block aspect-[4/3] w-full object-cover transition', !on && 'grayscale-[35%]')}
      />
      <span
        aria-hidden="true"
        className={cn(
          'absolute right-2 top-2 flex size-6 items-center justify-center rounded-full border-2 transition',
          on ? 'border-white bg-primary' : 'border-white/80 bg-black/30'
        )}
      >
        {on && <Check className="size-3.5 text-white" strokeWidth={3} />}
      </span>
      <span
        className={cn(
          'block px-2.5 py-2 font-display text-sm font-semibold leading-tight',
          on ? 'text-foreground' : 'text-muted-foreground'
        )}
      >
        {d}
      </span>
    </>
  )
}
