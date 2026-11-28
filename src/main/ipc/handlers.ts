import { basename } from 'node:path'
import { app, BrowserWindow, clipboard, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import { IPC } from '@shared/ipc'
import type { AppError, Result } from '@shared/types'
import {
  appSettingsPatchSchema,
  discoveryInputSchema,
  exportFormatSchema,
  saveLetterSchema,
  bannedPhrasesSchema,
  discoveryKeySchema,
  discoveryRunIdSchema,
  documentTypeSchema,
  externalUrlSchema,
  manualImportSchema,
  opportunityIdSchema,
  opportunityPatchSchema,
  improveResumeSchema,
  resumeItemStatusSchema,
  providerIdSchema,
  providerInputSchema,
  saveDocumentTextSchema,
  taskModelsPatchSchema,
  userProfilePatchSchema
} from '@shared/schemas'
import type { DocumentType, ImportDocumentResult } from '@shared/types'
import { DocumentParseError, parseDocumentFile } from '../services/documentParser'
import * as profile from '../services/profileService'
import * as ai from '../services/aiService'
import { getDiscoveryProgress } from '../services/progress'
import { AppFailure } from '../services/errors'
import * as opportunities from '../services/opportunityService'
import * as research from '../services/researchService'
import * as letters from '../services/coverLetterService'
import * as resumeTools from '../services/resumeService'
import { EncryptionUnavailableError } from '../services/keyStore'
import { getSettings, updateSettings } from '../services/settingsService'
import { openExternalSafely } from '../services/linkService'
import { getDbPath } from '../db/database'

type Handler = (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown

/** Rejects IPC from anything other than our own renderer (dev server or packaged file). */
function isTrustedSender(event: IpcMainInvokeEvent): boolean {
  const url = event.senderFrame?.url ?? ''
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl && url.startsWith(devUrl)) return true
  return url.startsWith('file://')
}

function handle(channel: string, fn: Handler): void {
  ipcMain.handle(channel, async (event, ...args): Promise<Result<unknown>> => {
    if (!isTrustedSender(event)) {
      return { ok: false, error: { code: 'internal', message: 'Request rejected.' } }
    }
    try {
      return { ok: true, data: await fn(event, ...args) }
    } catch (err) {
      return { ok: false, error: toAppError(err, channel) }
    }
  })
}

function toAppError(err: unknown, channel: string): AppError {
  if (err instanceof z.ZodError) {
    return { code: 'validation', message: err.issues[0]?.message ?? 'Invalid input.' }
  }
  if (err instanceof ai.AIServiceError) return err.toAppError()
  if (err instanceof AppFailure) return err.toAppError()
  if (err instanceof DocumentImportError) {
    return { code: err.cause.code, message: err.cause.message, filename: err.filename }
  }
  if (err instanceof EncryptionUnavailableError) {
    return { code: 'encryption_unavailable', message: err.message }
  }
  // Log the channel and error type only — never payloads, which may contain keys or resumes.
  console.error(`[ipc] ${channel} failed:`, err instanceof Error ? err.name : typeof err)
  return { code: 'internal', message: 'Something went wrong. Please try again.' }
}

export function registerIpcHandlers(): void {
  handle(IPC.settingsGet, () => getSettings())
  handle(IPC.settingsUpdate, (_e, patch) => updateSettings(appSettingsPatchSchema.parse(patch)))

  handle(IPC.aiGetConfig, () => ai.getConfigSnapshot())
  handle(IPC.aiTestConnection, (_e, input) => ai.testConnection(providerInputSchema.parse(input)))
  handle(IPC.aiSaveProvider, (_e, input) => ai.saveProvider(providerInputSchema.parse(input)))
  handle(IPC.aiRemoveKey, (_e, provider) => ai.removeKey(providerIdSchema.parse(provider)))
  handle(IPC.aiSetActiveProvider, (_e, provider) => ai.switchActiveProvider(providerIdSchema.parse(provider)))
  handle(IPC.aiSetTaskModels, (_e, provider, overrides) =>
    ai.setTaskModels(providerIdSchema.parse(provider), taskModelsPatchSchema.parse(overrides))
  )
  handle(IPC.aiTestTaskModels, (_e, provider) => ai.testTaskModels(providerIdSchema.parse(provider)))

  handle(IPC.profileGet, () => profile.getProfile())
  handle(IPC.profileUpdate, (_e, patch) => profile.updateProfile(userProfilePatchSchema.parse(patch)))

  handle(IPC.documentsList, () => profile.listDocuments())
  handle(IPC.documentsImport, (e, type) => importDocument(e, documentTypeSchema.parse(type)))
  handle(IPC.documentsSaveText, (_e, input) => {
    const v = saveDocumentTextSchema.parse(input)
    return profile.upsertDocument(v.type, v.text.trim(), v.originalFilename)
  })
  handle(IPC.documentsRemove, (_e, type) => {
    profile.removeDocument(documentTypeSchema.parse(type))
    return null
  })

  handle(IPC.discoveryRun, (_e, input) => research.runDiscovery(discoveryInputSchema.parse(input)))
  handle(IPC.discoveryGetLast, () => opportunities.getLastDiscovery())
  handle(IPC.discoveryHistory, () => opportunities.getDiscoveryHistory())
  handle(IPC.discoveryGetProgress, () => getDiscoveryProgress())
  handle(IPC.discoveryRemoveRun, (_e, id) => opportunities.removeDiscoveryRun(discoveryRunIdSchema.parse(id)))
  handle(IPC.discoverySave, (_e, key) => research.saveDiscovered(discoveryKeySchema.parse(key)))

  handle(IPC.opportunitiesList, () => opportunities.listOpportunities())
  handle(IPC.opportunitiesGet, (_e, id) => opportunities.getOpportunity(opportunityIdSchema.parse(id)))
  handle(IPC.opportunitiesCreateManual, (_e, input) => research.createManual(manualImportSchema.parse(input)))
  handle(IPC.opportunitiesRemove, (_e, id) => {
    opportunities.removeOpportunity(opportunityIdSchema.parse(id))
    return null
  })
  handle(IPC.opportunitiesGenerateDossier, (_e, id) => research.generateDossier(opportunityIdSchema.parse(id)))
  handle(IPC.opportunitiesRunFitCheck, (_e, id) => research.runFitCheck(opportunityIdSchema.parse(id)))
  handle(IPC.opportunitiesTailoringTips, (_e, id) => resumeTools.tailoringTips(opportunityIdSchema.parse(id)))
  handle(IPC.resumeGetPlans, () => resumeTools.getPlans())
  handle(IPC.resumeImprove, (_e, input) => resumeTools.improveResume(improveResumeSchema.parse(input)))
  handle(IPC.resumeSetItemStatus, (_e, target, itemId, status) =>
    resumeTools.setItemStatus(z.string().min(1).max(80).parse(target), z.string().min(1).max(64).parse(itemId), resumeItemStatusSchema.parse(status))
  )
  handle(IPC.opportunitiesFindRequirements, (_e, id) => research.findRequirements(opportunityIdSchema.parse(id)))
  handle(IPC.opportunitiesCheckLink, (_e, id) => research.recheckLink(opportunityIdSchema.parse(id)))
  handle(IPC.opportunitiesUpdate, (_e, id, patch) =>
    opportunities.updateOpportunity(opportunityIdSchema.parse(id), opportunityPatchSchema.parse(patch))
  )

  handle(IPC.coverLettersList, () => letters.listLetters())
  handle(IPC.lettersGetBanned, () => letters.getBannedPhrases())
  handle(IPC.lettersSaveBanned, (_e, list) => letters.saveBannedPhrases(bannedPhrasesSchema.nullable().parse(list)))
  handle(IPC.coverLettersGet, (_e, id) => letters.getLetter(opportunityIdSchema.parse(id)))
  handle(IPC.coverLettersSave, (_e, input) => letters.saveLetter(saveLetterSchema.parse(input)))
  handle(IPC.coverLettersGenerateDraft, (_e, id) => letters.generateDraft(opportunityIdSchema.parse(id)))
  handle(IPC.coverLettersReview, (_e, id) => letters.reviewLetter(opportunityIdSchema.parse(id)))
  handle(IPC.coverLettersRescore, (_e, id) => letters.rescoreLetter(opportunityIdSchema.parse(id)))
  handle(IPC.coverLettersExport, (e, id, format) =>
    letters.exportLetter(
      opportunityIdSchema.parse(id),
      exportFormatSchema.parse(format),
      BrowserWindow.fromWebContents(e.sender)
    )
  )

  handle(IPC.linksOpenExternal, (_e, url) => openExternalSafely(externalUrlSchema.parse(url)))
  handle(IPC.clipboardWriteText, (_e, text) => {
    clipboard.writeText(z.string().max(100_000).parse(text))
    return null
  })

  handle(IPC.appInfo, () => ({ version: app.getVersion(), dbPath: getDbPath(), platform: process.platform }))
}

class DocumentImportError extends Error {
  constructor(
    public override readonly cause: DocumentParseError,
    public readonly filename: string
  ) {
    super(cause.message)
  }
}

/** REQ-PROF-01/02: pick a file in Main, extract its text, and store it. */
async function importDocument(event: IpcMainInvokeEvent, type: DocumentType): Promise<ImportDocumentResult> {
  const win = BrowserWindow.fromWebContents(event.sender)
  const options: Electron.OpenDialogOptions = {
    title: type === 'master_resume' ? 'Choose your Master Resume' : 'Choose your Base Cover Letter',
    properties: ['openFile'],
    filters: [{ name: 'Resume or letter (PDF, Word)', extensions: ['pdf', 'docx'] }]
  }
  const picked = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
  const filePath = picked.filePaths[0]
  if (picked.canceled || !filePath) return { status: 'canceled' }

  try {
    const parsed = await parseDocumentFile(filePath)
    const document = profile.upsertDocument(type, parsed.text, basename(filePath))
    return { status: 'imported', document, pageCount: parsed.pageCount }
  } catch (err) {
    if (err instanceof DocumentParseError) throw new DocumentImportError(err, basename(filePath))
    throw err
  }
}
