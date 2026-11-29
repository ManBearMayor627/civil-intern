/**
 * A deterministic backstop for REQ-CL-04 / REQ-CLG-14. The prompts already forbid invented
 * credentials; this catches the common ones anyway. The rules live in @shared/letterQuality so
 * the Workshop's live quality checks use exactly the same list.
 */
export { unsupportedTerms } from '@shared/letterQuality'
