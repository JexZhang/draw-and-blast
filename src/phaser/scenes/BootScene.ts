import Phaser from 'phaser'

export class BootScene extends Phaser.Scene {
  constructor() { super({ key: 'BootScene' }) }

  create(): void {
    // 纯图形绘制，无需加载外部资源
    this.scene.start('GameScene')
  }
}
