import { Checkbox as CheckboxPrimitive } from 'radix-ui'
import { Check } from 'lucide-react'
import { SUB_DISCIPLINES, type SubDiscipline } from '@shared/types'
import { DISCIPLINE_GUIDE } from '@/lib/disciplines'
import { cn } from '@/lib/utils'

/**
 * Picture tiles for choosing sub-disciplines. Each tile is a Radix checkbox, so Tab moves
 * between tiles and Space toggles one. The name is printed under the picture (images carry
 * no caption), so it scales with the text-size setting.
 */
export function DisciplinePicker({
  isSelected,
  onToggle,
  idPrefix
}: {
  isSelected: (d: SubDiscipline) => boolean
  onToggle: (d: SubDiscipline, on: boolean) => void
  idPrefix: string
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {SUB_DISCIPLINES.map((d) => {
        const on = isSelected(d)
        return (
          <CheckboxPrimitive.Root
            key={d}
            id={`${idPrefix}-${d}`}
            checked={on}
            onCheckedChange={(v) => onToggle(d, v === true)}
            title={DISCIPLINE_GUIDE[d].tagline}
            className={cn(
              'group relative overflow-hidden rounded-lg border-2 bg-surface-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              on ? 'border-primary shadow-md' : 'border-border hover:border-input hover:shadow-sm'
            )}
          >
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
              <CheckboxPrimitive.Indicator>
                <Check className="size-3.5 text-white" strokeWidth={3} />
              </CheckboxPrimitive.Indicator>
            </span>
            <span className={cn('block px-2.5 py-2 font-display text-sm font-semibold leading-tight', on ? 'text-foreground' : 'text-muted-foreground')}>
              {d}
            </span>
          </CheckboxPrimitive.Root>
        )
      })}
    </div>
  )
}
