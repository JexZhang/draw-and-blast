// ── 画布 ──────────────────────────────────────────────────────────────────────
export const CANVAS_WIDTH = 390
export const CANVAS_HEIGHT = 844

// ── 中心核心 ──────────────────────────────────────────────────────────────────
export const CORE_X = CANVAS_WIDTH / 2
export const CORE_Y = CANVAS_HEIGHT / 2
export const CORE_RADIUS = 22
export const CORE_MAX_HP = 100

// ── 炮塔默认布局（围绕中心） ──────────────────────────────────────────────────
export const TURRET_DEPLOY_RADIUS = 48  // 炮塔贴洞沿（紧凑居中岛）
export const TURRET_COOLDOWN_MS = 5000   // 基础冷却时长
export const TURRET_ATTACK_RANGE = 280   // 基础攻击射程
export const TURRET_ATTACK_INTERVAL_MS = 1200
export const TURRET_AUTO_SKILL_INTERVAL_MS = 8000  // 放置流自动技能间隔

// ── 子弹时刻 ──────────────────────────────────────────────────────────────────
export const TIME_SCALE_NORMAL = 1
export const TIME_SCALE_BULLET_TIME = 0.15  // 子弹时刻减速倍率

// ── 敌人基础属性 ──────────────────────────────────────────────────────────────
export const ENEMY_STATS = {
  Normal: { hp: 30,  speed: 55,  reward: 5  },
  Fast:   { hp: 15,  speed: 110, reward: 8  },
  Tank:   { hp: 120, speed: 28,  reward: 15 },
} as const

// ── 技能基础伤害 ──────────────────────────────────────────────────────────────
export const SKILL_BASE_DAMAGE = {
  FireBall:             40,
  Lightning:            25,
  Frost:                18,
  FusionOverloadBlast:  80,
} as const

export const FIREBALL_AOE_RADIUS = 80
export const LIGHTNING_CHAIN_COUNT = 4
export const FUSION_AOE_RADIUS = 100
export const FUSION_CHAIN_COUNT = 6

// ── 波次 ──────────────────────────────────────────────────────────────────────
export const WAVE_BETWEEN_INTERVAL_MS = 5000  // 波次间隔

// ── 放置流 ────────────────────────────────────────────────────────────────────
export const IDLE_COIN_PER_SEC = 2          // 待机金币/秒
export const OFFLINE_COIN_CAP_SEC = 3600    // 离线收益上限（秒）

// ── 防御建筑 ──────────────────────────────────────────────────────────────────
export const BARRIER_HP = 80
export const SLOW_FIELD_RADIUS = 70
export const SLOW_FIELD_FACTOR = 0.4  // 减速到 40%

// ── 三元素融合单价（元素叠加模型） ────────────────────────────────────────────
export const FIRE_FUSION_DMG = 40
export const LIGHTNING_FUSION_DMG = 25
export const FROST_FUSION_DMG = 15

// ── 冰减速 ────────────────────────────────────────────────────────────────────
export const FROST_SLOW_FACTOR = 0.7        // 减速到 70%
export const FROST_SLOW_DURATION_MS = 1500
export const FROST_SLOW_FACTOR_PER_EXTRA = 0.08  // 链中每多一只冰，slowFactor 再降
export const FROST_SLOW_DURATION_MS_PER_EXTRA = 400  // 链中每多一只冰，减速时长再加

// ── 战役 / 模式 ───────────────────────────────────────────────────────────────
export const CAMPAIGN_LENGTH = 12

// ── 防御流 ────────────────────────────────────────────────────────────────────
export const CORE_MAXHP_PER_LEVEL = 25
export const CORE_SHIELD_PER_LEVEL = 25
export const CORE_SHIELD_REGEN_PER_SEC = 5
export const CHAIN_SHIELD_BONUS_PER_LEVEL = 10
export const THORNS_DPS_PER_LEVEL = 12       // 荆棘光环每秒伤害/级
export const THORNS_RANGE = 26               // 光环额外半径（core_radius 之外）

// ── 招募 ──────────────────────────────────────────────────────────────────────
export const RECRUIT_BASE_COST = 20
export const RECRUIT_COST_STEP = 15          // 每多一只已有炮塔，招募价 +15

// ── 颜色（色块美术） ──────────────────────────────────────────────────────────
export const COLOR = {
  CORE:            0xffdd44,
  CORE_DAMAGED:    0xff4422,
  TURRET_FIRE:     0xff6633,
  TURRET_LIGHTNING:0x44aaff,
  TURRET_OVERLOAD: 0xffffff,  // 过载发光叠色
  TURRET_COOLING:  0x555566,
  ENEMY_NORMAL:    0x88cc44,
  ENEMY_FAST:      0xeecc00,
  ENEMY_TANK:      0xcc4444,
  BULLET_FIRE:     0xff9900,
  BULLET_LIGHTNING:0x88eeff,
  BULLET_FROST:    0xaee3ff,
  BULLET_FUSION:   0xff44ff,
  CHAIN_LINE:      0xffffff,
  BARRIER:         0x8888cc,
  SLOW_FIELD:      0x4488ff,
  BG:              0x1a1a2e,
  HUD_TEXT:        0xffffff,
} as const
