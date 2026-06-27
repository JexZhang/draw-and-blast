import { describe, it, expect } from 'vitest'
import { World } from '@game/World'

describe('World victory', () => {
  it('starts not victorious, in campaign mode', () => {
    const w = new World()
    expect(w.isVictory()).toBe(false)
    expect(w.snapshot().mode).toBe('campaign')
    expect(w.snapshot().campaignLength).toBeGreaterThan(0)
  })

  it('snapshot exposes victory flag', () => {
    const w = new World()
    expect(w.snapshot().victory).toBe(false)
  })
})
