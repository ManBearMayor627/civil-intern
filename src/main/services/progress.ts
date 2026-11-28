import { BrowserWindow } from 'electron'
import { IPC } from '@shared/ipc'
import type { DiscoveryProgress } from '@shared/types'

/** Tells every open window which step a running discovery search is on (null = finished). */
export function sendDiscoveryProgress(progress: DiscoveryProgress | null): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(IPC.discoveryProgress, progress)
  }
}
