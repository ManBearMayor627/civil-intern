import * as React from 'react'
import { Plus, RotateCcw, Trash2, TriangleAlert } from 'lucide-react'
import type { BannedPhrase } from '@shared/letterQuality'
import { call, errorMessage } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Alert, Card, CardDescription, CardHeader, CardTitle, Input, Label } from '@/components/ui/primitives'

/**
 * Settings card for the student's banned-phrase list (REQ-CLG-18a). Starts with the Guide's
 * phrases and a better alternative for each. Drafts avoid every phrase here, and the Workshop's
 * quality checks flag any that appear. Each row saves when the student leaves the field.
 */
export function BannedPhrasesCard() {
  const [list, setList] = React.useState<BannedPhrase[] | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [savedNote, setSavedNote] = React.useState<string | null>(null)
  const id = React.useId()

  React.useEffect(() => {
    call(window.api.coverLetters.getBannedPhrases())
      .then(setList)
      .catch((err) => setError(errorMessage(err)))
  }, [])

  // Rows with a blank phrase aren't saved, but stay on screen so the student can finish them;
  // only a reset takes the list from the server.
  const save = async (next: BannedPhrase[] | null, note: string) => {
    setError(null)
    setSavedNote(null)
    if (next) setList(next)
    try {
      const saved = await call(window.api.coverLetters.saveBannedPhrases(next))
      if (next === null) setList(saved)
      setSavedNote(note)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const edit = (i: number, field: keyof BannedPhrase, value: string) =>
    setList((l) => l && l.map((b, j) => (j === i ? { ...b, [field]: value } : b)))

  return (
    <Card aria-labelledby={`${id}-heading`}>
      <CardHeader>
        <CardTitle id={`${id}-heading`}>Cover letters: banned phrases</CardTitle>
        <CardDescription>
          Clichés recruiters tune out. Drafts never use these, and the quality checks in Cover Letters flag any that
          slip into your letter, with the better alternative. Add your own, or edit these.
        </CardDescription>
      </CardHeader>
      <div className="space-y-4" aria-live="polite">
        {error && (
          <Alert tone="danger">
            <TriangleAlert aria-hidden="true" />
            <span>{error}</span>
          </Alert>
        )}
        {list === null ? (
          !error && <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <>
            <ul className="space-y-3">
              {list.map((b, i) => (
                <li key={i} className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-[14rem_1fr_auto] sm:items-end">
                  <div className="space-y-1">
                    <Label htmlFor={`${id}-p${i}`} className="text-xs">
                      Phrase
                    </Label>
                    <Input
                      id={`${id}-p${i}`}
                      value={b.phrase}
                      onChange={(e) => edit(i, 'phrase', e.target.value)}
                      onBlur={() => void save(list, 'Saved.')}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${id}-b${i}`} className="text-xs">
                      Instead
                    </Label>
                    <Input
                      id={`${id}-b${i}`}
                      value={b.better}
                      onChange={(e) => edit(i, 'better', e.target.value)}
                      onBlur={() => void save(list, 'Saved.')}
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove “${b.phrase || 'blank phrase'}”`}
                    onClick={() => void save(list.filter((_, j) => j !== i), 'Removed.')}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" size="sm" onClick={() => setList([...list, { phrase: '', better: '' }])}>
                <Plus aria-hidden="true" /> Add a phrase
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void save(null, 'Reset to the recommended list.')}>
                <RotateCcw aria-hidden="true" /> Reset to recommended
              </Button>
              {savedNote && <span className="text-sm text-muted-foreground">{savedNote}</span>}
            </div>
          </>
        )}
      </div>
    </Card>
  )
}
