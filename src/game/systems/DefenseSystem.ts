import { WorldData } from '@game/types'
import { getUpgradeLevel } from '@game/systems/GrowthSystem'
import { addShield } from '@game/entities/Core'
import { damageEnemy } from '@game/entities/Enemy'
import {
  CORE_MAX_HP, CORE_MAXHP_PER_LEVEL, CORE_SHIELD_PER_LEVEL,
  CORE_SHIELD_REGEN_PER_SEC, THORNS_DPS_PER_LEVEL, THORNS_RANGE, CORE_RADIUS,
} from '@game/constants'

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2)
}

export class DefenseSystem {
  constructor(private w: WorldData) {}

  /** 按防御等级同步核心最大血/护盾上限（购买后 & 波次开始时调用） */
  syncCore(): void {
    const maxHpLv = getUpgradeLevel(this.w.build, 'CoreMaxHp')
    const shieldLv = getUpgradeLevel(this.w.build, 'CoreShield')
    const newMax = CORE_MAX_HP + maxHpLv * CORE_MAXHP_PER_LEVEL
    const delta = newMax - this.w.core.maxHp
    this.w.core.maxHp = newMax
    if (delta > 0) this.w.core.hp += delta // 提升上限时补等量当前血
    this.w.core.shieldMax = shieldLv * CORE_SHIELD_PER_LEVEL
    if (this.w.core.shield > this.w.core.shieldMax) this.w.core.shield = this.w.core.shieldMax
  }

  update(deltaMs: number): void {
    const dt = (deltaMs / 1000) * this.w.timeScale
    this.regenShield(dt)
    this.applyThorns(dt)
  }

  private regenShield(dt: number): void {
    if (this.w.core.shieldMax <= 0) return
    addShield(this.w.core, CORE_SHIELD_REGEN_PER_SEC * dt)
  }

  private applyThorns(dt: number): void {
    const lv = getUpgradeLevel(this.w.build, 'Thorns')
    if (lv === 0) return
    const range = CORE_RADIUS + THORNS_RANGE
    const dmg = THORNS_DPS_PER_LEVEL * lv * dt
    for (const e of this.w.enemies) {
      if (dist(e.x, e.y, this.w.core.x, this.w.core.y) <= range) {
        damageEnemy(e, dmg)
      }
    }
  }
}
