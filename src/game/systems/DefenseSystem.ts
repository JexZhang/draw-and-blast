import { WorldData, BarrierData, SlowFieldData } from '@game/types'
import { getUpgradeLevel } from '@game/systems/GrowthSystem'
import { addShield } from '@game/entities/Core'
import { damageEnemy } from '@game/entities/Enemy'
import {
  CORE_MAX_HP, CORE_MAXHP_PER_LEVEL, CORE_SHIELD_PER_LEVEL,
  CORE_SHIELD_REGEN_PER_SEC, THORNS_DPS_PER_LEVEL, THORNS_RANGE, CORE_RADIUS,
  CORE_X, CORE_Y, SLOW_FIELD_RADIUS, SLOW_FIELD_FACTOR, BARRIER_HP,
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

  /**
   * 波次开始时按防御等级重建护墙/减速场（先清空再填充，幂等）。
   * 注意：护墙每波重置为满耐久——这是刻意的「每波刷新防线」设计，不是 bug。
   */
  populateDefenses(): void {
    this.w.slowFields = this.buildSlowFields()
    this.w.barriers = this.buildBarriers()
  }

  private buildSlowFields(): SlowFieldData[] {
    const lv = getUpgradeLevel(this.w.build, 'SlowField')
    if (lv === 0) return []
    // 单个覆盖核心的减速场，半径随等级略增
    return [{
      id: 'slowfield_core',
      x: CORE_X,
      y: CORE_Y,
      radius: SLOW_FIELD_RADIUS + (lv - 1) * 20,
      slowFactor: SLOW_FIELD_FACTOR,
    }]
  }

  private buildBarriers(): BarrierData[] {
    const lv = getUpgradeLevel(this.w.build, 'WallBarrier')
    const out: BarrierData[] = []
    const ringRadius = CORE_RADIUS + 40
    for (let i = 0; i < lv; i++) {
      const angle = (i / Math.max(1, lv)) * Math.PI * 2 - Math.PI / 2
      out.push({
        id: `barrier_${i}`,
        x: CORE_X + Math.cos(angle) * ringRadius,
        y: CORE_Y + Math.sin(angle) * ringRadius,
        angle,
        hp: BARRIER_HP,
        maxHp: BARRIER_HP,
      })
    }
    return out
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
