/**
 * Plain-text extraction for uploaded .pdf / .docx files (REQ-PROF-01/02). Main process only.
 * Every failure is mapped to a DocumentErrorCode with a human-readable message so the
 * renderer can offer the plain-text paste fallback.
 */
import { readFile, stat } from 'node:fs/promises'
import { extname } from 'node:path'
import type { DocumentErrorCode } from '@shared/types'
import { MAX_DOCUMENT_CHARS } from '@shared/schemas'

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024
/** Below this many letters/digits we treat the file as having no extractable text (e.g. a scan). */
const MIN_MEANINGFUL_CHARS = 40

export class DocumentParseError extends Error {
  constructor(
    public readonly code: DocumentErrorCode,
    message: string
  ) {
    super(message)
  }
}

export interface ParsedDocument {
  text: string
  pageCount: number | null
}

export async function parseDocumentFile(filePath: string): Promise<ParsedDocument> {
  const ext = extname(filePath).toLowerCase()
  if (ext !== '.pdf' && ext !== '.docx') {
    throw new DocumentParseError('file_unsupported', 'Only .pdf and .docx files are supported.')
  }

  let size: number
  try {
    size = (await stat(filePath)).size
  } catch {
    throw new DocumentParseError('file_unreadable', 'CivilIntern couldn’t open that file. It may have been moved or deleted.')
  }
  if (size === 0) throw new DocumentParseError('file_corrupted', 'That file is empty.')
  if (size > MAX_UPLOAD_BYTES) {
    throw new DocumentParseError('file_too_large', 'That file is larger than 15 MB. Try exporting a smaller copy.')
  }

  const data = await readFile(filePath)
  const parsed = ext === '.pdf' ? await parsePdf(data) : await parseDocx(data)
  const text = normalizeText(parsed.text)

  if (countMeaningfulChars(text) < MIN_MEANINGFUL_CHARS) {
    throw new DocumentParseError(
      'file_no_text',
      ext === '.pdf'
        ? 'No readable text was found in this PDF. It may be a scanned image.'
        : 'No readable text was found in this document.'
    )
  }
  if (text.length > MAX_DOCUMENT_CHARS) {
    throw new DocumentParseError('file_too_large', 'That document has more text than CivilIntern can store. Is it the right file?')
  }
  return { text, pageCount: parsed.pageCount }
}

// --- PDF ---------------------------------------------------------------------------

async function parsePdf(data: Buffer): Promise<ParsedDocument> {
  if (!data.subarray(0, 1024).toString('latin1').includes('%PDF-')) {
    throw new DocumentParseError('file_corrupted', 'This file isn’t a valid PDF. It may be damaged or have the wrong extension.')
  }
  // unpdf is ESM-only; a dynamic import keeps it loadable from the CommonJS main bundle.
  const { extractText, getDocumentProxy } = await import('unpdf')
  try {
    const pdf = await getDocumentProxy(new Uint8Array(data))
    try {
      const { totalPages, text } = await extractText(pdf, { mergePages: false })
      return { text: text.join('\n\n'), pageCount: totalPages }
    } finally {
      void pdf.loadingTask.destroy()
    }
  } catch (err) {
    if (err instanceof DocumentParseError) throw err
    const name = err instanceof Error ? err.name : ''
    if (name === 'PasswordException') {
      throw new DocumentParseError('file_encrypted', 'This PDF is password-protected. Remove the password, or paste the text instead.')
    }
    throw new DocumentParseError('file_corrupted', 'This PDF couldn’t be read. It may be damaged.')
  }
}

// --- DOCX --------------------------------------------------------------------------

const ZIP_SIGNATURE = Buffer.from([0x50, 0x4b, 0x03, 0x04])
/** OLE compound file: used by legacy .doc and by password-protected (encrypted) .docx. */
const OLE_SIGNATURE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])

async function parseDocx(data: Buffer): Promise<ParsedDocument> {
  if (data.subarray(0, 8).equals(OLE_SIGNATURE)) {
    throw new DocumentParseError(
      'file_encrypted',
      'This Word file is password-protected or saved in the old .doc format. Remove the password or re-save it as .docx, or paste the text instead.'
    )
  }
  if (!data.subarray(0, 4).equals(ZIP_SIGNATURE)) {
    throw new DocumentParseError('file_corrupted', 'This file isn’t a valid .docx document. It may be damaged or have the wrong extension.')
  }
  const mammoth = await import('mammoth')
  try {
    const result = await mammoth.extractRawText({ buffer: data })
    return { text: result.value, pageCount: null }
  } catch {
    throw new DocumentParseError('file_corrupted', 'This Word document couldn’t be read. It may be damaged.')
  }
}

// --- Helpers -----------------------------------------------------------------------

export function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    // Strip control characters that PDF/Word extraction sometimes leaves behind.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, '').replace(/[ \t]{2,}/g, ' '))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function countMeaningfulChars(text: string): number {
  return (text.match(/[\p{L}\p{N}]/gu) ?? []).length
}
