// src/game/types/world.ts
import type {
  TurretData, EnemyData, BulletData, CoreData,
  BarrierData, SlowFieldData,
} from './entities'
import type { ChainData, PlayerBuild, GameMode } from './systems'

/** System 通过此接口操作世界数据，避免与 World 类循环依赖 */
export interface WorldData {
  turrets: TurretData[]
  enemies: EnemyData[]
  bullets: BulletData[]
  core: CoreData
  chain: ChainData
  barriers: BarrierData[]
  slowFields: SlowFieldData[]
  build: PlayerBuild
  timeScale: number
}

/** 渲染层只读快照，编译期防止渲染层修改游戏数据 */
export interface GameSnapshot {
  readonly turrets: ReadonlyArray<Readonly<TurretData>>
  readonly enemies: ReadonlyArray<Readonly<EnemyData>>
  readonly bullets: ReadonlyArray<Readonly<BulletData>>
  readonly core: Readonly<CoreData>
  readonly chain: Readonly<ChainData>
  readonly barriers: ReadonlyArray<Readonly<BarrierData>>
  readonly slowFields: ReadonlyArray<Readonly<SlowFieldData>>
  readonly wave: number
  readonly coins: number
  readonly timeScale: number
  readonly gameOver: boolean
  readonly victory: boolean
  readonly mode: GameMode
  readonly campaignLength: number
}
