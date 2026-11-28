import { BrowserWindow } from 'electron'
import { IPC } from '@shared/ipc'
import type { DiscoveryProgress, LetterProgress } from '@shared/types'

let current: DiscoveryProgress | null = null

/** Tells every open window which step a running discovery search is on (null = finished). */
export function sendDiscoveryProgress(progress: DiscoveryProgress | null): void {
  current = progress
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(IPC.discoveryProgress, progress)
  }
}

/** Tells every open window which stage a cover letter's review loop is on (REQ-CLG-19d). */
export function sendLetterProgress(progress: LetterProgress): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(IPC.coverLettersProgress, progress)
  }
}

/** The running search's current step, for a window that loads (or reloads) mid-search. */
export function getDiscoveryProgress(): DiscoveryProgress | null {
  return current
}
