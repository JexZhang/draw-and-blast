// src/game/types/systems.ts
import type { EnemyType, SkillType } from './entities'

export interface ChainData {
  turretIds: string[]
  active: boolean
}

export interface FusionResult {
  visual: SkillType          // 用于渲染的弹种配色
  damage: number
  aoeRadius: number
  chainCount: number
  slowFactor: number         // 1 = 无减速
  slowDurationMs: number     // 0 = 无减速
  description: string
}

export type PlayStyle = 'Attack' | 'Defense' | 'Idle'

export type UpgradeType =
  | 'TurretDamage'
  | 'TurretCooldown'
  | 'TurretAutoSkill'
  | 'CoreShield'
  | 'CoreMaxHp'
  | 'WallBarrier'
  | 'SlowField'
  | 'Thorns'
  | 'AutoLink'
  | 'OfflineIncome'

export interface UpgradeOption {
  id: string
  type: UpgradeType
  name: string
  description: string
  cost: number
  level: number
  maxLevel: number
  style: PlayStyle
}

export interface PlayerBuild {
  coins: number
  upgrades: Map<UpgradeType, number>  // type → 当前等级
  style: PlayStyle
  autoLinkEnabled: boolean
}

export interface WaveConfig {
  waveNumber: number
  enemies: Array<{ type: EnemyType; count: number; intervalMs: number }>
  rewardCoins: number
}

export type GameMode = 'campaign' | 'endless'
