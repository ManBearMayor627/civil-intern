import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type { CivilInternApi } from '@shared/types'

// A narrow, typed bridge. The renderer never sees ipcRenderer itself.
const api: CivilInternApi = {
  settings: {
    get: () => ipcRenderer.invoke(IPC.settingsGet),
    update: (patch) => ipcRenderer.invoke(IPC.settingsUpdate, patch)
  },
  ai: {
    getConfig: () => ipcRenderer.invoke(IPC.aiGetConfig),
    testConnection: (input) => ipcRenderer.invoke(IPC.aiTestConnection, input),
    saveProvider: (input) => ipcRenderer.invoke(IPC.aiSaveProvider, input),
    removeKey: (provider) => ipcRenderer.invoke(IPC.aiRemoveKey, provider),
    setActiveProvider: (provider) => ipcRenderer.invoke(IPC.aiSetActiveProvider, provider),
    setTaskModels: (provider, overrides) => ipcRenderer.invoke(IPC.aiSetTaskModels, provider, overrides),
    testTaskModels: (provider) => ipcRenderer.invoke(IPC.aiTestTaskModels, provider)
  },
  profile: {
    get: () => ipcRenderer.invoke(IPC.profileGet),
    update: (patch) => ipcRenderer.invoke(IPC.profileUpdate, patch)
  },
  documents: {
    list: () => ipcRenderer.invoke(IPC.documentsList),
    importFile: (type) => ipcRenderer.invoke(IPC.documentsImport, type),
    saveText: (input) => ipcRenderer.invoke(IPC.documentsSaveText, input),
    remove: (type) => ipcRenderer.invoke(IPC.documentsRemove, type)
  },
  discovery: {
    run: (input) => ipcRenderer.invoke(IPC.discoveryRun, input),
    getLast: () => ipcRenderer.invoke(IPC.discoveryGetLast),
    save: (key) => ipcRenderer.invoke(IPC.discoverySave, key),
    history: () => ipcRenderer.invoke(IPC.discoveryHistory),
    removeRun: (id) => ipcRenderer.invoke(IPC.discoveryRemoveRun, id),
    getProgress: () => ipcRenderer.invoke(IPC.discoveryGetProgress),
    onProgress: (listener) => {
      const handler = (_e: Electron.IpcRendererEvent, progress: Parameters<typeof listener>[0]) => listener(progress)
      ipcRenderer.on(IPC.discoveryProgress, handler)
      return () => ipcRenderer.removeListener(IPC.discoveryProgress, handler)
    }
  },
  opportunities: {
    list: () => ipcRenderer.invoke(IPC.opportunitiesList),
    get: (id) => ipcRenderer.invoke(IPC.opportunitiesGet, id),
    createManual: (input) => ipcRenderer.invoke(IPC.opportunitiesCreateManual, input),
    remove: (id) => ipcRenderer.invoke(IPC.opportunitiesRemove, id),
    generateDossier: (id) => ipcRenderer.invoke(IPC.opportunitiesGenerateDossier, id),
    runFitCheck: (id) => ipcRenderer.invoke(IPC.opportunitiesRunFitCheck, id),
    tailoringTips: (id) => ipcRenderer.invoke(IPC.opportunitiesTailoringTips, id),
    findRequirements: (id) => ipcRenderer.invoke(IPC.opportunitiesFindRequirements, id),
    checkLink: (id) => ipcRenderer.invoke(IPC.opportunitiesCheckLink, id),
    update: (id, patch) => ipcRenderer.invoke(IPC.opportunitiesUpdate, id, patch)
  },
  resume: {
    getPlans: () => ipcRenderer.invoke(IPC.resumeGetPlans),
    improve: (input) => ipcRenderer.invoke(IPC.resumeImprove, input),
    setItemStatus: (target, itemId, status) => ipcRenderer.invoke(IPC.resumeSetItemStatus, target, itemId, status)
  },
  coverLetters: {
    list: () => ipcRenderer.invoke(IPC.coverLettersList),
    get: (opportunityId) => ipcRenderer.invoke(IPC.coverLettersGet, opportunityId),
    save: (input) => ipcRenderer.invoke(IPC.coverLettersSave, input),
    generateDraft: (opportunityId) => ipcRenderer.invoke(IPC.coverLettersGenerateDraft, opportunityId),
    review: (opportunityId) => ipcRenderer.invoke(IPC.coverLettersReview, opportunityId),
    rescore: (opportunityId) => ipcRenderer.invoke(IPC.coverLettersRescore, opportunityId),
    onProgress: (listener) => {
      const handler = (_e: Electron.IpcRendererEvent, progress: Parameters<typeof listener>[0]) => listener(progress)
      ipcRenderer.on(IPC.coverLettersProgress, handler)
      return () => ipcRenderer.removeListener(IPC.coverLettersProgress, handler)
    },
    export: (opportunityId, format) => ipcRenderer.invoke(IPC.coverLettersExport, opportunityId, format),
    getBannedPhrases: () => ipcRenderer.invoke(IPC.lettersGetBanned),
    saveBannedPhrases: (list) => ipcRenderer.invoke(IPC.lettersSaveBanned, list)
  },
  links: {
    openExternal: (url) => ipcRenderer.invoke(IPC.linksOpenExternal, url)
  },
  clipboard: {
    writeText: (text) => ipcRenderer.invoke(IPC.clipboardWriteText, text)
  },
  app: {
    info: () => ipcRenderer.invoke(IPC.appInfo)
  }
}

contextBridge.exposeInMainWorld('api', api)
