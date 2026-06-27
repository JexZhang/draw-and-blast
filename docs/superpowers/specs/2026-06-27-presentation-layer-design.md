# 《draw and blast》表现层（Plan 2）· 设计文档

> 状态:定稿中（2026-06-27）｜ 承接 [核心玩法层设计](2026-06-27-playable-v1-design.md)。Plan 1（`src/game` 纯逻辑）已完成;本稿定义 **Plan 2 = 表现层 / game feel 层**,把色块 demo 变成有打击感的成品观感。
>
> 目标读者:实现者。本稿之后会按工作流拆成多份实现计划(2a/2b/2c/2d)。

---

## 1. 目标与范围

### 1.1 一句话
把「能玩但是色块」的 v1,做成**有动效、音效、光效、震动的爽快表现层**:角色用 Kenney 卡通动物、界面照搬 animal-island 动森风、每一次攻击/大招/受伤都有视听反馈,把「子弹时刻」的爽点放到最大。

### 1.2 定位与授权姿态（重要）
- **当前阶段:自用为主**,作者自己玩得满意才考虑推广。因此**本阶段不受商用授权约束**。
- animal-island UI 是 CC BY-NC(禁商用)——本阶段**可放心全量复用其设计**;若将来真要商用,再替换/重做 UI 皮肤即可(届时 `src/game` 不受影响,只换皮)。
- 角色与音频用 **Kenney CC0**(本就可商用),无后顾之忧。

### 1.3 设计支柱
1. **放大子弹时刻** —— juice 要服务于「按下变慢 → 松手炸开」:松手瞬间叠满 时间回弹 + 屏震 + 闪白 + 顿帧(hitstop) + 轰隆音效。
2. **数据驱动、集中接线** —— 一条「表现事件总线」驱动全部 VFX/SFX/震动/闪光,加新效果只在一处改。
3. **复用现成、不造轮子** —— 角色 = Kenney 贴图;音效 = Kenney 音频;界面 = 照搬 animal-island 的 CSS/token/SVG/结构。自研只写「把这些组合起来」的胶水。

### 1.4 范围外（仍押后）
- 第 4+ 炮塔元素、新融合彩蛋(玩法层 v2)。
- 看广告、账号、云存档。
- 迁移 Cocos/Laya(只换 `src/phaser`,逻辑复用)。
- 小游戏平台原生 API(抖音/微信的震动、音频、分享)——本阶段用 Web API,迁移时再接平台 API。

---

## 2. 架构核心:表现事件总线

### 2.1 问题
现在融合的链式/AoE 在 `executeFusion` 里**瞬间算完即丢**,渲染层不知道「电跳了哪几只、爆炸在哪」。要做对特效,逻辑层必须**吐出「这一帧发生了什么」**。

### 2.2 方案
- `src/game` 维护一个**当帧表现事件队列** `world.events: PresentationEvent[]`。各 System 在产生可感知的事件时 push(纯数据,零渲染依赖)。
- `snapshot()` 把事件只读带出;渲染层每帧读取并消费,然后逻辑层在下一个 `update` 开头 **清空**队列(每帧一批,不积压)。
- 渲染层有一张**事件 → 表现**映射表:每个事件类型对应 一组 {粒子/图形特效, 音效, 屏震强度, 闪光, 震动}。这是唯一的 juice 接线点。
- **`src/game` 仍零 Phaser 依赖**:它只生产语义事件数据,完全不知道有没有声音/画面。可单测「事件是否正确产生」。

### 2.3 事件类型（首版）
```
type PresentationEvent =
  | { kind: 'turret_fire'; element: Element; x; y; targetX; targetY }
  | { kind: 'enemy_hit'; element: Element; x; y; lethal: boolean }
  | { kind: 'enemy_slowed'; x; y }
  | { kind: 'aoe_blast'; x; y; radius }
  | { kind: 'chain_arc'; segments: Array<{x1;y1;x2;y2}> }
  | { kind: 'fusion_fired'; visual: SkillType; x; y }
  | { kind: 'chain_begin' } | { kind: 'chain_release'; power: number }
  | { kind: 'core_damaged'; amount: number } | { kind: 'shield_absorb' }
  | { kind: 'turret_overloaded'; x; y } | { kind: 'recruit'; x; y }
  | { kind: 'wave_clear'; wave } | { kind: 'victory' } | { kind: 'defeat' }
```
(`Element = 'fire' | 'lightning' | 'frost'`。具体字段实现时再收敛,此处定方向。)

### 2.4 子弹时刻进出强化
- `chain_begin`(按下):入场 —— 轻微降饱和/暗角、UI 提示、低沉「咚」、世界变慢(已有 timeScale)。
- `chain_release`(松手):出场爽点 —— 时间回弹 + 全屏闪白 + 屏震(强度随 `power`=参与炮塔数/伤害) + 顿帧几十 ms + 轰鸣。

---

## 3. 工作流分解（4 个子计划,建议顺序）

### 2a · 角色与场景美术（视觉身份）
- `BootScene` 预加载 Kenney 贴图(rabbit/moose/penguin/frog/chick/hippo …)。
- **尺寸归一化**:每只动物一个缩放系数,统一「体型档」(消除驼鹿带角偏大)。系数表集中维护。
- **可替换渲染映射**:`type → 贴图 key + 缩放` 一处定义(换 AI 立绘只改这里)。
- 核心画成「洞/巢穴」(深色径向渐变 + 青绿描边)。
- 炮台状态:过载=贴图 + 元素色光晕;冷却=灰度 + 倒计时弧;受击=挤压/闪白。
- 敌人:三种动物贴图 + 血条;被减速时泛蓝。

### 2b · 战斗/技能特效 + 事件总线（打击感骨架）
- 落地 §2 的事件总线(`world.events` + snapshot 带出 + 每帧清空)。
- 各 System 在对应时机 push 事件(替代/补充现有即时结算)。
- 基础攻击分元素画:🔥 拖尾火球 + 命中小爆点;⚡ 瞬发锯齿电束 + 命中向相邻目标连电弧;❄️ 冰晶弹 + 命中霜花。
- 大招按融合结果画:爆炸冲击波环 / 多段连锁电网 / 范围冰封。
- 子弹时刻进出强化(§2.4)。
- 命中顿帧(hitstop)、闪光等通用反馈组件。

### 2c · 音效 / 震动 / 屏幕反馈（听觉 + 体感）
- 接入 **Kenney CC0 音频包**(下载后放入 `public/audio/` 或 `src/assets/audio/`)。
- 事件总线驱动 SFX:开火/命中/暴毙/大招/受伤/招募/通关/失败 各自音效;音量/复用池管理(避免爆音)。
- BGM:CC0 循环,战斗/菜单切换。
- 屏幕震动(摄像机 shake)、顿帧、闪光统一由事件强度驱动。
- **移动端震动**:`navigator.vibrate`(仅移动浏览器支持,桌面是 no-op;iOS Safari 不支持 → best-effort)。小游戏平台原生震动 API 留待迁移期。

### 2d · DOM 界面 + 持久化（界面皮肤）
- **照搬 animal-island 设计**(见 §4):移植 token + 每个组件的 CSS + SVG 图标,转成纯 HTML/CSS 浮层。
- 5 个界面:主菜单(开始战役 / 无尽[未通关锁定] / 最高分)、战斗 HUD(波次 x/12、金币、核心血+护盾条)、商店(沿用三选一,套动森卡片皮)、暂停、结算(胜利/失败 + 统计 + 重试/菜单)。
- localStorage 持久化:`db_endless_unlocked / db_best_endless_wave / db_best_endless_kills / db_last_play_ts`;读写封装在 `src/phaser`,`src/game` 仅收发数据。
- 无尽入口接 `world.setMode('endless')`。

> 顺序理由:2a 给视觉身份(独立);2b 搭事件总线(2c 依赖它);2c 挂音效/震动到总线;2d 界面相对独立,可与 2a/2b 并行或最后做。

---

## 4. animal-island 复用策略（不造轮子）

**事实**:该库是 Taro+React / 微信原生,**不能直接 import 到本 Vite+Phaser 工程**。
**复用的是它的设计本体**,机械搬运、非重写:
1. **设计 token**(`packages/core`):配色、间距、圆角、阴影 → 抽成一份 CSS 变量 / `src/styles/animal-island.css`。
2. **每个组件的 CSS + DOM 结构**(`packages/taro-ui` 各组件):Button/Card/Modal/Icon/Switch/Title/Divider 等 → 转成等价的语义化 `<div class="ai-...">` + 同名样式。JSX→HTML 是近乎机械的转写。
3. **SVG 图标**(11 个)直接作为静态资源用。
4. `rpx` → `px`(本工程是固定竖屏画布,不需要跨端缩放单位)。
- **不引入 React/Taro 运行时**;UI 是覆盖在 canvas 上的轻量 DOM 浮层,原生事件绑定。
- 产出:`src/phaser/ui/`(浮层逻辑)+ `src/styles/animal-island.css`(搬来的皮肤)。

---

## 5. 架构边界守护
- `src/game` 继续**零 Phaser/零 DOM/零音频依赖**:只新增 `events` 数据与「产生事件」的纯逻辑(可单测)。
- 一切 VFX/SFX/震动/DOM 在 `src/phaser` 与新增 `src/styles`、音频资源目录。
- 路径别名改动仍需 tsconfig/vite/vitest 三处同步。
- `WorldData`/`GameSnapshot` 增 `events` 字段时两处同步。
- 这条边界保证:将来迁 Cocos/Laya 时,事件总线语义可复用,只重写「事件→平台表现」的映射。

---

## 6. 测试策略
- **可单测(`src/game`)**:各 System 在正确时机产生正确的表现事件(如 大招命中 N 个敌人 → 产生 1 个 `aoe_blast` + 若干 `enemy_hit`;松手 → `chain_release`)。snapshot 带出 events、`update` 开头清空。
- **不单测(`src/phaser`/UI/音频)**:靠手动验收。门禁仍是 `tsc --noEmit` 零报错 + `npm test` 全绿 + `npm run build` 成功。

---

## 7. 外部依赖与待办
- ⏳ **下载 Kenney CC0 音频包**(如 Interface/Impact/RPG Audio + 一段 CC0 BGM)放入项目 —— 像当初 animal-pack 一样,这是 2c 的前置素材依赖。
- 实现期确认:震动只做 Web `navigator.vibrate`(移动 best-effort),桌面无感属正常。
- 实现期细化:事件类型字段、事件→表现映射表的具体数值(强度/时长)留一轮调参。

---

## 8. 子计划产出清单（写计划时逐个落地）
- `2a-art-and-scene.md` —— Kenney 贴图接入、归一化、渲染映射、洞、状态表现
- `2b-combat-vfx-and-event-bus.md` —— 事件总线 + 各元素攻击/命中/大招特效 + 子弹时刻强化 + 顿帧
- `2c-audio-and-feedback.md` —— Kenney 音频接入、事件驱动 SFX/BGM、屏震、震动
- `2d-dom-ui-and-persistence.md` —— animal-island 皮肤移植、5 界面、localStorage、无尽入口
