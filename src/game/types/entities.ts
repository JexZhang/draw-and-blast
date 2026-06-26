// src/game/types/entities.ts

export type TurretType = 'FireRabbit' | 'LightningDeer' | 'FrostPenguin'
export type TurretState = 'overloaded' | 'cooling'

export interface TurretData {
  id: string
  type: TurretType
  state: TurretState
  cooldownMs: number
  cooldownElapsedMs: number
  x: number
  y: number
  level: number
  autoSkillCooldownMs: number
  autoSkillElapsedMs: number
}

export type EnemyType = 'Normal' | 'Fast' | 'Tank'

export interface EnemyData {
  id: string
  type: EnemyType
  hp: number
  maxHp: number
  speed: number
  x: number
  y: number
  angle: number       // 朝向核心的角度（弧度）
  reward: number
  slowFactor: number       // 当前生效减速因子，1 = 不减速
  slowRemainingMs: number  // 计时减速剩余时长（冰命中）
}

export type SkillType = 'FireBall' | 'Lightning' | 'Frost' | 'FusionOverloadBlast'

export interface BulletData {
  id: string
  skillType: SkillType
  x: number
  y: number
  vx: number
  vy: number
  damage: number
  piercing: boolean   // true = 闪电链跳跃，命中记录在 hitTargets 中
  hitTargets: Set<string>
  lifeMs: number
}

export interface CoreData {
  hp: number
  maxHp: number
  x: number
  y: number
  radius: number
  shield: number
  shieldMax: number
}

export interface BarrierData {
  id: string
  x: number
  y: number
  angle: number
  hp: number
  maxHp: number
}

export interface SlowFieldData {
  id: string
  x: number
  y: number
  radius: number
  slowFactor: number
}
