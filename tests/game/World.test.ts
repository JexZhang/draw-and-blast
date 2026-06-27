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

  it('stops advancing once victory is declared', () => {
    const w = new World()
    const waveBefore = w.snapshot().wave
    w.waveManager.onCampaignClear?.() // 模拟战役通关 → 置 victory
    expect(w.isVictory()).toBe(true)
    w.update(10_000)
    expect(w.snapshot().wave).toBe(waveBefore) // 不再推进波次
  })
})
