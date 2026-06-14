import { TurretData, TurretType } from '@game/types'
import {
  TURRET_COOLDOWN_MS,
  TURRET_AUTO_SKILL_INTERVAL_MS,
  CORE_X,
  CORE_Y,
  TURRET_DEPLOY_RADIUS,
} from '@game/constants'

let nextId = 1

export function createTurret(
  type: TurretType,
  slotIndex: number,
  totalSlots: number,
): TurretData {
  const angle = (slotIndex / totalSlots) * Math.PI * 2 - Math.PI / 2
  return {
    id: `turret_${nextId++}`,
    type,
    state: 'overloaded',
    cooldownMs: TURRET_COOLDOWN_MS,
    cooldownElapsedMs: 0,
    x: CORE_X + Math.cos(angle) * TURRET_DEPLOY_RADIUS,
    y: CORE_Y + Math.sin(angle) * TURRET_DEPLOY_RADIUS,
    level: 1,
    autoSkillCooldownMs: TURRET_AUTO_SKILL_INTERVAL_MS,
    autoSkillElapsedMs: 0,
  }
}

export function updateTurret(turret: TurretData, deltaMs: number): void {
  if (turret.state === 'cooling') {
    turret.cooldownElapsedMs += deltaMs
    if (turret.cooldownElapsedMs >= turret.cooldownMs) {
      turret.state = 'overloaded'
      turret.cooldownElapsedMs = 0
    }
  }
  // autoSkillElapsedMs is managed exclusively by IdleSystem to avoid double-update
  // when CombatSystem and IdleSystem both run in the same World.update() tick.
}

export function startCooldown(turret: TurretData): void {
  turret.state = 'cooling'
  turret.cooldownElapsedMs = 0
}

export function cooldownProgress(turret: TurretData): number {
  if (turret.state === 'overloaded') return 1
  return turret.cooldownElapsedMs / turret.cooldownMs
}

export function isAutoSkillReady(turret: TurretData): boolean {
  return turret.autoSkillElapsedMs >= turret.autoSkillCooldownMs
}

export function resetAutoSkill(turret: TurretData): void {
  turret.autoSkillElapsedMs = 0
}
