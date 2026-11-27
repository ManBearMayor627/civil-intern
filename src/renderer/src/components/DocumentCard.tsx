import * as React from 'react'
import { CheckCircle2, ClipboardPaste, FileText, Loader2, Trash2, TriangleAlert, Upload } from 'lucide-react'
import type { DocumentRecord, DocumentType } from '@shared/types'
import { ApiError, call, errorMessage } from '@/lib/api'
import { formatTime } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Card, CardDescription, CardHeader, CardTitle, Textarea } from '@/components/ui/primitives'

const COPY: Record<DocumentType, { title: string; description: string; pasteHint: string }> = {
  master_resume: {
    title: 'Master Resume',
    description: 'Your complete resume. Fit checks and cover letters use only what’s written here.',
    pasteHint: 'Paste your full resume text here…'
  },
  base_cover_letter: {
    title: 'Base Cover Letter',
    description: 'Optional. A general cover letter that shows your voice and style.',
    pasteHint: 'Paste your cover letter text here…'
  }
}

type FailedUpload = { message: string; filename: string | null }

function wordCount(text: string): number {
  const t = text.trim()
  return t ? t.split(/\s+/).length : 0
}

/**
 * Upload (.pdf/.docx), editable text preview, and the paste fallback for one document
 * type (REQ-PROF-01/02).
 */
export function DocumentCard({
  type,
  document,
  onChange
}: {
  type: DocumentType
  document: DocumentRecord | null
  onChange: (doc: DocumentRecord | null) => void
}) {
  const copy = COPY[type]
  const headingId = `${type}-heading`
  const textId = `${type}-text`
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)

  const [draft, setDraft] = React.useState(document?.extractedText ?? '')
  const [pasteMode, setPasteMode] = React.useState(false)
  const [importing, setImporting] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [failed, setFailed] = React.useState<FailedUpload | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<{ text: string; saved: boolean } | null>(null)

  // Reset the editor whenever a different saved version arrives (render-time sync, no effect).
  const savedText = document?.extractedText ?? ''
  const [syncedText, setSyncedText] = React.useState(savedText)
  if (savedText !== syncedText) {
    setSyncedText(savedText)
    setDraft(savedText)
  }

  const dirty = draft !== savedText
  const showEditor = document !== null || pasteMode

  const openPaste = () => {
    setPasteMode(true)
    setNotice(null)
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  const upload = async () => {
    setImporting(true)
    setFailed(null)
    setError(null)
    setNotice(null)
    try {
      const res = await call(window.api.documents.importFile(type))
      if (res.status === 'imported') {
        setPasteMode(false)
        onChange(res.document)
        const pages = res.pageCount ? ` from ${res.pageCount} page${res.pageCount === 1 ? '' : 's'}` : ''
        setNotice({
          saved: true,
          text: `Imported and saved ${wordCount(res.document.extractedText).toLocaleString()} words${pages} at ${formatTime(new Date())}. Review the text below and fix anything that came through oddly.`
        })
      }
    } catch (err) {
      if (err instanceof ApiError && err.error.code.startsWith('file_')) {
        setFailed({ message: err.message, filename: err.error.filename ?? null })
      } else {
        setError(errorMessage(err))
      }
    } finally {
      setImporting(false)
    }
  }

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      const doc = await call(
        window.api.documents.saveText({
          type,
          text: draft,
          // A paste after a failed upload keeps the original file's name for reference.
          ...(document ? {} : { originalFilename: failed?.filename ?? null })
        })
      )
      onChange(doc)
      setPasteMode(false)
      setFailed(null)
      setNotice({ saved: true, text: `Saved to this computer at ${formatTime(new Date())}.` })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setError(null)
    try {
      await call(window.api.documents.remove(type))
      onChange(null)
      setPasteMode(false)
      setDraft('')
      setNotice({ saved: false, text: `${copy.title} removed.` })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Card aria-labelledby={headingId} aria-busy={importing}>
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle id={headingId}>{copy.title}</CardTitle>
          <CardDescription>{copy.description}</CardDescription>
        </div>
        {document ? (
          <Badge tone="success">
            <FileText aria-hidden="true" />
            Saved · {document.originalFilename ?? 'Pasted text'} · {formatDate(document.updatedAt)}
          </Badge>
        ) : (
          <Badge>Not added yet</Badge>
        )}
      </CardHeader>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void upload()} disabled={importing || saving}>
          {importing ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Upload aria-hidden="true" />}
          {importing ? 'Reading file…' : document ? 'Replace with a file' : 'Upload .pdf or .docx'}
        </Button>
        {!showEditor && (
          <Button variant="secondary" onClick={openPaste}>
            <ClipboardPaste aria-hidden="true" /> Paste text instead
          </Button>
        )}
        {document && (
          <Button variant="ghost" className="ml-auto text-danger" onClick={() => void remove()}>
            <Trash2 aria-hidden="true" /> Remove
          </Button>
        )}
      </div>

      <div aria-live="polite" className="mt-4 space-y-3 empty:mt-0">
        {failed && (
          <Alert tone="danger">
            <TriangleAlert aria-hidden="true" />
            <div className="space-y-2">
              <p>
                {failed.filename && <strong className="break-all">{failed.filename}: </strong>}
                {failed.message}
              </p>
              {!pasteMode && (
                <Button size="sm" variant="secondary" onClick={openPaste}>
                  <ClipboardPaste aria-hidden="true" /> Paste the text instead
                </Button>
              )}
            </div>
          </Alert>
        )}
        {error && (
          <Alert tone="danger">
            <TriangleAlert aria-hidden="true" />
            <span>{error}</span>
          </Alert>
        )}
        {notice && !failed && !error && (
          <p
            className={
              notice.saved
                ? 'flex items-start gap-2 text-sm font-medium text-success'
                : 'text-sm text-muted-foreground'
            }
          >
            {notice.saved && <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />}
            <span>{notice.text}</span>
          </p>
        )}
      </div>

      {showEditor && (
        <div className="mt-5 space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor={textId} className="text-sm font-medium">
              {document ? 'Extracted text (editable)' : 'Paste text'}
            </label>
            <span className="text-xs text-muted-foreground">{wordCount(draft).toLocaleString()} words</span>
          </div>
          <Textarea
            ref={textareaRef}
            id={textId}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={copy.pasteHint}
            rows={14}
            spellCheck
            className="min-h-64 font-mono text-[0.8125rem]"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => void save()} disabled={!dirty || draft.trim().length === 0 || saving}>
              {saving ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
              {document ? 'Save changes' : 'Save text'}
            </Button>
            {(dirty || (!document && pasteMode)) && (
              <Button
                variant="ghost"
                onClick={() => {
                  setDraft(savedText)
                  if (!document) setPasteMode(false)
                }}
              >
                {document ? 'Discard changes' : 'Cancel'}
              </Button>
            )}
            {dirty && <span className="text-xs font-medium text-warning">Unsaved changes: click {document ? 'Save changes' : 'Save text'} to keep them</span>}
          </div>
        </div>
      )}
    </Card>
  )
}

function formatDate(sqliteUtc: string): string {
  // SQLite CURRENT_TIMESTAMP is UTC without a zone marker.
  const d = new Date(sqliteUtc.includes('T') ? sqliteUtc : sqliteUtc.replace(' ', 'T') + 'Z')
  return Number.isNaN(d.getTime()) ? sqliteUtc : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
