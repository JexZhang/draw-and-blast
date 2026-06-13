import { BulletData, SkillType } from '@game/types'
import { SKILL_BASE_DAMAGE } from '@game/constants'

let nextId = 1

export function createBullet(
  skillType: SkillType,
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  damageMultiplier = 1,
): BulletData {
  const speed = 420
  const dx = targetX - x
  const dy = targetY - y
  const dist = Math.sqrt(dx * dx + dy * dy) || 1
  const baseDamage = SKILL_BASE_DAMAGE[skillType]
  return {
    id: `bullet_${nextId++}`,
    skillType,
    x,
    y,
    vx: (dx / dist) * speed,
    vy: (dy / dist) * speed,
    damage: baseDamage * damageMultiplier,
    piercing: skillType === 'Lightning' || skillType === 'FusionOverloadBlast',
    hitTargets: new Set(),
    lifeMs: 2500,
  }
}

export function updateBullet(bullet: BulletData, deltaMs: number, timeScale: number): void {
  const dt = (deltaMs / 1000) * timeScale
  bullet.x += bullet.vx * dt
  bullet.y += bullet.vy * dt
  bullet.lifeMs -= deltaMs * timeScale
}

export function isBulletExpired(bullet: BulletData): boolean {
  return bullet.lifeMs <= 0
}
