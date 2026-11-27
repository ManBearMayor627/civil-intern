import type { CivilInternApi } from '../shared/types'

declare global {
  interface Window {
    api: CivilInternApi
  }
}

export {}
