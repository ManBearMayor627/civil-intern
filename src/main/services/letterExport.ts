/**
 * Business-letter export (REQ-CL-07): .docx via the `docx` package, .pdf via Chromium's
 * printToPDF in a hidden, script-disabled window. Main process only.
 */
import { BrowserWindow } from 'electron'
import { AlignmentType, Document, Packer, Paragraph, TextRun } from 'docx'

export interface LetterParts {
  senderName: string
  senderLines: string[]
  date: string
  recipientLines: string[]
  /** Letter body as written in the editor (salutation through sign-off). */
  body: string
}

/** Paragraphs separated by blank lines; single newlines inside a paragraph are kept as line breaks. */
function paragraphs(body: string): string[][] {
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.split('\n').map((l) => l.trimEnd()))
    .filter((lines) => lines.some((l) => l.trim()))
}

export async function buildDocx(parts: LetterParts): Promise<Buffer> {
  const block = (lines: string[], opts: { bold?: boolean; size?: number; after?: number } = {}) =>
    new Paragraph({
      spacing: { after: opts.after ?? 240, line: 276 },
      alignment: AlignmentType.LEFT,
      children: lines.map(
        (text, i) => new TextRun({ text, bold: opts.bold, size: opts.size, break: i > 0 ? 1 : undefined })
      )
    })

  const children: Paragraph[] = []
  if (parts.senderName) children.push(block([parts.senderName], { bold: true, size: 28, after: 40 }))
  if (parts.senderLines.length) children.push(block(parts.senderLines, { after: 360 }))
  children.push(block([parts.date]))
  if (parts.recipientLines.length) children.push(block(parts.recipientLines))
  for (const p of paragraphs(parts.body)) children.push(block(p))

  const doc = new Document({
    creator: parts.senderName || 'CivilIntern',
    title: 'Cover Letter',
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    sections: [
      {
        properties: { page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
        children
      }
    ]
  })
  return Packer.toBuffer(doc)
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const lines = (ls: string[]) => ls.map(escapeHtml).join('<br>')

export function letterHtml(parts: LetterParts): string {
  const body = paragraphs(parts.body)
    .map((p) => `<p>${lines(p)}</p>`)
    .join('\n')
  return `<!doctype html><html><head><meta charset="utf-8"><title>Cover Letter</title><style>
body { font-family: Calibri, Carlito, "Segoe UI", Arial, sans-serif; font-size: 11pt; line-height: 1.35; color: #000; margin: 0; }
p { margin: 0 0 12pt; }
.name { font-size: 14pt; font-weight: 700; margin-bottom: 2pt; }
.sender { margin-bottom: 18pt; }
</style></head><body>
${parts.senderName ? `<p class="name">${escapeHtml(parts.senderName)}</p>` : ''}
${parts.senderLines.length ? `<p class="sender">${lines(parts.senderLines)}</p>` : ''}
<p>${escapeHtml(parts.date)}</p>
${parts.recipientLines.length ? `<p>${lines(parts.recipientLines)}</p>` : ''}
${body}
</body></html>`
}

export async function buildPdf(parts: LetterParts): Promise<Buffer> {
  const win = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false }
  })
  try {
    await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(letterHtml(parts))}`)
    return await win.webContents.printToPDF({
      pageSize: 'Letter',
      printBackground: false,
      margins: { top: 1, bottom: 1, left: 1, right: 1 }
    })
  } finally {
    win.destroy()
  }
}
