// The bench has no server: this stands in for the api's two calls the saver uses, with an
// upload that takes a tunable time and can be told to fail one upload (once, so a retry works).
import type { SaveApi } from '../save-mochi.ts'

export interface FakeApiOptions {
  /** How long each upload takes. */
  uploadMs: () => number
  /** Which upload call to fail, counting from 1; 0 for none. Read when the api is made. */
  failUploadNumber: number
  wait: (ms: number) => Promise<void>
  newMomentId: () => string
}

export function createFakeApi(options: FakeApiOptions): SaveApi {
  let uploadCalls = 0
  let failAt = options.failUploadNumber
  return {
    addMoment: async () => ({ moment: { id: options.newMomentId() } }),
    uploadPhoto: async () => {
      uploadCalls += 1
      await options.wait(options.uploadMs())
      if (uploadCalls !== failAt) return
      failAt = 0
      throw new Error('The connection dropped.')
    },
  }
}
