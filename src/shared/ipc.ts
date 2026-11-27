/** IPC channel names. One place so main and preload can never drift. */
export const IPC = {
  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  aiGetConfig: 'ai:getConfig',
  aiTestConnection: 'ai:testConnection',
  aiSaveProvider: 'ai:saveProvider',
  aiRemoveKey: 'ai:removeKey',
  aiSetActiveProvider: 'ai:setActiveProvider',
  profileGet: 'profile:get',
  profileUpdate: 'profile:update',
  documentsList: 'documents:list',
  documentsImport: 'documents:import',
  documentsSaveText: 'documents:saveText',
  documentsRemove: 'documents:remove',
  linksOpenExternal: 'links:openExternal',
  appInfo: 'app:info'
} as const
