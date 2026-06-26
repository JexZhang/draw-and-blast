import { EnemyData, EnemyType } from '@game/types'
import { ENEMY_STATS, CORE_X, CORE_Y, CANVAS_WIDTH, CANVAS_HEIGHT } from '@game/constants'

let nextId = 1

export function createEnemy(type: EnemyType): EnemyData {
  const stats = ENEMY_STATS[type]
  const { x, y, angle } = randomSpawnPosition()
  return {
    id: `enemy_${nextId++}`,
    type,
    hp: stats.hp,
    maxHp: stats.hp,
    speed: stats.speed,
    x,
    y,
    angle,
    reward: stats.reward,
    slowFactor: 1,
    slowRemainingMs: 0,
  }
}

function randomSpawnPosition(): { x: number; y: number; angle: number } {
  // 从屏幕四边随机选一个边缘点生成
  const side = Math.floor(Math.random() * 4)
  let x: number, y: number
  switch (side) {
    case 0: x = Math.random() * CANVAS_WIDTH; y = -30; break
    case 1: x = CANVAS_WIDTH + 30;            y = Math.random() * CANVAS_HEIGHT; break
    case 2: x = Math.random() * CANVAS_WIDTH; y = CANVAS_HEIGHT + 30; break
    default: x = -30;                          y = Math.random() * CANVAS_HEIGHT; break
  }
  const angle = Math.atan2(CORE_Y - y, CORE_X - x)
  return { x, y, angle }
}

export function applySlow(enemy: EnemyData, factor: number, durationMs: number): void {
  // 取更强的减速（更小的 factor），并刷新/延长时长
  if (enemy.slowRemainingMs <= 0 || factor < enemy.slowFactor) {
    enemy.slowFactor = factor
  }
  enemy.slowRemainingMs = Math.max(enemy.slowRemainingMs, durationMs)
}

export function updateEnemy(
  enemy: EnemyData,
  deltaMs: number,
  timeScale: number,
  fieldSlowFactor = 1,
): void {
  // 计时减速结算
  let timedFactor = 1
  if (enemy.slowRemainingMs > 0) {
    timedFactor = enemy.slowFactor
    enemy.slowRemainingMs -= deltaMs * timeScale
    if (enemy.slowRemainingMs <= 0) {
      enemy.slowRemainingMs = 0
      enemy.slowFactor = 1
    }
  }
  const factor = Math.min(timedFactor, fieldSlowFactor)
  const dt = (deltaMs / 1000) * timeScale * factor
  enemy.x += Math.cos(enemy.angle) * enemy.speed * dt
  enemy.y += Math.sin(enemy.angle) * enemy.speed * dt
  // 重新对准中心（敌人直线冲向核心）
  enemy.angle = Math.atan2(CORE_Y - enemy.y, CORE_X - enemy.x)
}

export function damageEnemy(enemy: EnemyData, amount: number): void {
  enemy.hp = Math.max(0, enemy.hp - amount)
}

export function isEnemyDead(enemy: EnemyData): boolean {
  return enemy.hp <= 0
}

export function distanceToCore(enemy: EnemyData): number {
  const dx = enemy.x - CORE_X
  const dy = enemy.y - CORE_Y
  return Math.sqrt(dx * dx + dy * dy)
}
