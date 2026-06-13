import { WaveConfig, EnemyType } from '@game/types'
import { WAVE_BETWEEN_INTERVAL_MS } from '@game/constants'

export class WaveManager {
  private wave = 0
  private spawnQueue: Array<{ type: EnemyType; delayMs: number }> = []
  private spawnElapsedMs = 0
  private betweenWaveElapsedMs = 0
  private isBetweenWaves = false
  private waveActive = false

  onSpawnEnemy: ((type: EnemyType) => void) | null = null
  onWaveStart: ((wave: number) => void) | null = null
  onWaveEnd: (() => void) | null = null

  currentWave(): number { return this.wave }
  isWaveActive(): boolean { return this.waveActive }
  isBetweenWave(): boolean { return this.isBetweenWaves }

  betweenWaveProgress(): number {
    return Math.min(1, this.betweenWaveElapsedMs / WAVE_BETWEEN_INTERVAL_MS)
  }

  startNextWave(): void {
    this.wave++
    const config = buildWaveConfig(this.wave)
    this.spawnQueue = buildSpawnQueue(config)
    this.spawnElapsedMs = 0
    this.waveActive = true
    this.isBetweenWaves = false
    this.onWaveStart?.(this.wave)
  }

  update(deltaMs: number): void {
    if (this.isBetweenWaves) {
      this.betweenWaveElapsedMs += deltaMs
      if (this.betweenWaveElapsedMs >= WAVE_BETWEEN_INTERVAL_MS) {
        this.startNextWave()
      }
      return
    }

    if (!this.waveActive) return

    this.spawnElapsedMs += deltaMs
    while (
      this.spawnQueue.length > 0 &&
      this.spawnElapsedMs >= this.spawnQueue[0].delayMs
    ) {
      const spawn = this.spawnQueue.shift()!
      this.onSpawnEnemy?.(spawn.type)
    }
  }

  notifyAllEnemiesDead(): void {
    if (!this.waveActive || this.spawnQueue.length > 0) return
    this.waveActive = false
    this.isBetweenWaves = true
    this.betweenWaveElapsedMs = 0
    this.onWaveEnd?.()
  }

  forceStartFirst(): void {
    this.isBetweenWaves = false
    this.startNextWave()
  }
}

function buildWaveConfig(wave: number): WaveConfig {
  const normal = Math.min(3 + wave * 2, 20)
  const fast   = wave >= 2 ? Math.min(wave - 1, 8) : 0
  const tank   = wave >= 3 ? Math.min(Math.floor((wave - 2) / 2), 5) : 0
  return {
    waveNumber: wave,
    enemies: [
      { type: 'Normal' as EnemyType, count: normal, intervalMs: 1200 },
      { type: 'Fast'   as EnemyType, count: fast,   intervalMs: 800  },
      { type: 'Tank'   as EnemyType, count: tank,   intervalMs: 2000 },
    ].filter(e => e.count > 0),
    rewardCoins: wave * 10,
  }
}

function buildSpawnQueue(
  config: WaveConfig,
): Array<{ type: EnemyType; delayMs: number }> {
  const queue: Array<{ type: EnemyType; delayMs: number }> = []
  let delay = 0
  for (const group of config.enemies) {
    for (let i = 0; i < group.count; i++) {
      queue.push({ type: group.type, delayMs: delay })
      delay += group.intervalMs
    }
  }
  // 按 delay 排序（各组交错生成）
  return queue.sort((a, b) => a.delayMs - b.delayMs)
}
