import { PlayerBuild, UpgradeOption, UpgradeType, PlayStyle, TurretType, ShopOffer } from '@game/types'
import { RECRUIT_BASE_COST, RECRUIT_COST_STEP, MAX_TURRETS } from '@game/constants'

const UPGRADE_CATALOG: UpgradeOption[] = [
  // ── 攻击流 ─────────────────────────────────────────────────────────────────
  {
    id: 'turret_damage_1', type: 'TurretDamage', name: '强化弹药',
    description: '炮塔基础攻击伤害 +20%', cost: 30, level: 0, maxLevel: 5, style: 'Attack',
  },
  {
    id: 'turret_cooldown_1', type: 'TurretCooldown', name: '高速充能',
    description: '炮塔连线冷却时间 -15%', cost: 40, level: 0, maxLevel: 5, style: 'Attack',
  },
  // ── 防御流 ─────────────────────────────────────────────────────────────────
  {
    id: 'core_shield_1', type: 'CoreShield', name: '护盾强化',
    description: '波次开始时为核心附加可再生护盾', cost: 35, level: 0, maxLevel: 3, style: 'Defense',
  },
  {
    id: 'core_maxhp_1', type: 'CoreMaxHp', name: '核心加固',
    description: '核心最大血量 +25', cost: 25, level: 0, maxLevel: 5, style: 'Defense',
  },
  {
    id: 'wall_barrier_1', type: 'WallBarrier', name: '防御壁垒',
    description: '在核心外围生成可被攻击的护墙', cost: 50, level: 0, maxLevel: 3, style: 'Defense',
  },
  {
    id: 'slow_field_1', type: 'SlowField', name: '减速力场',
    description: '核心周围生成减速力场', cost: 45, level: 0, maxLevel: 3, style: 'Defense',
  },
  {
    id: 'thorns_1', type: 'Thorns', name: '荆棘护甲',
    description: '核心周围生成荆棘光环，灼烧靠近的敌人', cost: 40, level: 0, maxLevel: 3, style: 'Defense',
  },
  // ── 放置流 ─────────────────────────────────────────────────────────────────
  {
    id: 'auto_skill_1', type: 'TurretAutoSkill', name: '自动技能',
    description: '炮塔定期自动释放小型技能', cost: 60, level: 0, maxLevel: 3, style: 'Idle',
  },
  {
    id: 'auto_link_1', type: 'AutoLink', name: '自动连线',
    description: '过载炮塔就绪时自动触发连线大招', cost: 80, level: 0, maxLevel: 1, style: 'Idle',
  },
  {
    id: 'offline_income_1', type: 'OfflineIncome', name: '离线收益',
    description: '离线期间积累金币（上限1小时）', cost: 50, level: 0, maxLevel: 1, style: 'Idle',
  },
]

export function createPlayerBuild(): PlayerBuild {
  return {
    coins: 0,
    upgrades: new Map(),
    style: 'Attack',
    autoLinkEnabled: false,
  }
}

export function getUpgradeCatalog(): UpgradeOption[] {
  return UPGRADE_CATALOG.map(u => ({ ...u }))
}

export function getUpgradeLevel(build: PlayerBuild, type: UpgradeType): number {
  return build.upgrades.get(type) ?? 0
}

/** 等级越高越贵：base × (当前等级 + 1)，避免无脑堆满一棵树 */
export function upgradeCost(option: UpgradeOption, currentLevel: number): number {
  return option.cost * (currentLevel + 1)
}

export function purchaseUpgrade(build: PlayerBuild, type: UpgradeType): boolean {
  const option = UPGRADE_CATALOG.find(u => u.type === type)
  if (!option) return false
  const currentLevel = getUpgradeLevel(build, type)
  if (currentLevel >= option.maxLevel) return false
  const cost = upgradeCost(option, currentLevel)
  if (build.coins < cost) return false

  build.coins -= cost
  build.upgrades.set(type, currentLevel + 1)

  if (type === 'AutoLink') build.autoLinkEnabled = true

  // 自动判断当前主流派
  build.style = detectStyle(build)
  return true
}

export function addCoins(build: PlayerBuild, amount: number): void {
  build.coins += amount
}

function detectStyle(build: PlayerBuild): PlayStyle {
  const scores: Record<PlayStyle, number> = { Attack: 0, Defense: 0, Idle: 0 }
  for (const [type, level] of build.upgrades) {
    const option = UPGRADE_CATALOG.find(u => u.type === type)
    if (option) scores[option.style] += level
  }
  const best = (Object.entries(scores) as [PlayStyle, number][])
    .sort((a, b) => b[1] - a[1])[0][0]
  return best
}

/** 攻击倍率（伤害系数） */
export function damageMultiplier(build: PlayerBuild): number {
  return 1 + getUpgradeLevel(build, 'TurretDamage') * 0.2
}

/** 冷却倍率（<1 = 冷却更短） */
export function cooldownMultiplier(build: PlayerBuild): number {
  return Math.max(0.3, 1 - getUpgradeLevel(build, 'TurretCooldown') * 0.15)
}

/** 招募新炮塔的金币成本：随已有炮塔数线性递增 */
export function recruitCost(currentTurretCount: number): number {
  return RECRUIT_BASE_COST + currentTurretCount * RECRUIT_COST_STEP
}

const RECRUIT_INFO: Record<TurretType, { name: string; description: string }> = {
  FireRabbit:    { name: '招募 · 火球兔',   description: '新增一只火元素炮台（单体火球）' },
  LightningDeer: { name: '招募 · 闪电鹿',   description: '新增一只电元素炮台（链式闪电）' },
  FrostPenguin:  { name: '招募 · 冰霜企鹅', description: '新增一只冰元素炮台（范围减速）' },
}

/** 当前可选的商店牌池：未满级的升级 + 未满槽时的三种招募 */
export function buildShopPool(build: PlayerBuild, turretCount: number): ShopOffer[] {
  const pool: ShopOffer[] = []
  for (const u of UPGRADE_CATALOG) {
    const lv = getUpgradeLevel(build, u.type)
    if (lv < u.maxLevel) {
      pool.push({ kind: 'upgrade', upgradeType: u.type, name: u.name, description: u.description, cost: upgradeCost(u, lv) })
    }
  }
  if (turretCount < MAX_TURRETS) {
    const cost = recruitCost(turretCount)
    for (const el of ['FireRabbit', 'LightningDeer', 'FrostPenguin'] as TurretType[]) {
      pool.push({ kind: 'recruit', element: el, name: RECRUIT_INFO[el].name, description: RECRUIT_INFO[el].description, cost })
    }
  }
  return pool
}

/** 每波从牌池随机抽 count 张不重复的牌（rng 可注入便于测试） */
export function rollShopOffers(
  build: PlayerBuild,
  turretCount: number,
  count = 3,
  rng: () => number = Math.random,
): ShopOffer[] {
  const pool = buildShopPool(build, turretCount)
  // Fisher–Yates 洗牌后取前 count 张
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, Math.min(count, pool.length))
}
