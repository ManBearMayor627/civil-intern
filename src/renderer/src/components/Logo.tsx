/**
 * CivilIntern logo (Concept 3 from the logo study): a hard hat sitting on the deck of an arch
 * bridge. "full" has the truss lines for larger sizes; "simple" drops them so the mark stays
 * crisp at icon sizes. build/icon.svg uses the same geometry for the app icon.
 */

// Arch from (22,112) to (138,112) through the deck at (80,70): y = 112 - 168 t (1 - t).
const archY = (x: number) => {
  const t = (x - 22) / 116
  return 112 - 168 * t * (1 - t)
}
const POSTS = [34, 46, 58, 102, 114, 126]
const SIMPLE_POSTS = 'M40 70 V90.0 M56 70 V77.2 M104 70 V77.2 M120 70 V90.0'

export function LogoMark({
  variant = 'full',
  hat = 'var(--primary)',
  bridge = 'currentColor',
  accent = 'var(--accent)',
  className
}: {
  variant?: 'full' | 'simple'
  hat?: string
  bridge?: string
  accent?: string
  className?: string
}) {
  const heavy = variant === 'simple' ? 10 : 8
  return (
    <svg viewBox="8 14 144 106" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Hard hat */}
      <path d="M34 68 A46 46 0 0 1 126 68" stroke={hat} strokeWidth={heavy} />
      <path d="M66 25 L69 44 M94 25 L91 44" stroke={hat} strokeWidth={heavy * 0.7} />
      <path d="M80 44 L83 50 L89 53 L83 56 L80 62 L77 56 L71 53 L77 50 Z" fill={accent} />
      {/* Deck (the hat's brim) */}
      <path d="M14 70 H146" stroke={bridge} strokeWidth={heavy} />
      {/* Arch and footings */}
      <path d="M22 112 Q80 28 138 112" stroke={bridge} strokeWidth={heavy} />
      <path d="M14 114 H30 M130 114 H146" stroke={bridge} strokeWidth={heavy * 0.75} />
      {/* Simple: a few heavy posts so it still reads as a bridge at icon size */}
      {variant === 'simple' && <path d={SIMPLE_POSTS} stroke={bridge} strokeWidth={heavy * 0.6} />}
      {/* Full: posts plus alternating diagonals between deck and arch */}
      {variant === 'full' && (
        <path
          d={POSTS.map((x, i) => {
            const post = `M${x} 70 V${archY(x).toFixed(1)}`
            const next = POSTS[i + 1]
            const diag = next && next - x === 12 ? ` M${x} 70 L${next} ${archY(next).toFixed(1)}` : ''
            return post + diag
          }).join(' ')}
          stroke={bridge}
          strokeWidth={3.5}
        />
      )}
    </svg>
  )
}

/** Mark plus the stacked "Civil / Intern" wordmark with the amber underline. */
export function Logo({
  hat,
  bridge,
  civil = 'var(--primary)',
  intern = 'currentColor',
  size = 'md'
}: {
  hat?: string
  bridge?: string
  civil?: string
  intern?: string
  size?: 'md' | 'lg'
}) {
  const lg = size === 'lg'
  return (
    <span className={`inline-flex items-center ${lg ? 'gap-4' : 'gap-2.5'}`}>
      <LogoMark hat={hat} bridge={bridge} className={lg ? 'h-20 w-auto' : 'h-10 w-auto'} />
      <span className={`flex flex-col font-display font-bold leading-[0.9] tracking-tight ${lg ? 'text-5xl' : 'text-xl'}`}>
        <span style={{ color: civil }}>Civil</span>
        <span style={{ color: intern }}>Intern</span>
        <span aria-hidden="true" className={`mt-1 block rounded-full bg-accent ${lg ? 'h-1.5' : 'h-[3px]'}`} />
      </span>
    </span>
  )
}
