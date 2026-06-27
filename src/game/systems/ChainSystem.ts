import { WorldData } from '@game/types'
import { startCooldown } from '@game/entities/Turret'
import { resolveFusion } from '@game/systems/FusionRules'
import { executeFusion } from '@game/systems/SkillSystem'
import { damageMultiplier, cooldownMultiplier, getUpgradeLevel } from '@game/systems/GrowthSystem'
import { addShield } from '@game/entities/Core'
import { TIME_SCALE_NORMAL, TIME_SCALE_BULLET_TIME, TURRET_COOLDOWN_MS, CHAIN_SHIELD_BONUS_PER_LEVEL } from '@game/constants'

export class ChainSystem {
  constructor(private w: WorldData) {}

  beginChain(): void {
    if ((this.w as { gameOver?: boolean }).gameOver) return
    this.w.chain.active = true
    this.w.chain.turretIds = []
    this.w.timeScale = TIME_SCALE_BULLET_TIME
  }

  addToChain(turretId: string): void {
    if (!this.w.chain.active) return
    if (this.w.chain.turretIds.includes(turretId)) return
    const turret = this.w.turrets.find(t => t.id === turretId)
    if (!turret || turret.state !== 'overloaded') return
    this.w.chain.turretIds.push(turretId)
  }

  releaseChain(): void {
    if (!this.w.chain.active) return
    this.w.chain.active = false
    this.w.timeScale = TIME_SCALE_NORMAL

    const participants = this.w.turrets.filter(t =>
      this.w.chain.turretIds.includes(t.id),
    )
    if (participants.length === 0) return

    if (this.w.enemies.length > 0) {
      const fusion = resolveFusion(participants.map(t => t.type))
      const dmgMult = damageMultiplier(this.w.build)
      executeFusion(fusion, participants, this.w.enemies, this.w.bullets, dmgMult)
    }

    const cdMult = cooldownMultiplier(this.w.build)
    for (const t of participants) {
      t.cooldownMs = TURRET_COOLDOWN_MS * cdMult
      startCooldown(t)
    }

    const shieldLv = getUpgradeLevel(this.w.build, 'CoreShield')
    if (shieldLv > 0) addShield(this.w.core, CHAIN_SHIELD_BONUS_PER_LEVEL * shieldLv)

    this.w.chain.turretIds = []
  }
}
