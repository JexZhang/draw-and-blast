import {
  TurretData, EnemyData, BulletData, CoreData,
  ChainData, BarrierData, SlowFieldData, GameSnapshot,
  EnemyType, TurretType,
} from '@game/types'
import { createCore, damageCore, isCoreAlive } from '@game/entities/Core'
import { createTurret, updateTurret, startCooldown, isAutoSkillReady, resetAutoSkill } from '@game/entities/Turret'
import { createEnemy, updateEnemy, damageEnemy, isEnemyDead, distanceToCore } from '@game/entities/Enemy'
import { createBullet, updateBullet, isBulletExpired } from '@game/entities/Bullet'
import { WaveManager } from '@game/systems/WaveManager'
import { resolveFusion } from '@game/systems/FusionRules'
import { executeFusion } from '@game/systems/SkillSystem'
import { createPlayerBuild, addCoins, damageMultiplier, cooldownMultiplier, getUpgradeLevel } from '@game/systems/GrowthSystem'
import { PlayerBuild } from '@game/types'
import {
  TIME_SCALE_NORMAL, TIME_SCALE_BULLET_TIME,
  CORE_RADIUS, TURRET_ATTACK_RANGE, TURRET_ATTACK_INTERVAL_MS,
  TURRET_COOLDOWN_MS, IDLE_COIN_PER_SEC, SLOW_FIELD_FACTOR,
} from '@game/constants'

const ENEMY_CORE_DAMAGE = 10
const TURRET_COUNT = 6
const INITIAL_TURRET_LAYOUT: TurretType[] = [
  'FireRabbit', 'FireRabbit', 'FireRabbit',
  'LightningDeer', 'LightningDeer', 'LightningDeer',
]

export class GameState {
  turrets: TurretData[] = []
  enemies: EnemyData[] = []
  bullets: BulletData[] = []
  core: CoreData = createCore()
  chain: ChainData = { turretIds: [], active: false }
  barriers: BarrierData[] = []
  slowFields: SlowFieldData[] = []
  build: PlayerBuild = createPlayerBuild()
  waveManager = new WaveManager()
  timeScale = TIME_SCALE_NORMAL

  private attackTimers: Map<string, number> = new Map()
  private idleCoinAccum = 0
  private gameOver = false

  constructor() {
    this.initTurrets()
    this.waveManager.onSpawnEnemy = (type) => this.spawnEnemy(type)
    this.waveManager.onWaveEnd = () => this.handleWaveEnd()
    this.waveManager.forceStartFirst()
  }

  private initTurrets(): void {
    for (let i = 0; i < TURRET_COUNT; i++) {
      this.turrets.push(
        createTurret(INITIAL_TURRET_LAYOUT[i], i, TURRET_COUNT),
      )
    }
  }

  private spawnEnemy(type: EnemyType): void {
    this.enemies.push(createEnemy(type))
  }

  private handleWaveEnd(): void {
    const wave = this.waveManager.currentWave()
    addCoins(this.build, wave * 10)
  }

  // ── 连线输入 ─────────────────────────────────────────────────────────────────

  beginChain(): void {
    if (this.gameOver) return
    this.chain.active = true
    this.chain.turretIds = []
    this.timeScale = TIME_SCALE_BULLET_TIME
  }

  addToChain(turretId: string): void {
    if (!this.chain.active) return
    if (this.chain.turretIds.includes(turretId)) return
    const turret = this.turrets.find(t => t.id === turretId)
    if (!turret || turret.state !== 'overloaded') return
    this.chain.turretIds.push(turretId)
  }

  releaseChain(): void {
    if (!this.chain.active) return
    this.chain.active = false
    this.timeScale = TIME_SCALE_NORMAL

    const participants = this.turrets.filter(t => this.chain.turretIds.includes(t.id))
    if (participants.length === 0) return

    const fusion = resolveFusion(participants.map(t => t.type))
    const dmgMult = damageMultiplier(this.build)
    executeFusion(fusion, participants, this.enemies, this.bullets, dmgMult)

    const cdMult = cooldownMultiplier(this.build)
    for (const t of participants) {
      const baseCooldown = TURRET_COOLDOWN_MS
      t.cooldownMs = baseCooldown * cdMult
      startCooldown(t)
    }

    this.chain.turretIds = []
  }

  // ── 主循环更新 ───────────────────────────────────────────────────────────────

  update(deltaMs: number): void {
    if (this.gameOver) return

    this.waveManager.update(deltaMs)
    this.updateTurrets(deltaMs)
    this.updateEnemies(deltaMs)
    this.updateBullets(deltaMs)
    this.checkCollisions()
    this.cleanupDead()
    this.accumulateIdleCoins(deltaMs)
    this.tryAutoLink()
    this.tryAutoSkills(deltaMs)

    if (!isCoreAlive(this.core)) {
      this.gameOver = true
    }
  }

  private updateTurrets(deltaMs: number): void {
    for (const t of this.turrets) {
      updateTurret(t, deltaMs)
      this.tryTurretBasicAttack(t, deltaMs)
    }
  }

  private tryTurretBasicAttack(turret: TurretData, deltaMs: number): void {
    const elapsed = (this.attackTimers.get(turret.id) ?? 0) + deltaMs
    const interval = TURRET_ATTACK_INTERVAL_MS
    if (elapsed < interval) {
      this.attackTimers.set(turret.id, elapsed)
      return
    }
    this.attackTimers.set(turret.id, 0)

    // 找射程内最近敌人
    const target = this.enemies
      .filter(e => dist(e.x, e.y, turret.x, turret.y) <= TURRET_ATTACK_RANGE)
      .sort((a, b) => dist(a.x, a.y, turret.x, turret.y) - dist(b.x, b.y, turret.x, turret.y))[0]

    if (!target) return

    const skillType = turret.type === 'FireRabbit' ? 'FireBall' : 'Lightning'
    const dmgMult = damageMultiplier(this.build)
    this.bullets.push(createBullet(skillType, turret.x, turret.y, target.x, target.y, dmgMult))
  }

  private updateEnemies(deltaMs: number): void {
    const inSlowField = (e: EnemyData) =>
      this.slowFields.some(f => dist(e.x, e.y, f.x, f.y) <= f.radius)

    for (const e of this.enemies) {
      const slow = inSlowField(e) ? SLOW_FIELD_FACTOR : 1
      updateEnemy(e, deltaMs, this.timeScale * slow)
    }
  }

  private updateBullets(deltaMs: number): void {
    for (const b of this.bullets) {
      updateBullet(b, deltaMs, this.timeScale)
    }
  }

  private checkCollisions(): void {
    // 子弹 vs 敌人
    for (const bullet of this.bullets) {
      for (const enemy of this.enemies) {
        if (bullet.hitTargets.has(enemy.id)) continue
        if (dist(bullet.x, bullet.y, enemy.x, enemy.y) <= 18) {
          damageEnemy(enemy, bullet.damage)
          bullet.hitTargets.add(enemy.id)
          if (!bullet.piercing) bullet.lifeMs = 0
        }
      }
    }

    // 敌人到达核心
    for (const enemy of this.enemies) {
      if (distanceToCore(enemy) <= CORE_RADIUS + 12) {
        damageCore(this.core, ENEMY_CORE_DAMAGE)
        enemy.hp = 0  // 敌人接触核心后销毁
      }
    }

    // 敌人 vs 防御壁垒
    for (const enemy of this.enemies) {
      for (const barrier of this.barriers) {
        if (dist(enemy.x, enemy.y, barrier.x, barrier.y) <= 20) {
          enemy.hp = 0
          barrier.hp -= 20
        }
      }
    }

    // 通知怪物全清
    const living = this.enemies.filter(e => e.hp > 0)
    if (
      living.length === 0 &&
      this.waveManager.isWaveActive() &&
      !this.waveManager.isBetweenWave()
    ) {
      this.waveManager.notifyAllEnemiesDead()
    }
  }

  private cleanupDead(): void {
    const deadEnemies = this.enemies.filter(isEnemyDead)
    for (const e of deadEnemies) {
      addCoins(this.build, e.reward)
    }
    this.enemies = this.enemies.filter(e => !isEnemyDead(e))
    this.bullets = this.bullets.filter(b => !isBulletExpired(b))
    this.barriers = this.barriers.filter(b => b.hp > 0)
  }

  private accumulateIdleCoins(deltaMs: number): void {
    if (getUpgradeLevel(this.build, 'OfflineIncome') === 0) return
    this.idleCoinAccum += (deltaMs / 1000) * IDLE_COIN_PER_SEC
    if (this.idleCoinAccum >= 1) {
      const earned = Math.floor(this.idleCoinAccum)
      addCoins(this.build, earned)
      this.idleCoinAccum -= earned
    }
  }

  private tryAutoLink(): void {
    if (!this.build.autoLinkEnabled) return
    if (this.chain.active) return
    const overloaded = this.turrets.filter(t => t.state === 'overloaded')
    if (overloaded.length < 2) return
    this.beginChain()
    for (const t of overloaded) this.addToChain(t.id)
    this.releaseChain()
  }

  private tryAutoSkills(_deltaMs: number): void {
    if (getUpgradeLevel(this.build, 'TurretAutoSkill') === 0) return
    for (const t of this.turrets) {
      updateTurret(t, 0) // 只更新计时，不重复
      if (isAutoSkillReady(t)) {
        resetAutoSkill(t)
        const target = this.enemies[0]
        if (!target) continue
        const skillType = t.type === 'FireRabbit' ? 'FireBall' : 'Lightning'
        this.bullets.push(createBullet(skillType, t.x, t.y, target.x, target.y, 0.5))
      }
    }
  }

  isGameOver(): boolean { return this.gameOver }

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
    }
  }
}

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2)
}
