import { TurretType, FusionResult, SkillType } from '@game/types'
import {
  FIRE_FUSION_DMG, LIGHTNING_FUSION_DMG, FROST_FUSION_DMG,
  FIREBALL_AOE_RADIUS, LIGHTNING_CHAIN_COUNT,
  FROST_SLOW_FACTOR, FROST_SLOW_DURATION_MS,
  FROST_SLOW_FACTOR_PER_EXTRA, FROST_SLOW_DURATION_MS_PER_EXTRA,
} from '@game/constants'

function counts(types: TurretType[]): { f: number; l: number; c: number } {
  return {
    f: types.filter(t => t === 'FireRabbit').length,
    l: types.filter(t => t === 'LightningDeer').length,
    c: types.filter(t => t === 'FrostPenguin').length,
  }
}

function pickVisual(f: number, l: number, c: number): SkillType {
  const elements = [f > 0, l > 0, c > 0].filter(Boolean).length
  if (elements > 1) return 'FusionOverloadBlast'
  if (f > 0) return 'FireBall'
  if (l > 0) return 'Lightning'
  return 'Frost'
}

function buildDescription(f: number, l: number, c: number): string {
  const parts: string[] = []
  if (f > 0) parts.push(`火×${f}`)
  if (l > 0) parts.push(`电×${l}`)
  if (c > 0) parts.push(`冰×${c}`)
  return parts.join(' ')
}

export function resolveFusion(turretTypes: TurretType[]): FusionResult {
  const { f, l, c } = counts(turretTypes)

  const damage = f * FIRE_FUSION_DMG + l * LIGHTNING_FUSION_DMG + c * FROST_FUSION_DMG
  const aoeRadius = f > 0 ? FIREBALL_AOE_RADIUS + (f - 1) * 15 : 0
  const chainCount = l > 0 ? LIGHTNING_CHAIN_COUNT + (l - 1) * 2 : 0
  const slowFactor = c > 0
    ? Math.max(0.2, FROST_SLOW_FACTOR - (c - 1) * FROST_SLOW_FACTOR_PER_EXTRA)
    : 1
  const slowDurationMs = c > 0
    ? FROST_SLOW_DURATION_MS + (c - 1) * FROST_SLOW_DURATION_MS_PER_EXTRA
    : 0

  return {
    visual: pickVisual(f, l, c),
    damage,
    aoeRadius,
    chainCount,
    slowFactor,
    slowDurationMs,
    description: buildDescription(f, l, c),
  }
}
