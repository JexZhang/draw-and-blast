import Phaser from 'phaser'

interface ResultData {
  wave: number
  kills: number
  victory?: boolean
}

export class ResultScene extends Phaser.Scene {
  constructor() { super({ key: 'ResultScene' }) }

  create(data: ResultData): void {
    const { width, height } = this.scale

    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.8)

    this.add.text(width / 2, height * 0.35, data.victory ? '通关胜利！' : '核心崩溃', {
      fontSize: '42px',
      color: data.victory ? '#ffdd44' : '#ff4422',
      fontFamily: 'sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5)

    this.add.text(width / 2, height * 0.48, `坚持到第 ${data.wave} 波\n击杀 ${data.kills} 个敌人`, {
      fontSize: '22px',
      color: '#ffffff',
      fontFamily: 'sans-serif',
      align: 'center',
    }).setOrigin(0.5)

    const btn = this.add.rectangle(width / 2, height * 0.65, 180, 56, 0xffdd44)
      .setInteractive({ useHandCursor: true })

    this.add.text(width / 2, height * 0.65, '再来一局', {
      fontSize: '22px',
      color: '#111111',
      fontFamily: 'sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5)

    btn.on('pointerdown', () => {
      this.scene.start('GameScene')
    })
  }
}
