// ── 炮塔 ──────────────────────────────────────────────────────────────────────

export type TurretType = 'FireRabbit' | 'LightningDeer'

export type TurretState = 'overloaded' | 'cooling'

export interface TurretData {
  id: string
  type: TurretType
  state: TurretState
  cooldownMs: number        // 冷却总时长
  cooldownElapsedMs: number // 已过冷却时长
  x: number
  y: number
  level: number             // 炮塔等级（成长系统）
  autoSkillCooldownMs: number    // 自动技能冷却（放置流）
  autoSkillElapsedMs: number
}

// ── 敌人 ──────────────────────────────────────────────────────────────────────

export type EnemyType = 'Normal' | 'Fast' | 'Tank'

export interface EnemyData {
  id: string
  type: EnemyType
  hp: number
  maxHp: number
  speed: number
  x: number
  y: number
  angle: number  // 朝向中心的角度（弧度）
  reward: number // 击杀金币
}

// ── 子弹 / 效果 ───────────────────────────────────────────────────────────────

export type SkillType = 'FireBall' | 'Lightning' | 'FusionOverloadBlast'

export interface BulletData {
  id: string
  skillType: SkillType
  x: number
  y: number
  vx: number
  vy: number
  damage: number
  piercing: boolean   // 穿透（纯闪电链有跳跃效果，用 hitTargets 处理）
  hitTargets: Set<string>
  lifeMs: number
}

// ── 核心 ──────────────────────────────────────────────────────────────────────

export interface CoreData {
  hp: number
  maxHp: number
  x: number
  y: number
  radius: number
}

// ── 连线 ──────────────────────────────────────────────────────────────────────

export interface ChainData {
  turretIds: string[]   // 参与连线的炮塔 id（有序）
  active: boolean       // 是否正在连线中（子弹时刻期间）
}

// ── 技能融合结果 ──────────────────────────────────────────────────────────────

export interface FusionResult {
  skillType: SkillType
  damage: number
  aoeRadius: number     // 范围爆炸半径（0 = 无范围）
  chainCount: number    // 闪电跳跃次数（0 = 无跳跃）
  description: string
}

// ── 成长系统 ──────────────────────────────────────────────────────────────────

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

// ── 波次 ──────────────────────────────────────────────────────────────────────

export interface WaveConfig {
  waveNumber: number
  enemies: Array<{ type: EnemyType; count: number; intervalMs: number }>
  rewardCoins: number
}

// ── 防御建筑 ──────────────────────────────────────────────────────────────────

export interface BarrierData {
  id: string
  x: number
  y: number
  angle: number   // 朝向，决定挡哪个方向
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

// ── 游戏全局状态快照（传给渲染层） ───────────────────────────────────────────

export interface GameSnapshot {
  turrets: TurretData[]
  enemies: EnemyData[]
  bullets: BulletData[]
  core: CoreData
  chain: ChainData
  barriers: BarrierData[]
  slowFields: SlowFieldData[]
  wave: number
  coins: number
  timeScale: number
  gameOver: boolean
}
