// src/game/World.ts
import {
  TurretData, EnemyData, BulletData, CoreData,
  ChainData, BarrierData, SlowFieldData, PlayerBuild,
  GameSnapshot, WorldData,
} from '@game/types'
import { createCore, isCoreAlive } from '@game/entities/Core'
import { createEnemy } from '@game/entities/Enemy'
import { addCoins, createPlayerBuild } from '@game/systems/GrowthSystem'
import { WaveManager } from '@game/systems/WaveManager'
import { CombatSystem } from '@game/systems/CombatSystem'
import { ChainSystem } from '@game/systems/ChainSystem'
import { DeploySystem } from '@game/systems/DeploySystem'
import { IdleSystem } from '@game/systems/IdleSystem'
import { MovementSystem } from '@game/systems/MovementSystem'
import { DefenseSystem } from '@game/systems/DefenseSystem'
import { TIME_SCALE_NORMAL, CAMPAIGN_LENGTH } from '@game/constants'
import { GameMode, TurretType } from '@game/types'

export class World implements WorldData {
  turrets: TurretData[] = []
  enemies: EnemyData[] = []
  bullets: BulletData[] = []
  core: CoreData = createCore()
  chain: ChainData = { turretIds: [], active: false }
  barriers: BarrierData[] = []
  slowFields: SlowFieldData[] = []
  build: PlayerBuild = createPlayerBuild()
  timeScale = TIME_SCALE_NORMAL

  readonly waveManager: WaveManager
  readonly chainSystem: ChainSystem
  private readonly movementSystem: MovementSystem
  private readonly combatSystem: CombatSystem
  private readonly deploySystem: DeploySystem
  private readonly idleSystem: IdleSystem
  private readonly defenseSystem: DefenseSystem
  private gameOver = false
  private victory = false

  constructor() {
    this.waveManager = new WaveManager()
    this.movementSystem = new MovementSystem(this)
    this.combatSystem = new CombatSystem(this)
    this.chainSystem = new ChainSystem(this)
    this.deploySystem = new DeploySystem(this)
    this.idleSystem = new IdleSystem(this, this.chainSystem)
    this.defenseSystem = new DefenseSystem(this)

    this.waveManager.onSpawnEnemy = (type) => {
      this.enemies.push(createEnemy(type))
    }
    this.waveManager.onWaveEnd = () => {
      addCoins(this.build, this.waveManager.currentWave() * 10)
    }
    this.waveManager.onWaveStart = () => {
      this.defenseSystem.syncCore()
      this.defenseSystem.populateDefenses()
    }
    this.waveManager.onCampaignClear = () => { this.victory = true }

    this.deploySystem.initRandomStart(2)
    this.defenseSystem.syncCore()
    this.defenseSystem.populateDefenses()
    this.waveManager.forceStartFirst()
  }

  update(deltaMs: number): void {
    if (this.gameOver || this.victory) return
    this.waveManager.update(deltaMs)
    this.movementSystem.update(deltaMs)
    this.combatSystem.update(deltaMs)
    this.defenseSystem.update(deltaMs)
    this.idleSystem.update(deltaMs)
    this.deploySystem.update(deltaMs)
    // 检查本波敌人是否全部消灭（spawn 队列已清空且场上无敌人）
    if (
      this.enemies.length === 0 &&
      this.waveManager.isWaveActive() &&
      !this.waveManager.isBetweenWave()
    ) {
      this.waveManager.notifyAllEnemiesDead()
    }
    // 同一拍既通关又被打爆时，通关优先（已清完最后一波）
    if (!this.victory && !isCoreAlive(this.core)) this.gameOver = true
  }

  isGameOver(): boolean { return this.gameOver }
  isVictory(): boolean { return this.victory }
  setMode(mode: GameMode): void { this.waveManager.setMode(mode) }

  /** 商店招募：扣金币并补到下一空槽，成功返回 true */
  recruit(type: TurretType): boolean {
    return this.deploySystem.recruit(type) !== null
  }

  snapshot(): GameSnapshot {
    return {
      turrets: this.turrets,
      enemies: this.enemies,
      bullets: this.bullets,
      core: this.core,
      chain: this.chain,
      barriers: this.barriers,
      slowFields: this.slowFields,
      wave: this.waveManager.currentWave(),
      coins: this.build.coins,
      timeScale: this.timeScale,
      gameOver: this.gameOver,
      victory: this.victory,
      mode: this.waveManager.getMode(),
      campaignLength: CAMPAIGN_LENGTH,
    }
  }
}
