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

describe('World integration smoke test', () => {
  // 端到端跑满整个 update 流水线（生成→移动→战斗→防御→挂机→部署→胜负判定），
  // 捕捉跨系统的调度顺序/集成回归。不断言精确数值，只验证「不崩、能正常推进」。
  it('runs many ticks without throwing and makes progress', () => {
    const w = new World()
    expect(w.snapshot().turrets.length).toBe(2) // 开局随机 2 只
    let spawnedEver = false
    let combatHappenedEver = false
    // 模拟约 60 秒（3600 帧 @ 16ms），足以跨过若干波、产生子弹与击杀
    for (let i = 0; i < 3600 && !w.isGameOver() && !w.isVictory(); i++) {
      w.update(16)
      const snap = w.snapshot()
      if (snap.enemies.length > 0) spawnedEver = true
      if (snap.bullets.length > 0) combatHappenedEver = true
    }
    expect(spawnedEver).toBe(true)       // 敌人确实生成了
    expect(combatHappenedEver).toBe(true) // 炮塔确实开火了（攻击流水线连通）
    const snap = w.snapshot()
    expect(snap.core.hp).toBeLessThanOrEqual(snap.core.maxHp)
    expect(snap.wave).toBeGreaterThanOrEqual(1)
  })
})
