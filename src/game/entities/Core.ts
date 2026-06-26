import { CoreData } from '@game/types'
import { CORE_X, CORE_Y, CORE_RADIUS, CORE_MAX_HP } from '@game/constants'

export function createCore(): CoreData {
  return {
    hp: CORE_MAX_HP,
    maxHp: CORE_MAX_HP,
    x: CORE_X,
    y: CORE_Y,
    radius: CORE_RADIUS,
    shield: 0,
    shieldMax: 0,
  }
}

export function damageCore(core: CoreData, amount: number): void {
  core.hp = Math.max(0, core.hp - amount)
}

export function healCore(core: CoreData, amount: number): void {
  core.hp = Math.min(core.maxHp, core.hp + amount)
}

export function isCoreAlive(core: CoreData): boolean {
  return core.hp > 0
}
