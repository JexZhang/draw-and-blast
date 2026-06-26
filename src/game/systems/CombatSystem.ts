import { WorldData } from '@game/types'
import { createBullet, updateBullet, isBulletExpired } from '@game/entities/Bullet'
import { updateTurret } from '@game/entities/Turret'
import { damageEnemy, isEnemyDead, distanceToCore, applySlow } from '@game/entities/Enemy'
import { damageCore } from '@game/entities/Core'
import { addCoins, damageMultiplier } from '@game/systems/GrowthSystem'
import {
  TURRET_ATTACK_INTERVAL_MS, TURRET_ATTACK_RANGE,
  CORE_RADIUS, FROST_SLOW_FACTOR, FROST_SLOW_DURATION_MS,
} from '@game/constants'

const ENEMY_CORE_DAMAGE = 10

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2)
}

export class CombatSystem {
  private attackTimers = new Map<string, number>()

  constructor(private w: WorldData) {}

  update(deltaMs: number): void {
    this.updateTurretAttacks(deltaMs)
    this.updateBulletPositions(deltaMs)
    this.checkBulletEnemyCollisions()
    this.checkEnemyCoreCollisions()
    this.checkEnemyBarrierCollisions()
    this.cleanup()
  }

  private updateTurretAttacks(deltaMs: number): void {
    for (const turret of this.w.turrets) {
      updateTurret(turret, deltaMs)

      const elapsed = (this.attackTimers.get(turret.id) ?? 0) + deltaMs
      if (elapsed < TURRET_ATTACK_INTERVAL_MS) {
        this.attackTimers.set(turret.id, elapsed)
        continue
      }
      this.attackTimers.set(turret.id, elapsed - TURRET_ATTACK_INTERVAL_MS)

      const target = this.w.enemies
        .filter(e => dist(e.x, e.y, turret.x, turret.y) <= TURRET_ATTACK_RANGE)
        .sort((a, b) =>
          dist(a.x, a.y, turret.x, turret.y) - dist(b.x, b.y, turret.x, turret.y),
        )[0]

      if (!target) continue

      const skillType =
        turret.type === 'FireRabbit' ? 'FireBall' :
        turret.type === 'FrostPenguin' ? 'Frost' : 'Lightning'
      const dmgMult = damageMultiplier(this.w.build)
      this.w.bullets.push(
        createBullet(skillType, turret.x, turret.y, target.x, target.y, dmgMult),
      )
    }
  }

  private updateBulletPositions(deltaMs: number): void {
    for (const b of this.w.bullets) {
      updateBullet(b, deltaMs, this.w.timeScale)
    }
  }

  private checkBulletEnemyCollisions(): void {
    for (const bullet of this.w.bullets) {
      for (const enemy of this.w.enemies) {
        if (bullet.hitTargets.has(enemy.id)) continue
        if (dist(bullet.x, bullet.y, enemy.x, enemy.y) <= 18) {
          damageEnemy(enemy, bullet.damage)
          if (bullet.skillType === 'Frost') {
            applySlow(enemy, FROST_SLOW_FACTOR, FROST_SLOW_DURATION_MS)
          }
          bullet.hitTargets.add(enemy.id)
          if (!bullet.piercing) {
            bullet.lifeMs = 0
            break
          }
        }
      }
    }
  }

  private checkEnemyCoreCollisions(): void {
    for (const enemy of this.w.enemies) {
      if (isEnemyDead(enemy)) continue
      if (distanceToCore(enemy) <= CORE_RADIUS + 12) {
        damageCore(this.w.core, ENEMY_CORE_DAMAGE)
        enemy.hp = 0
      }
    }
  }

  private checkEnemyBarrierCollisions(): void {
    for (const enemy of this.w.enemies) {
      if (isEnemyDead(enemy)) continue
      for (const barrier of this.w.barriers) {
        if (dist(enemy.x, enemy.y, barrier.x, barrier.y) <= 20) {
          enemy.hp = 0
          barrier.hp -= 20
        }
      }
    }
  }

  private cleanup(): void {
    const dead = this.w.enemies.filter(isEnemyDead)
    for (const e of dead) addCoins(this.w.build, e.reward)
    this.w.enemies = this.w.enemies.filter(e => !isEnemyDead(e))
    this.w.bullets = this.w.bullets.filter(b => !isBulletExpired(b))
    this.w.barriers = this.w.barriers.filter(b => b.hp > 0)
  }
}
