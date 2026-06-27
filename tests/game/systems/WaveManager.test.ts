import { describe, it, expect } from 'vitest'
import { WaveManager } from '@game/systems/WaveManager'
import { CAMPAIGN_LENGTH, WAVE_BETWEEN_INTERVAL_MS } from '@game/constants'

// 推进一整波：先跨过波间间隔（若处于波间则开启下一波），再耗尽该波 spawn 队列，最后通知全灭。
// 两次 update 是必要的——update 在「波间→开新波」的那一拍会立即 return，不在同一拍 spawn。
function clearOneWave(wm: WaveManager) {
  wm.update(WAVE_BETWEEN_INTERVAL_MS + 1)
  wm.update(60_000)
  wm.notifyAllEnemiesDead()
}

describe('WaveManager campaign/endless', () => {
  it('campaign mode fires onCampaignClear exactly when the last wave is cleared', () => {
    const wm = new WaveManager()
    let cleared = false
    let clearedAtWave = 0
    wm.onCampaignClear = () => { cleared = true; clearedAtWave = wm.currentWave() }
    wm.forceStartFirst() // wave 1
    let guard = 0
    while (!cleared && guard++ < 100) clearOneWave(wm)
    expect(cleared).toBe(true)
    expect(clearedAtWave).toBe(CAMPAIGN_LENGTH)
  })

  it('endless mode never fires onCampaignClear and keeps advancing past the cap', () => {
    const wm = new WaveManager()
    wm.setMode('endless')
    let cleared = false
    wm.onCampaignClear = () => { cleared = true }
    wm.forceStartFirst()
    for (let i = 0; i < CAMPAIGN_LENGTH + 3; i++) clearOneWave(wm)
    expect(cleared).toBe(false)
    expect(wm.currentWave()).toBeGreaterThan(CAMPAIGN_LENGTH)
  })

  it('wave 1 spawns only a few Normal enemies (gentle opening)', () => {
    const wm = new WaveManager()
    const spawned: string[] = []
    wm.onSpawnEnemy = (type) => spawned.push(type)
    wm.forceStartFirst()
    wm.update(60_000) // 耗尽第 1 波队列
    expect(spawned.length).toBeLessThanOrEqual(4)
    expect(spawned.every(t => t === 'Normal')).toBe(true)
  })
})
