import { WorldData } from '@game/types'
import { ChainSystem } from '@game/systems/ChainSystem'
import { getUpgradeLevel, addCoins } from '@game/systems/GrowthSystem'
import { isAutoSkillReady, resetAutoSkill } from '@game/entities/Turret'
import { createBullet } from '@game/entities/Bullet'
import { IDLE_COIN_PER_SEC, OFFLINE_COIN_CAP_SEC } from '@game/constants'

export class IdleSystem {
  private idleCoinAccum = 0

  constructor(
    private w: WorldData,
    private chainSystem: ChainSystem,
  ) {}

  /** 回归时一次性结算离线收益（封顶 OFFLINE_COIN_CAP_SEC），返回发放金币数 */
  grantOfflineIncome(elapsedSec: number): number {
    if (getUpgradeLevel(this.w.build, 'OfflineIncome') === 0) return 0
    const capped = Math.min(Math.max(0, elapsedSec), OFFLINE_COIN_CAP_SEC)
    const coins = Math.floor(capped * IDLE_COIN_PER_SEC)
    addCoins(this.w.build, coins)
    return coins
  }

  update(deltaMs: number): void {
    this.accumulateIdleCoins(deltaMs)
    this.tryAutoLink()
    this.tryAutoSkills(deltaMs)
  }

  private accumulateIdleCoins(deltaMs: number): void {
    if (getUpgradeLevel(this.w.build, 'OfflineIncome') === 0) return
    this.idleCoinAccum += (deltaMs / 1000) * IDLE_COIN_PER_SEC
    if (this.idleCoinAccum >= 1) {
      const earned = Math.floor(this.idleCoinAccum)
      addCoins(this.w.build, earned)
      this.idleCoinAccum -= earned
    }
  }

  private tryAutoLink(): void {
    if (!this.w.build.autoLinkEnabled) return
    if (this.w.chain.active) return
    const overloaded = this.w.turrets.filter(t => t.state === 'overloaded')
    if (overloaded.length < 2) return
    this.chainSystem.beginChain()
    for (const t of overloaded) this.chainSystem.addToChain(t.id)
    this.chainSystem.releaseChain()
  }

  private tryAutoSkills(deltaMs: number): void {
    if (getUpgradeLevel(this.w.build, 'TurretAutoSkill') === 0) return
    for (const t of this.w.turrets) {
      // Advance autoSkillElapsedMs here; CombatSystem handles cooldownElapsedMs via updateTurret.
      // We do NOT call updateTurret() to avoid double-advancing the timer when both systems run.
      t.autoSkillElapsedMs += deltaMs
      if (isAutoSkillReady(t)) {
        resetAutoSkill(t)
        const target = this.w.enemies[0]
        if (!target) continue
        const skillType =
          t.type === 'FireRabbit' ? 'FireBall' :
          t.type === 'FrostPenguin' ? 'Frost' : 'Lightning'
        this.w.bullets.push(
          createBullet(skillType, t.x, t.y, target.x, target.y, 0.5),
        )
      }
    }
  }
}
