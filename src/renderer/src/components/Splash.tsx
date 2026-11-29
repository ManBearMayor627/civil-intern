import * as React from 'react'
import { Logo } from '@/components/Logo'

/**
 * Short launch intro (~3 s): a blueprint arch bridge draws itself, then the title appears.
 * Construction sounds are synthesized with Web Audio (no audio files). Any key or click skips it; it never
 * moves when the OS asks for reduced motion (it shows as a still title card instead), and
 * Settings can make it silent or turn it off.
 */

export type IntroMode = 'sound' | 'silent' | 'off'
const INTRO_KEY = 'civilintern.intro'

export function getIntroMode(): IntroMode {
  const v = localStorage.getItem(INTRO_KEY)
  return v === 'silent' || v === 'off' ? v : 'sound'
}

export function setIntroMode(mode: IntroMode): void {
  localStorage.setItem(INTRO_KEY, mode)
}

export function shouldPlayIntro(): boolean {
  return getIntroMode() !== 'off'
}

/** With reduced motion the global CSS rule jumps every animation to its end: a still title card. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** One knob for the whole intro: 1 = original speed, higher = slower. Sounds follow it too. */
const PACE = 2.6
/** Seconds on the original timeline -> CSS time at the current pace. */
const at = (seconds: number) => `${(seconds * PACE).toFixed(2)}s`
/** Animation delay and duration (original-timeline seconds), scaled by PACE. */
const timing = (delay: number, duration = 0.5) => ({ animationDelay: at(delay), animationDuration: at(duration) })
/** Whole intro (~10 s): last animation ends at ~2.65 s (original), then the title holds on screen. */
const TOTAL_MS = 2.65 * PACE * 1000 + 3300
const STILL_MS = 7000

/** Schedules the intro's sound effects on one AudioContext; returns a function that stops them. */
function playIntroSounds(still: boolean): () => void {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0.45
  master.connect(ctx.destination)
  const t0 = ctx.currentTime + 0.05

  // Heavy "thunk": a steel deck section seating on its bearings.
  const thunk = (at: number) => {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(120, at)
    o.frequency.exponentialRampToValueAtTime(48, at + 0.3)
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(0.9, at + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.4)
    o.connect(g).connect(master)
    o.start(at)
    o.stop(at + 0.45)
    // A short filtered noise burst for the impact.
    const len = Math.floor(ctx.sampleRate * 0.08)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const n = ctx.createBufferSource()
    const f = ctx.createBiquadFilter()
    const ng = ctx.createGain()
    n.buffer = buf
    f.type = 'lowpass'
    f.frequency.value = 900
    ng.gain.value = 0.35
    n.connect(f).connect(ng).connect(master)
    n.start(at)
  }

  /** White noise of the given length, for the impact wrench and hammer strikes. */
  const noise = (seconds: number) => {
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buf
    return src
  }

  // Impact wrench "brrrrt": band-passed noise chopped ~26 times a second.
  const wrench = (at: number, seconds: number) => {
    const src = noise(seconds)
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 1400
    band.Q.value = 1.2
    const chop = ctx.createGain()
    chop.gain.value = 0
    const lfo = ctx.createOscillator()
    const depth = ctx.createGain()
    lfo.type = 'square'
    lfo.frequency.value = 26
    depth.gain.value = 0.5
    lfo.connect(depth).connect(chop.gain)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, at)
    env.gain.exponentialRampToValueAtTime(0.35, at + 0.04)
    env.gain.setValueAtTime(0.35, at + seconds - 0.08)
    env.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
    src.connect(band).connect(chop).connect(env).connect(master)
    src.start(at)
    lfo.start(at)
    lfo.stop(at + seconds)
  }

  // Hammer on steel "clank": a sharp click plus a few inharmonic ringing partials.
  const clank = (at: number, pitch: number, level = 0.1) => {
    const click = noise(0.03)
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2500
    const cg = ctx.createGain()
    cg.gain.setValueAtTime(level * 2, at)
    cg.gain.exponentialRampToValueAtTime(0.0001, at + 0.03)
    click.connect(hp).connect(cg).connect(master)
    click.start(at)
    for (const [ratio, amp, decay] of [
      [1, 1, 0.35],
      [2.76, 0.6, 0.22],
      [5.4, 0.35, 0.12]
    ] as const) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'triangle'
      o.frequency.value = pitch * ratio
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(level * amp, at + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
      o.connect(g).connect(master)
      o.start(at)
      o.stop(at + decay + 0.02)
    }
  }

  // Jackhammer: rapid pneumatic hits (~22 a second), each a low thud plus a gritty rattle.
  const jackhammer = (at: number, seconds: number, level = 0.22) => {
    const hits = Math.floor(seconds * 22)
    for (let k = 0; k < hits; k++) {
      const t = at + k / 22 + (Math.random() - 0.5) * 0.004
      const fade = k < 3 ? (k + 1) / 4 : k > hits - 4 ? (hits - k) / 4 : 1
      const thud = ctx.createOscillator()
      const tg = ctx.createGain()
      thud.type = 'sine'
      thud.frequency.setValueAtTime(140, t)
      thud.frequency.exponentialRampToValueAtTime(60, t + 0.03)
      tg.gain.setValueAtTime(0.0001, t)
      tg.gain.exponentialRampToValueAtTime(level * 1.4 * fade, t + 0.002)
      tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.035)
      thud.connect(tg).connect(master)
      thud.start(t)
      thud.stop(t + 0.04)
      const grit = noise(0.03)
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 700 + Math.random() * 300
      bp.Q.value = 0.9
      const gg = ctx.createGain()
      gg.gain.setValueAtTime(level * fade, t)
      gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.028)
      grit.connect(bp).connect(gg).connect(master)
      grit.start(t)
    }
  }

  // Truck backup beeper: three square-wave beeps.
  const backupBeeps = (at: number) => {
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.value = 3200
    tone.connect(master)
    for (let k = 0; k < 3; k++) {
      const start = at + k * 0.5
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'square'
      o.frequency.value = 1040
      g.gain.setValueAtTime(0.0001, start)
      g.gain.exponentialRampToValueAtTime(0.06, start + 0.01)
      g.gain.setValueAtTime(0.06, start + 0.24)
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.26)
      o.connect(g).connect(tone)
      o.start(start)
      o.stop(start + 0.28)
    }
  }

  if (still) {
    // Nothing is being built on screen: a short site soundscape.
    jackhammer(t0 + 0.2, 1.0)
    clank(t0 + 1.5, 330, 0.12)
    jackhammer(t0 + 2.0, 0.8)
    backupBeeps(t0 + 3.3)
  } else {
    jackhammer(t0 + 0.05, 0.7) // site opens while the grid fades in
    wrench(t0 + 0.3 * PACE, 0.5 * PACE)
    thunk(t0 + 0.85 * PACE)
    HANGERS.forEach((_, i) => clank(t0 + (1.45 + i * 0.06) * PACE, 300 + (i % 4) * 45, 0.07))
    backupBeeps(t0 + 1.95 * PACE)
    jackhammer(t0 + 2.55 * PACE, 0.9) // last burst while the title holds
  }

  return () => {
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
    // finish() and the unmount cleanup can both stop the sound; close the context only once.
    window.setTimeout(() => {
      if (ctx.state !== 'closed') void ctx.close().catch(() => {})
    }, 200)
  }
}

// Arch bridge geometry (viewBox 600 x 220). The arch is a parabola from (90,170) to (510,170).
const archY = (x: number) => 170 - 120 * (1 - ((x - 300) / 210) ** 2)
const HANGERS = [150, 190, 230, 270, 330, 370, 410, 450]
const ARCH_PATH = `M90 170 Q300 -70 510 170`

export function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = React.useState(false)
  const doneRef = React.useRef(false)

  React.useEffect(() => {
    const stopSound = getIntroMode() === 'sound' ? playIntroSounds(reducedMotion()) : () => {}
    const finish = () => {
      if (doneRef.current) return
      doneRef.current = true
      setLeaving(true)
      stopSound()
      window.setTimeout(onDone, 450)
    }
    const timer = window.setTimeout(finish, reducedMotion() ? STILL_MS : TOTAL_MS)
    // Held modifiers (still down from Ctrl+R) and key repeats aren't a request to skip.
    // The key or click that skips the intro is used up here, so it doesn't also act on the app.
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || ['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return
      e.preventDefault()
      e.stopPropagation()
      finish()
    }
    const onPointer = (e: PointerEvent) => {
      e.preventDefault()
      e.stopPropagation()
      finish()
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onPointer, true)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onPointer, true)
      stopSound()
    }
  }, [onDone])

  return (
    <div
      className={`splash fixed inset-0 z-[100] grid place-items-center bg-[#1f2421] text-[#ece8e0] transition-opacity duration-500 ${leaving ? 'opacity-0' : 'opacity-100'}`}
      role="status"
      aria-label="CivilIntern is starting"
    >
      <div className="splash-grid absolute inset-0" aria-hidden="true" />
      <div className="relative flex w-[min(720px,90vw)] flex-col items-center gap-6">
        <svg viewBox="0 0 600 220" className="w-full" aria-hidden="true" fill="none" strokeLinecap="round">
          {/* Water line and piers */}
          <path d="M20 200 H580" pathLength={1} className="splash-draw" style={timing(0.15)} stroke="#3c4a43" strokeWidth="2" />
          <path d="M90 170 V200 M510 170 V200" pathLength={1} className="splash-draw" style={timing(0.2)} stroke="#ece8e0" strokeWidth="4" />
          {/* Deck */}
          <path d="M40 150 H560" pathLength={1} className="splash-draw" style={timing(0.3, 0.55)} stroke="#ece8e0" strokeWidth="5" />
          {/* Arch */}
          <path d={ARCH_PATH} pathLength={1} className="splash-draw" style={timing(0.9, 0.6)} stroke="#f2b45a" strokeWidth="4" />
          {/* Hangers */}
          {HANGERS.map((x, i) => (
            <path
              key={x}
              d={`M${x} ${archY(x).toFixed(1)} V150`}
              pathLength={1} className="splash-draw"
              style={timing(1.45 + i * 0.06, 0.2)}
              stroke="#74c69d"
              strokeWidth="2"
            />
          ))}
          {/* Dimension line, blueprint style */}
          <g className="splash-fade" style={timing(1.7)} stroke="#6b7a72" strokeWidth="1">
            <path d="M90 214 H510 M90 208 V218 M510 208 V218" />
          </g>
          <text x="300" y="212" textAnchor="middle" className="splash-fade" style={timing(1.7)} fill="#8fa197" fontSize="9" fontFamily="'Barlow Semi Condensed', sans-serif" letterSpacing="2">
            SPAN 420 FT · SUMMER 2027
          </text>
        </svg>
        <div className="splash-title flex items-center gap-3" style={timing(1.9, 0.55)}>
          <Logo size="lg" hat="#74c69d" bridge="#ece8e0" civil="#74c69d" intern="#ece8e0" />
        </div>
        <p className="splash-fade font-display text-sm uppercase tracking-[0.3em] text-[#aab1a9]" style={timing(2.1)}>
          Find it. Track it. Land it.
        </p>
      </div>
      <p className="absolute bottom-6 text-xs text-[#8a948c]">Press any key to skip</p>
    </div>
  )
}
