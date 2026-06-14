import { WorldData, TurretType, TurretData } from '@game/types'
import { createTurret } from '@game/entities/Turret'
import { CORE_X, CORE_Y, TURRET_DEPLOY_RADIUS } from '@game/constants'

const MAX_TURRETS = 6
const DEFAULT_LAYOUT: TurretType[] = [
  'FireRabbit', 'FireRabbit', 'FireRabbit',
  'LightningDeer', 'LightningDeer', 'LightningDeer',
]

function slotPosition(index: number, total: number): { x: number; y: number } {
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2
  return {
    x: CORE_X + Math.cos(angle) * TURRET_DEPLOY_RADIUS,
    y: CORE_Y + Math.sin(angle) * TURRET_DEPLOY_RADIUS,
  }
}

export class DeploySystem {
  constructor(private w: WorldData) {}

  /** 返回当前未被占用的部署槽位坐标 */
  getValidSlots(): Array<{ x: number; y: number }> {
    const occupied = this.w.turrets.length
    if (occupied >= MAX_TURRETS) return []
    const slots: Array<{ x: number; y: number }> = []
    for (let i = occupied; i < MAX_TURRETS; i++) {
      slots.push(slotPosition(i, MAX_TURRETS))
    }
    return slots
  }

  canDeploy(_type: TurretType, _x: number, _y: number): boolean {
    return this.w.turrets.length < MAX_TURRETS
  }

  deploy(type: TurretType, x: number, y: number): TurretData | null {
    if (!this.canDeploy(type, x, y)) return null
    const index = this.w.turrets.length
    const turret = createTurret(type, index, MAX_TURRETS)
    turret.x = x
    turret.y = y
    this.w.turrets.push(turret)
    return turret
  }

  recallTurret(id: string): void {
    this.w.turrets = this.w.turrets.filter(t => t.id !== id)
  }

  /** 开局默认布置 6 只炮塔（与原 GameState 行为一致） */
  initDefaultTurrets(): void {
    this.w.turrets = []
    for (let i = 0; i < MAX_TURRETS; i++) {
      this.w.turrets.push(createTurret(DEFAULT_LAYOUT[i], i, MAX_TURRETS))
    }
  }

  /** 能量恢复计时（资源模型待成长系统阶段实现） */
  update(_deltaMs: number): void {
    // placeholder：后续实现能量条恢复逻辑
  }
}
