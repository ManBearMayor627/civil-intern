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
    setActiveProvider: (provider) => ipcRenderer.invoke(IPC.aiSetActiveProvider, provider)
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
    save: (key) => ipcRenderer.invoke(IPC.discoverySave, key)
  },
  opportunities: {
    list: () => ipcRenderer.invoke(IPC.opportunitiesList),
    get: (id) => ipcRenderer.invoke(IPC.opportunitiesGet, id),
    createManual: (input) => ipcRenderer.invoke(IPC.opportunitiesCreateManual, input),
    remove: (id) => ipcRenderer.invoke(IPC.opportunitiesRemove, id),
    generateDossier: (id) => ipcRenderer.invoke(IPC.opportunitiesGenerateDossier, id),
    runFitCheck: (id) => ipcRenderer.invoke(IPC.opportunitiesRunFitCheck, id)
  },
  links: {
    openExternal: (url) => ipcRenderer.invoke(IPC.linksOpenExternal, url)
  },
  app: {
    info: () => ipcRenderer.invoke(IPC.appInfo)
  }
}

contextBridge.exposeInMainWorld('api', api)
