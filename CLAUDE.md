# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目定位

连线塔防肉鸽小游戏（draw and blast）。**目标不是一次性 demo，而是一个可持续迭代、最终迁移到小游戏平台（抖音/微信）的产品**。当前代码处于「Demo 验证核心手感」阶段，但架构已为后续的成长系统、防御流、放置流、引擎迁移预留接口。

完整设计稿见 [README.md](README.md)——它是产品需求的权威来源，区分了「Demo 包含」与「后续迭代」。改动玩法前先对照 README 确认属于哪个阶段。

## 常用命令

```bash
npm run dev          # Vite 开发服务器（热更新）
npm run build        # tsc 类型检查 + vite 单文件构建 → dist/index.html
npm run preview      # 预览构建产物
npm test             # vitest run，跑全部单元测试
npm run test:watch   # vitest watch 模式
npx vitest run tests/game/systems/ChainSystem.test.ts   # 跑单个测试文件
npx tsc --noEmit     # 仅类型检查（CI 门禁，必须零报错）
```

构建产物是**单文件 HTML**（`vite-plugin-singlefile` 把 JS/CSS 全内联进 `dist/index.html`），便于直接丢到浏览器或小游戏平台验证，无需服务器。

> `animal-island-ui-taro-port-main/` 是一个**独立的、不相关的**第三方 Taro 组件库（动森风 UI，CC BY-NC，禁止商用），仅作为 UI 美术参考存放于此。它有自己的 `package.json` 和工具链，**不属于本游戏的构建**，不要把它的依赖或命令混进游戏工程。

## 架构核心

### 引擎无关的分层（最重要的约束）

代码严格分两层，**纯逻辑层不得 import Phaser**：

- `src/game/`——纯 TypeScript 游戏逻辑，零引擎依赖。可在 Node（vitest）下独立运行与测试。
- `src/phaser/` + `src/main.ts`——Phaser 渲染/输入适配层，唯一允许 `import Phaser` 的地方。

这条边界是为了「玩法跑通后迁移到 Cocos/Laya」的路线服务的：迁移时只换 `src/phaser/`，`src/game/` 原样复用。**新增任何游戏逻辑都应放进 `src/game/`，渲染层只读取快照并绘制。**

### System Registry 模式

数据流向：`World` 持有全部状态 → 各 `System` 在 `World.update()` 中按序被调度 → 渲染层通过 `snapshot()` 只读读取。

- [`World`](src/game/World.ts) 实现 `WorldData`，是唯一的数据所有者，并在 `update(deltaMs)` 里依次调用各 System。**System 的调用顺序有副作用含义**（如先 `waveManager` 生成敌人、再 `combatSystem` 处理攻击/碰撞/清理），调整顺序前要想清楚。
- System（`src/game/systems/`）只接收 `WorldData` **接口**而非 `World` **类**，以避免循环依赖。新建 System 照此模式：构造函数收 `WorldData`，导出 `update(deltaMs)`。
- 实体（`src/game/entities/`）是**贫血数据 + 纯函数**：`createX()` / `updateX()` / 查询函数，不持有行为类。System 编排这些纯函数。

### WorldData vs GameSnapshot（可变 vs 只读）

- System 拿到的是可变的 [`WorldData`](src/game/types/world.ts)，可直接改数组和字段。
- 渲染层拿到的是 `World.snapshot()` 返回的 [`GameSnapshot`](src/game/types/world.ts)——全字段 `Readonly`，**在编译期阻止渲染层误改游戏状态**。给渲染层加新数据时，两个接口都要同步加字段。

### 子弹时刻（timeScale）——手感灵魂，勿破坏

全局 `world.timeScale`（正常 `1`，连线时 `0.15`，见 [constants.ts](src/game/constants.ts)）。**所有逐帧世界运动的位移都必须乘 `timeScale`**：

```
位移 = 速度 × (deltaMs / 1000) × timeScale
```

见 `updateBullet` / `updateEnemy`。**唯一不乘 timeScale 的是玩家连线输入**（InputHandler 直接响应指针）——这正是「世界慢下来、手是正常速度」的体验来源。新增任何会动的东西（粒子、新弹种、敌人特殊移动）都要遵守这条，否则慢动作期间会穿帮。

### 连线生命周期

`pointerdown → beginChain()`（进入子弹时刻、清空链）→ 拖动 `addToChain(turretId)`（只接受 `overloaded` 炮塔）→ `pointerup → releaseChain()`（恢复时间、按炮塔类型组合算 `resolveFusion` → `executeFusion` 发招 → 参与炮塔进入冷却）。逻辑全在 [`ChainSystem`](src/game/systems/ChainSystem.ts)，输入采集在 [`InputHandler`](src/phaser/input/InputHandler.ts)，二者解耦——所以 `IdleSystem` 的「自动连线」能复用 ChainSystem 而不碰输入层。

### 融合规则

[`FusionRules.resolveFusion`](src/game/systems/FusionRules.ts) 根据链中火兔/闪电鹿的**数量配比**返回 `FusionResult`（纯火=AOE，纯电=链式，混合=过载电爆）。新增炮塔种类或融合组合时，这里是单一改动点；伤害/半径/跳数常量集中在 [constants.ts](src/game/constants.ts) 的 `SKILL_BASE_DAMAGE` 等。

## 测试约定

- 测试只覆盖 `src/game/` 纯逻辑层（`environment: 'node'`，不加载 Phaser）。`src/phaser/` 不写单测。
- [`tests/helpers.ts`](tests/helpers.ts) 的 `makeTestWorld()` 构造一个**纯 `WorldData` 字面量**（不是 `World` 实例），所以可以单独实例化某个 System 测试，绕开 `World` 构造时的默认布阵和开波。`makeEnemy/makeBullet/makeTurret` 用 `Partial` 覆盖造测试数据。
- 这是 TDD 项目：[`docs/superpowers/`](docs/superpowers/) 下有按 task 拆分、含失败测试在先的实现计划。改造大模块时遵循同样的「先红后绿」节奏。

## 路径别名（三处必须同步）

`@game/*` → `src/game/*`，`@phaser/*` → `src/phaser/*`。定义在 [tsconfig.json](tsconfig.json)、[vite.config.ts](vite.config.ts)、[vitest.config.ts](vitest.config.ts) **三个文件**里，改别名要三处一起改，否则测试或构建会断。

TypeScript 为 `strict` 且开启 `noUnusedLocals`/`noUnusedParameters`——预留但未用的参数用 `_` 前缀（见 `DeploySystem.canDeploy(_type, ...)`）。

## 当前实现与设计稿的差距（接着做时优先看这里）

以下是「数据结构/接口已预留，但行为尚未接线」的部分。它们不是 bug，是 Demo 阶段刻意留的扩展点；要把项目从 demo 推向完整产品，多半从填这些坑开始：

- **敌人不移动**：`updateEnemy()` 已实现但**当前没有任何 System 调用它**，敌人会停在出生点。接线点应在 `CombatSystem`（或新建 MovementSystem）的 `update` 里，记得乘 `timeScale`，并让 `slowFields` 在此生效（`SLOW_FIELD_FACTOR` 目前也未被使用）。
- **防御流升级未生效**：`CoreShield / WallBarrier / SlowField / Thorns` 在 [`GrowthSystem`](src/game/systems/GrowthSystem.ts) 的商店里可购买、`PlayerBuild.upgrades` 会记等级，但没有 System 据此往 `world.barriers/slowFields` 填充实体或改核心结算。`healCore()` 同理已写未用。
- **放置流部分接线**：`IdleSystem` 的自动连线、自动技能、待机金币已工作；但 `OFFLINE_COIN_CAP_SEC`（离线收益上限）尚未实现。
- **DeploySystem.update 是占位**：部署/能量恢复的资源模型待成长系统阶段确定（见 README §8 开放问题）。

修复这类「设计稿写了、代码留了接口」的功能时，把行为加进对应 System，并补 `tests/game/systems/` 下的单测。
