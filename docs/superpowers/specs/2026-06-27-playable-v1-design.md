# 《draw and blast》可玩 v1 · 设计文档

> 状态:已定稿（2026-06-27）｜ 上游需求见 [README.md](../../../README.md)，本稿是把 README 的「Demo + 后续迭代」收敛成一个**有头有尾、三流派齐全、美术统一**的可玩版本的实现级设计。
>
> 目标读者:实现者（按本稿可直接拆 task）。术语与坐标尽量给到常量级别。

---

## 1. 目标与范围

### 1.1 一句话
把当前「敌人不动、防御/放置流未接线、色块美术」的 demo，做成一版**可正常游玩、该有的都有、UI 不糊弄**的肉鸽塔防：开局小、靠商店养大阵容，12 波通关解锁无尽，攻击/防御/放置三条 build 流派全部生效，角色用 Kenney 卡通动物、界面用 animal-island 动森风。

### 1.2 三大支柱
1. **完整一局**:12 波有限战役 → 胜利结算 → 解锁无尽模式刷分。
2. **三流派 build 全接线**:攻击（爆发）、防御（让基地变武器）、放置（挂机自动化）都真正生效。
3. **统一精致美术**:战斗角色 = Kenney Animal Pack（CC0 可商用）；界面 = animal-island 动森风（移植其 CSS/token）。

### 1.3 范围内（v1 必做）
- 战场布局重做（紧凑居中「洞」，挤掉死区）。
- 敌人移动（修根 bug）+ 减速生效。
- 三种炮台元素（火/电/冰）+ 元素叠加式融合。
- 开局随机 2 只 + 商店招募补槽的阵容成长。
- 防御流、放置流全部接线。
- 5 个界面（主菜单/HUD/商店/暂停/结算）DOM 浮层化 + 动森皮肤。
- Kenney 贴图接入 + 尺寸归一化 + 可替换渲染映射。
- 局外持久化（无尽解锁、最高分、离线收益时间戳）。

### 1.4 范围外（明确放 v2）
- 第 4 种及以上炮台、全新融合彩蛋。
- 手动部署/摆放炮台（v1 用自动补槽代替）。
- 看广告翻倍、账号、云存档。
- AI 生成内容、自适应难度。
- 迁移 Cocos/Laya（v1 仍是浏览器 HTML5 单文件）。

---

## 2. 战场与布局（方案 A:紧凑居中岛）

画布维持 `390 × 844` 竖屏。核心放正中，但**核心与炮台之间不再留死区**。

| 常量 | 现值 | 新值 | 说明 |
|---|---|---|---|
| `CORE_RADIUS` | 36 | **22** | 核心缩成小「洞」 |
| `TURRET_DEPLOY_RADIUS` | 110 | **48** | 炮台贴洞沿（≈ core_r + turret_r + 间隙） |
| 炮台显示半径 | 20 | ~18 | 贴合归一化体型 |
| `MAX_TURRETS` | 6 | 6 | 槽位数不变 |

- 中央占地从 ~260px 降到 ~120px，四周全是开阔战场。
- 敌人仍 **360° 四面涌入**，直线冲向洞（保留「环绕防守/主基地流」身份）。
- 敌人触洞（`distanceToCore <= CORE_RADIUS + 12`）→ 核心扣血并消失；核心血量归零判负。
- 视觉:核心绘制为一个「洞/巢穴」（深色径向渐变 + 青绿描边），而非实心球。

### 2.1 核心的定位（重要）
- **核心默认是被动目标，不是炮台**:它是赌注，不输出。进攻是炮台+连线的专属爽点，核心不抢戏。
- **核心的「攻击/升级」全部来自防御流**（见 §6.2）。不点防御树，核心就只是个要守的洞。

---

## 3. 炮台 · 三元素 · 融合

### 3.1 三种炮台（元素）
| 类型 id | 名称 | 元素 | 基础攻击 | Kenney 贴图 |
|---|---|---|---|---|
| `FireRabbit` | 火球兔 | 🔥火 | 单体火球（直线伤害） | `rabbit` |
| `LightningDeer` | 闪电鹿 | ⚡电 | 链式闪电（跳跃多目标） | `moose` |
| `FrostPenguin`（新） | 冰霜企鹅 | ❄️冰 | 减速弹（命中附加减速） | `penguin` |

> `TurretType` 增加 `'FrostPenguin'`。基础攻击 skillType 增加 `'Frost'`。

### 3.2 融合:元素叠加模型（单一改动点 = `FusionRules.resolveFusion`）
不枚举每种组合写死效果，而是**每种元素贡献一类属性**，按链中各元素数量叠加。设链中火 `f`、电 `l`、冰 `c`，总数 `n = f+l+c`。

| 元素 | 贡献的属性 |
|---|---|
| 🔥火 | AoE 爆炸:`aoeRadius` 与额外直接伤害 |
| ⚡电 | 链式跳数:`chainCount` |
| ❄️冰 | 减速:`slowFactor` / `slowDurationMs`（命中范围内敌人） |

`FusionResult` 字段扩展为:
```
{ damage, aoeRadius, chainCount, slowFactor, slowDurationMs, visual, description }
```
计算规则（常量集中在 `constants.ts`，便于平衡）:
- `damage = (f*FIRE_DMG + l*LIGHTNING_DMG + c*FROST_DMG) `（每元素单价不同:火高、电中、冰低）
- `aoeRadius = f>0 ? FIREBALL_AOE_RADIUS + (f-1)*15 : 0`
- `chainCount = l>0 ? LIGHTNING_CHAIN_COUNT + (l-1)*2 : 0`
- `slowFactor / slowDurationMs = c>0 ? 按 c 递增 : 无`
- `visual`:单一元素→该元素弹种配色；混合→融合配色（按主导元素），仅用于渲染。

由此自然涌现的组合（无需额外分支）:
- 纯火=范围爆炸 / 纯电=多目标连锁 / 纯冰=范围冰冻减速
- 火+电=过载电爆（AoE+连锁）/ 火+冰=碎冰爆（AoE+减速）/ 电+冰=导电链（连锁+减速）
- 火+电+冰=元素风暴（三属性齐发）

`description` 仍生成给 UI（如「过载电爆 火×2 电×1」）。

### 3.3 阵容成长（开局 2 只 → 商店养大）
- **开局**:`World` 构造时从 3 种类型**随机抽 2 只**放进前 2 个槽位（替换原 `initDefaultTurrets` 的固定 6 只）。
- **招募**:商店为每种元素各提供一张「招募」卡（明确可选元素，非盲抽），买得起就招;调用 `DeploySystem.deploy()` **自动放入下一个空槽位**（绕洞均布，玩家不手动摆放）。
- **满槽（6）后**:招募选项消失，商店只剩强化项。
- 若开局没抽到某元素，可在商店招募解锁第 3 种元素。

---

## 4. 敌人 · 波次 · 胜负

### 4.1 敌人（3 种，映射 Kenney 动物）
| 类型 | 动物贴图 | hp | speed | reward |
|---|---|---|---|---|
| `Normal` | `frog` 青蛙 | 30 | 55 | 5 |
| `Fast` | `chick` 小鸡 | 15 | 110 | 8 |
| `Tank` | `hippo` 河马 | 120 | 28 | 15 |

数值沿用现有 `ENEMY_STATS`。`EnemyData` 增加减速状态字段（见 §5.1）。

### 4.2 波次与胜负
- **主模式 = 12 波有限战役**，难度逐波递增。`campaignLength = 12`。
- 清完第 12 波 → **胜利结算**；中途核心爆 → **失败结算**。
- **针对「开局仅 2 只」重新平衡前期波形**（`buildWaveConfig`）:
  - 第 1 波:仅 3–4 只慢速青蛙，节奏松，让 2 只炮塔能稳住。
  - 第 1 波结束金币足够招募第 3 只（首招成本低）。
  - `Fast` 从第 3 波起、`Tank` 从第 5 波起登场。
- **无尽模式**:通关后解锁。波次无限（不受 `campaignLength` 限制），记录最高波次 + 击杀，存 localStorage。

### 4.3 WaveManager 改动
- 增加「是否战役模式 / campaignLength」，在 `notifyAllEnemiesDead` 后判断:战役模式下清完最后一波 → 触发 `onCampaignClear`（World 置 `victory`）。
- `World` 增加 `isVictory()`；`GameScene` 据此进结算（胜利分支）。

---

## 5. 把「遗留功能」全部做完

### 5.1 敌人移动 + 减速（修根 bug） · 新建 `MovementSystem`
- 现状:`updateEnemy()` 已实现但**无人调用**，敌人停在出生点。
- 新建 `src/game/systems/MovementSystem.ts`，在 `World.update` 中于 `waveManager` 之后、`combatSystem` 之前调度。
- 逐敌调用 `updateEnemy(e, deltaMs, timeScale)`（**必须乘 timeScale**）。
- `EnemyData` 增加减速状态:`slowFactor`（当前生效的最强减速，1=不减速）、`slowRemainingMs`。
  - 冰元素融合/基础冰弹命中 → 设置/刷新 `slowFactor`、`slowRemainingMs`。
  - 防御「减速力场」(§6.2) → 敌人在场内时 `slowFactor` 取场强。
  - 移动时 `有效速度 = speed * slowFactor`；每帧递减 `slowRemainingMs`，归零恢复。
  - `SLOW_FIELD_FACTOR`、冰减速强度等常量统一在 `constants.ts`。

### 5.2 调度顺序（`World.update`）
```
waveManager → movementSystem → combatSystem → idleSystem → deploySystem → 胜负/通关判定
```
顺序有副作用含义:先生成、再移动、再攻击/碰撞/清理。

---

## 6. 三流派接线明细

### 6.1 攻击流（已部分实现，接线确认）
- `TurretDamage`:`damageMultiplier`（已用）。
- `TurretCooldown`:`cooldownMultiplier`（已用）。

### 6.2 防御流 —— 让「基地变武器」（核心新增能力）
所有效果由 `GrowthSystem` 的升级等级驱动，对应 System 读取等级并施加:
| 升级 | 行为接线点 | 效果 |
|---|---|---|
| `CoreMaxHp` | 购买时 | `core.maxHp += 25/级`，并补满对应血量 |
| `CoreShield` | 新增 `core.shield/shieldMax` 字段 + 每秒回盾 | 伤害先扣盾再扣血;**连线释放时额外加一圈盾**（联动爽点）。护盾为本版新增逻辑，回盾复用 `healCore()` 的同类结算思路 |
| `WallBarrier` | 波次开始时按等级 `world.barriers.push(...)` | 洞外生成可被打破的护墙（`CombatSystem.checkEnemyBarrierCollisions` 已存在，只差填充实体） |
| `SlowField` | 波次开始时按等级 `world.slowFields.push(...)` | 核心周围减速光环（`MovementSystem` 读取生效） |
| `Thorns` | `CombatSystem.checkEnemyCoreCollisions` | 敌人触核时按 % 反弹接触伤害 |
- `healCore()`（已写未用）用于护盾/回血结算。

### 6.3 放置流（部分已实现，补齐）
| 升级 | 状态 | 行为 |
|---|---|---|
| `TurretAutoSkill` | 已实现 | `IdleSystem.tryAutoSkills` 定期自动放小技能 |
| `AutoLink` | 已实现 | `IdleSystem.tryAutoLink` 自动连线（复用 ChainSystem） |
| 待机金币 | 已实现 | `IdleSystem.accumulateIdleCoins` |
| `OfflineIncome` | **补齐上限** | 回归时按「上次游玩时间戳」算离线时长，**封顶 `OFFLINE_COIN_CAP_SEC`（3600s）**，发放金币 |

---

## 7. 渲染与 UI

### 7.1 分层
- **战斗画布**:留在 Phaser（`GameScene`），核心/炮台/敌人/子弹/连线/护墙/力场都画在 canvas。
- **界面面板**:改为 **HTML+CSS DOM 浮层**，盖在 canvas 上。移植 animal-island 的 `tokens.ts` + `styles.css`（`.ai-btn/.ai-card/.ai-modal` 等，`rpx`→`px`）+ 11 个图标 SVG（**仅 UI，CC BY-NC，禁商用**）。
- 现有 `ShopScene`、`ResultScene`（Phaser 画矩形）**改写为 DOM 浮层**，拿到动森质感。
- 新增 DOM UI 代码放 `src/phaser/ui/`（仍属可替换渲染层）。

### 7.2 五个界面
| 界面 | 形式 | 内容 |
|---|---|---|
| 主菜单 | DOM | 标题、「开始战役」、「无尽模式」（未通关锁定）、历史最高 |
| 战斗 HUD | DOM 浮层 | 波次 `x/12`、金币、核心血+护盾条 |
| 商店（波间） | DOM 浮层 | 招募卡 + 三流派升级卡（`.ai-card`/`.ai-btn`），金币结算 |
| 暂停 | DOM 浮层 | 继续 / 重开 / 回主菜单 |
| 结算 | DOM 浮层 | 胜利 or 失败、坚持波次、击杀数、重试 / 主菜单 |

> HUD 不显示「子弹时刻」之类调试文字（连线时的慢动作靠画面表现，不靠文字标签）。

### 7.3 取舍说明
DOM UI 是 **web v1 专用**。将来迁移到小游戏/Cocos 时，UI 按同一视觉规范在引擎内重做；**纯逻辑层 `src/game` 不受影响**——这正是现有「渲染层可替换」架构的设计意图。

---

## 8. 美术管线

- 素材:`kenney_animal-pack-remastered/PNG/Round (outline)/*.png`（CC0，可商用，无需署名）。
- `BootScene` 预加载所需贴图（rabbit/moose/penguin/frog/chick/hippo + 后续）。
- **尺寸归一化**:每只动物配一个缩放系数，归一化到统一「体型档」，消除原图比例差异（如驼鹿带角偏大）。系数表集中维护。
- **可替换渲染映射**:炮台/敌人渲染抽成 `type → 贴图 key + 缩放` 的映射函数（一处定义）。将来换 AI 立绘只改映射，不动逻辑。
- 状态表现:过载=正常+光晕（按元素配色 drop-shadow）；冷却=灰度+倒计时弧；受击=挤压/闪白（可选）。

---

## 9. 持久化（localStorage，最小实现）
- 键:`db_endless_unlocked`(bool)、`db_best_endless_wave`(int)、`db_best_endless_kills`(int)、`db_last_play_ts`(epoch ms，供离线收益)。
- 读写封装在 `src/phaser/`（浏览器 API），**`src/game` 保持纯净**:存档数据作为参数传入/读出，逻辑层不直接碰 `localStorage`。

---

## 10. 架构与文件改动

### 10.1 守住引擎无关边界
- 所有新游戏逻辑进 `src/game/`，零 Phaser 依赖；`src/phaser/` 只加渲染、DOM 浮层、持久化适配。
- 路径别名（`@game`/`@phaser`）改动需 tsconfig/vite/vitest 三处同步。
- `WorldData` 与 `GameSnapshot` 新增字段（护盾、减速、victory、模式等）两处同步。

### 10.2 文件变更总览
| 操作 | 文件 | 说明 |
|---|---|---|
| 新建 | `src/game/systems/MovementSystem.ts` | 敌人移动 + 减速 |
| 新建 | `src/phaser/ui/*`（菜单/商店/暂停/结算/HUD 浮层） | DOM 动森皮肤 |
| 新建 | `src/phaser/persistence.ts` | localStorage 适配 |
| 新建 | `src/styles/animal-island.css`（移植自 taro-ui） | 动森 UI 主题 |
| 修改 | `src/game/constants.ts` | 布局/三元素/减速/战役/平衡常量 |
| 修改 | `src/game/types/*` | `FrostPenguin`、`Frost`、减速字段、护盾、victory、FusionResult 扩展 |
| 修改 | `src/game/entities/Enemy.ts` | 减速状态字段与结算 |
| 修改 | `src/game/entities/Core.ts` | 护盾字段 + healCore 接线 |
| 修改 | `src/game/systems/FusionRules.ts` | 元素叠加模型（含冰） |
| 修改 | `src/game/systems/SkillSystem.ts` | 施加减速、三属性叠加效果 |
| 修改 | `src/game/systems/CombatSystem.ts` | 荆棘反伤、护盾结算、护墙填充协同 |
| 修改 | `src/game/systems/GrowthSystem.ts` | 防御/放置升级生效、招募成本 |
| 修改 | `src/game/systems/DeploySystem.ts` | 实装招募补槽 |
| 修改 | `src/game/systems/IdleSystem.ts` | 离线收益封顶 |
| 修改 | `src/game/systems/WaveManager.ts` | 战役长度 + 通关事件 + 前期波形平衡 |
| 修改 | `src/game/World.ts` | 开局随机 2 只、调度 MovementSystem、victory、防御实体波次填充 |
| 修改 | `src/phaser/scenes/*` | GameScene 渲染洞/贴图/护盾;Shop/Result 改 DOM |
| 修改 | `src/phaser/scenes/BootScene.ts` | 预加载 Kenney 贴图 |

---

## 11. 测试策略（TDD，`tests/game/systems/`）
纯逻辑层全部补单测（`environment: node`，不加载 Phaser）:
- `MovementSystem`:敌人朝核心移动、乘 timeScale、减速生效与到期恢复。
- `FusionRules`:三元素各组合的 aoe/chain/slow/damage 叠加正确（纯火/纯电/纯冰/两两/三合）。
- `SkillSystem`:冰命中给敌人上减速;混合融合三属性同时施加。
- 防御:`Thorns` 反伤、`CoreShield` 先扣盾且连线加盾、`SlowField`/`WallBarrier` 波次填充并生效、`CoreMaxHp` 提升。
- `DeploySystem`:招募补到下一空槽、满 6 槽拒绝、开局随机 2 只。
- `IdleSystem`:离线收益按时长发放且封顶 `OFFLINE_COIN_CAP_SEC`。
- `WaveManager`:战役清完第 12 波触发通关、无尽模式不封顶。
- 测试辅助 `makeTestWorld()` 同步新增字段。

`src/phaser/`（含 DOM UI）不写单测;靠手动验收。门禁:`npx tsc --noEmit` 零报错 + `npm test` 全绿 + `npm run build` 成功。

---

## 12. 平衡基线（首版数值，待手感微调）
- 起手 2 只 + 12 波:前 2 波必须可被 2 只炮塔守住;首招在第 1 波后即可负担。
- 冰减速:单只 ~`slowFactor 0.7`、`slowDurationMs ~1500`;纯冰链叠加更强。
- 防御护盾:`shieldMax` 随等级，回盾 ~ 5/s;连线加盾 ~ 10/级。
- 荆棘:反弹核心所受伤害的 30%/级（上限 maxLevel）。
- 招募成本:首只低（~20），随已有炮塔数递增。
- 这些都是 `constants.ts` 里的可调常量，实现后留一轮专门的手感/难度调参。

---

## 13. v2 起点（已为其留好接口，本版不做）
- 第 4+ 炮塔元素、bespoke 融合彩蛋（元素叠加模型可直接扩）。
- 手动部署/摆放、能量资源模型。
- 看广告翻倍、账号、云存档。
- AI 生成技能描述、自适应难度。
- 迁移 Cocos/Laya（只换 `src/phaser`，`src/game` 复用）。
