import { describe, expect, it } from 'vitest'
import { mergeRemoteWithLocal } from '../utils/cloud-sync'

describe('cloud snapshot merge', () => {
  it('keeps remote values for matching ids and preserves local-only records', () => {
    const records = mergeRemoteWithLocal(
      [{ id: 'shared', value: 'remote' }, { id: 'remote-only', value: 'kept' }],
      [{ id: 'shared', value: 'stale local' }, { id: 'local-only', value: 'uploaded' }],
    )

    expect(records).toEqual([
      { id: 'shared', value: 'remote' },
      { id: 'remote-only', value: 'kept' },
      { id: 'local-only', value: 'uploaded' },
    ])
  })
})
