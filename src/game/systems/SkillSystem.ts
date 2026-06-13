import { EnemyData, BulletData, TurretData, FusionResult } from '@game/types'
import { createBullet } from '@game/entities/Bullet'
import { damageEnemy } from '@game/entities/Enemy'
import { CORE_X, CORE_Y } from '@game/constants'

/** 执行融合结果：向最近敌人发射子弹并处理 AOE / 链式效果 */
export function executeFusion(
  fusion: FusionResult,
  originTurrets: TurretData[],
  enemies: EnemyData[],
  bullets: BulletData[],
  damageMultiplier: number,
): void {
  if (enemies.length === 0) return

  const originX = centroidX(originTurrets)
  const originY = centroidY(originTurrets)

  // 取最近目标
  const target = nearestEnemy(enemies, originX, originY)
  if (!target) return

  const bullet = createBullet(
    fusion.skillType,
    originX,
    originY,
    target.x,
    target.y,
    fusion.damage / 40 * damageMultiplier, // 归一化为倍率
  )
  bullet.damage = fusion.damage * damageMultiplier

  // AOE 即时伤害（爆炸类直接算，不等子弹飞到）
  if (fusion.aoeRadius > 0) {
    applyAoe(enemies, originX, originY, fusion.aoeRadius, fusion.damage * damageMultiplier)
  }

  // 链式跳跃伤害
  if (fusion.chainCount > 0) {
    applyChain(enemies, target, fusion.chainCount, fusion.damage * damageMultiplier * 0.6)
  }

  bullets.push(bullet)
}

function applyAoe(
  enemies: EnemyData[],
  cx: number,
  cy: number,
  radius: number,
  damage: number,
): void {
  for (const e of enemies) {
    const dx = e.x - cx
    const dy = e.y - cy
    if (Math.sqrt(dx * dx + dy * dy) <= radius) {
      damageEnemy(e, damage)
    }
  }
}

function applyChain(
  enemies: EnemyData[],
  start: EnemyData,
  maxJumps: number,
  damage: number,
): void {
  const hit = new Set<string>([start.id])
  let current = start
  for (let i = 0; i < maxJumps; i++) {
    const next = nearestEnemyExcluding(enemies, current.x, current.y, hit)
    if (!next) break
    damageEnemy(next, damage * (0.8 ** i))
    hit.add(next.id)
    current = next
  }
}

function nearestEnemy(
  enemies: EnemyData[],
  x: number,
  y: number,
): EnemyData | null {
  let best: EnemyData | null = null
  let bestDist = Infinity
  for (const e of enemies) {
    const d = dist2(e.x, e.y, x, y)
    if (d < bestDist) { bestDist = d; best = e }
  }
  return best
}

function nearestEnemyExcluding(
  enemies: EnemyData[],
  x: number,
  y: number,
  exclude: Set<string>,
): EnemyData | null {
  let best: EnemyData | null = null
  let bestDist = Infinity
  for (const e of enemies) {
    if (exclude.has(e.id)) continue
    const d = dist2(e.x, e.y, x, y)
    if (d < bestDist) { bestDist = d; best = e }
  }
  return best
}

function centroidX(turrets: TurretData[]): number {
  if (turrets.length === 0) return CORE_X
  return turrets.reduce((s, t) => s + t.x, 0) / turrets.length
}

function centroidY(turrets: TurretData[]): number {
  if (turrets.length === 0) return CORE_Y
  return turrets.reduce((s, t) => s + t.y, 0) / turrets.length
}

function dist2(x1: number, y1: number, x2: number, y2: number): number {
  return (x1 - x2) ** 2 + (y1 - y2) ** 2
}
