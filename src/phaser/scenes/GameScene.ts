// src/phaser/scenes/GameScene.ts
import Phaser from 'phaser'
import { World } from '@game/World'
import { TurretData, EnemyData, BulletData, GameSnapshot, ShopOffer } from '@game/types'
import { COLOR, CANVAS_WIDTH, CANVAS_HEIGHT, CORE_RADIUS } from '@game/constants'
import { purchaseUpgrade, rollShopOffers } from '@game/systems/GrowthSystem'
import { InputHandler } from '@phaser/input/InputHandler'

export class GameScene extends Phaser.Scene {
  private world!: World
  private inputHandler!: InputHandler
  private gfx!: Phaser.GameObjects.Graphics
  private hudWave!: Phaser.GameObjects.Text
  private hudCoins!: Phaser.GameObjects.Text
  private hudHp!: Phaser.GameObjects.Text
  private hudBulletTime!: Phaser.GameObjects.Text
  private kills = 0
  private shopOpen = false

  constructor() { super({ key: 'GameScene' }) }

  create(): void {
    this.world = new World()
    this.kills = 0

    this.inputHandler = new InputHandler(this, this.world, this.world.chainSystem)
    this.inputHandler.register()

    this.gfx = this.add.graphics()

    // HUD
    const textStyle = { fontSize: '15px', color: '#ffffff', fontFamily: 'sans-serif' }
    this.hudWave       = this.add.text(12, 12, '', textStyle)
    this.hudCoins      = this.add.text(12, 34, '', textStyle)
    this.hudHp         = this.add.text(12, 56, '', textStyle)
    this.hudBulletTime = this.add.text(CANVAS_WIDTH / 2, 28, '◉ 子弹时刻', {
      fontSize: '18px', color: '#ffff00', fontFamily: 'sans-serif', fontStyle: 'bold',
    }).setOrigin(0.5).setVisible(false)

    // 侦听波次结束：保留 World 内金币奖励，再弹出「三选一」商店（暂停世界）
    const worldOnWaveEnd = this.world.waveManager.onWaveEnd
    this.world.waveManager.onWaveEnd = () => {
      worldOnWaveEnd?.()                          // 先执行金币奖励（World constructor 设置的）
      const snap = this.world.snapshot()
      const offers = rollShopOffers(this.world.build, snap.turrets.length)
      if (offers.length === 0) return             // 无可买项则不弹商店
      this.shopOpen = true                        // 暂停世界，让玩家从容三选一
      this.scene.launch('ShopScene', {
        coins: this.world.build.coins,
        wave: snap.wave,
        offers,
        onPick: (offer: ShopOffer) => this.applyOffer(offer),
        onClose: () => { this.shopOpen = false },
      })
    }
  }

  /** 应用玩家选中的商店牌：升级或招募，返回是否成功 */
  private applyOffer(offer: ShopOffer): boolean {
    if (offer.kind === 'upgrade') return purchaseUpgrade(this.world.build, offer.upgradeType)
    return this.world.recruit(offer.element)
  }

  update(_time: number, delta: number): void {
    if (this.shopOpen) return                     // 商店开启时暂停世界推进
    const prevEnemyCount = this.world.enemies.length
    this.world.update(delta)
    const newEnemyCount = this.world.enemies.length
    if (newEnemyCount < prevEnemyCount) {
      this.kills += prevEnemyCount - newEnemyCount
    }

    if (this.world.isGameOver() || this.world.isVictory()) {
      this.inputHandler.destroy()
      this.scene.start('ResultScene', {
        wave: this.world.snapshot().wave,
        kills: this.kills,
        victory: this.world.isVictory(),
      })
      return
    }

    this.render()
    this.updateHud()
  }

  private render(): void {
    const g = this.gfx
    g.clear()
    const snap = this.world.snapshot()

    // 背景
    g.fillStyle(COLOR.BG)
    g.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

    // 减速力场
    for (const sf of snap.slowFields) {
      g.fillStyle(COLOR.SLOW_FIELD, 0.18)
      g.fillCircle(sf.x, sf.y, sf.radius)
      g.lineStyle(1, COLOR.SLOW_FIELD, 0.5)
      g.strokeCircle(sf.x, sf.y, sf.radius)
    }

    // 防御壁垒
    for (const b of snap.barriers) {
      g.fillStyle(COLOR.BARRIER)
      g.fillRect(b.x - 10, b.y - 20, 20, 40)
    }

    // 敌人
    for (const e of snap.enemies) {
      this.drawEnemy(g, e)
    }

    // 子弹
    for (const b of snap.bullets) {
      this.drawBullet(g, b)
    }

    // 连线
    if (snap.chain.active && snap.chain.turretIds.length > 1) {
      g.lineStyle(3, COLOR.CHAIN_LINE, 0.85)
      const pts = snap.chain.turretIds
        .map(id => snap.turrets.find(t => t.id === id))
        .filter((t): t is TurretData => t !== undefined)
      for (let i = 0; i < pts.length - 1; i++) {
        g.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y)
      }
    }

    // 核心
    this.drawCore(g, snap)

    // 炮塔
    for (const t of snap.turrets) {
      this.drawTurret(g, t, snap.chain.turretIds.includes(t.id))
    }
  }

  private drawCore(g: Phaser.GameObjects.Graphics, snap: GameSnapshot): void {
    const hpRatio = snap.core.hp / snap.core.maxHp
    const color = hpRatio > 0.4 ? COLOR.CORE : COLOR.CORE_DAMAGED
    g.fillStyle(color, 1)
    g.fillCircle(snap.core.x, snap.core.y, CORE_RADIUS)
    // HP 条
    g.fillStyle(0x333333)
    g.fillRect(snap.core.x - 30, snap.core.y + CORE_RADIUS + 8, 60, 6)
    g.fillStyle(color)
    g.fillRect(snap.core.x - 30, snap.core.y + CORE_RADIUS + 8, 60 * hpRatio, 6)
  }

  private drawTurret(
    g: Phaser.GameObjects.Graphics,
    t: TurretData,
    inChain: boolean,
  ): void {
    const base = t.type === 'FireRabbit' ? COLOR.TURRET_FIRE : COLOR.TURRET_LIGHTNING
    const overloaded = t.state === 'overloaded'

    // 外圈光晕（过载状态）
    if (overloaded) {
      g.fillStyle(base, 0.25)
      g.fillCircle(t.x, t.y, 32)
    }

    // 连线选中高亮
    if (inChain) {
      g.lineStyle(3, 0xffffff, 0.9)
      g.strokeCircle(t.x, t.y, 24)
    }

    // 主体
    g.fillStyle(overloaded ? base : COLOR.TURRET_COOLING)
    g.fillCircle(t.x, t.y, 20)

    // 类型图标（简单区分：火=三角形、电=菱形）
    g.fillStyle(0xffffff, 0.8)
    if (t.type === 'FireRabbit') {
      g.fillTriangle(t.x, t.y - 8, t.x - 7, t.y + 6, t.x + 7, t.y + 6)
    } else {
      g.fillRect(t.x - 5, t.y - 5, 10, 10)
    }

    // 冷却倒计时弧
    if (!overloaded) {
      const progress = t.cooldownElapsedMs / t.cooldownMs
      g.lineStyle(3, base, 0.7)
      g.beginPath()
      g.arc(t.x, t.y, 23, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress)
      g.strokePath()
    }
  }

  private drawEnemy(g: Phaser.GameObjects.Graphics, e: EnemyData): void {
    const colors = { Normal: COLOR.ENEMY_NORMAL, Fast: COLOR.ENEMY_FAST, Tank: COLOR.ENEMY_TANK }
    const radius = e.type === 'Tank' ? 16 : e.type === 'Fast' ? 10 : 13
    g.fillStyle(colors[e.type])
    g.fillCircle(e.x, e.y, radius)
    // HP 条
    if (e.hp < e.maxHp) {
      const ratio = e.hp / e.maxHp
      g.fillStyle(0x333333)
      g.fillRect(e.x - radius, e.y - radius - 6, radius * 2, 4)
      g.fillStyle(0x44ff44)
      g.fillRect(e.x - radius, e.y - radius - 6, radius * 2 * ratio, 4)
    }
  }

  private drawBullet(g: Phaser.GameObjects.Graphics, b: BulletData): void {
    const colors: Record<string, number> = {
      FireBall: COLOR.BULLET_FIRE,
      Lightning: COLOR.BULLET_LIGHTNING,
      Frost: COLOR.BULLET_FROST,
      FusionOverloadBlast: COLOR.BULLET_FUSION,
    }
    g.fillStyle(colors[b.skillType])
    g.fillCircle(b.x, b.y, b.skillType === 'FusionOverloadBlast' ? 10 : 6)
  }

  private updateHud(): void {
    const snap = this.world.snapshot()
    this.hudWave.setText(`波次：${snap.wave}`)
    this.hudCoins.setText(`金币：${snap.coins}`)
    this.hudHp.setText(`核心：${snap.core.hp} / ${snap.core.maxHp}`)
    const isBulletTime = snap.timeScale < 1
    this.hudBulletTime.setVisible(isBulletTime)
  }
}
