import { BrowserWindow } from 'electron'
import { IPC } from '@shared/ipc'
import type { DiscoveryProgress } from '@shared/types'

let current: DiscoveryProgress | null = null

/** Tells every open window which step a running discovery search is on (null = finished). */
export function sendDiscoveryProgress(progress: DiscoveryProgress | null): void {
  current = progress
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(IPC.discoveryProgress, progress)
  }
}

/** The running search's current step, for a window that loads (or reloads) mid-search. */
export function getDiscoveryProgress(): DiscoveryProgress | null {
  return current
}
