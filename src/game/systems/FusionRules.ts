import { TurretType, FusionResult, SkillType } from '@game/types'
import {
  SKILL_BASE_DAMAGE,
  FIREBALL_AOE_RADIUS,
  LIGHTNING_CHAIN_COUNT,
  FUSION_AOE_RADIUS,
  FUSION_CHAIN_COUNT,
} from '@game/constants'

function countTypes(types: TurretType[]): { fire: number; lightning: number } {
  return {
    fire: types.filter(t => t === 'FireRabbit').length,
    lightning: types.filter(t => t === 'LightningDeer').length,
  }
}

export function resolveFusion(turretTypes: TurretType[]): FusionResult {
  const { fire, lightning } = countTypes(turretTypes)
  const total = turretTypes.length

  if (lightning === 0) {
    // 纯火球链：范围爆炸，连线越多伤害越高
    return {
      visual: 'FireBall' as SkillType,
      damage: SKILL_BASE_DAMAGE.FireBall * total,
      aoeRadius: FIREBALL_AOE_RADIUS + (total - 1) * 15,
      chainCount: 0,
      slowFactor: 1,
      slowDurationMs: 0,
      description: `火球爆炸 ×${total}`,
    }
  }

  if (fire === 0) {
    // 纯闪电链：多目标连锁
    return {
      visual: 'Lightning' as SkillType,
      damage: SKILL_BASE_DAMAGE.Lightning * total,
      aoeRadius: 0,
      chainCount: LIGHTNING_CHAIN_COUNT + (total - 1) * 2,
      slowFactor: 1,
      slowDurationMs: 0,
      description: `链式闪电 ×${total}`,
    }
  }

  // 火 + 电融合：过载电爆
  const dominantFire = fire >= lightning
  return {
    visual: 'FusionOverloadBlast' as SkillType,
    damage: SKILL_BASE_DAMAGE.FusionOverloadBlast * total * (dominantFire ? 1.2 : 1),
    aoeRadius: FUSION_AOE_RADIUS + fire * 10,
    chainCount: FUSION_CHAIN_COUNT + lightning * 2,
    slowFactor: 1,
    slowDurationMs: 0,
    description: `过载电爆：范围 + 连锁 (火×${fire} 电×${lightning})`,
  }
}
