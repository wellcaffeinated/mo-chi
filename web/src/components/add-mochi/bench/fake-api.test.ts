import { expect, it } from 'vitest'
import { createFakeApi } from './fake-api.ts'

const photo = { blob: new Blob(['x']), filename: 'a.jpg' }

it('fails the chosen upload once, then lets a retry through', async () => {
  const waits: number[] = []
  const api = createFakeApi({
    uploadMs: () => 40,
    failUploadNumber: 2,
    wait: async (ms) => {
      waits.push(ms)
    },
    newMomentId: () => 'm1',
  })
  await api.uploadPhoto('m1', photo)
  await expect(api.uploadPhoto('m1', photo)).rejects.toThrow('The connection dropped.')
  await api.uploadPhoto('m1', photo)
  expect(waits).toEqual([40, 40, 40])
})

it('never fails when told 0', async () => {
  const api = createFakeApi({
    uploadMs: () => 0,
    failUploadNumber: 0,
    wait: async () => {},
    newMomentId: () => 'm1',
  })
  await api.uploadPhoto('m1', photo)
  await api.uploadPhoto('m1', photo)
})
