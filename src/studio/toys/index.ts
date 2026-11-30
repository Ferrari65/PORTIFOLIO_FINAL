/** Os cenários 3D das seções. */
import type { Model } from './kit'
import { road } from './road'

export const models = { road } satisfies Record<string, () => Model>

export type ModelId = keyof typeof models
