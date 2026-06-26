import { WorldData } from '@game/types'
import { updateEnemy } from '@game/entities/Enemy'

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2)
}

export class MovementSystem {
  constructor(private w: WorldData) {}

  update(deltaMs: number): void {
    for (const enemy of this.w.enemies) {
      const fieldSlow = this.fieldSlowAt(enemy.x, enemy.y)
      updateEnemy(enemy, deltaMs, this.w.timeScale, fieldSlow)
    }
  }

  /** 敌人位于任意减速力场内时，取最强（最小）场强 */
  private fieldSlowAt(x: number, y: number): number {
    let factor = 1
    for (const f of this.w.slowFields) {
      if (dist(x, y, f.x, f.y) <= f.radius) {
        factor = Math.min(factor, f.slowFactor)
      }
    }
    return factor
  }
}
