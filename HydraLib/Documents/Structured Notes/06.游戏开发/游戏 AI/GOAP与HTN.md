# GOAP与HTN

目标驱动规划：给 AI 一个目标，它自己找一条可行的动作链——自主感的来源（F.E.A.R. 的传奇方案）。

## GOAP（Goal-Oriented Action Planning）

```
世界观：世界状态 = 布尔/枚举键值集合 { weaponEquipped:true, enemyVisible:false, ... }
动作（Action）= 前置条件 Precondition + 效果 Effect + 成本 Cost
  Action「装备武器」：前置 { hasWeapon:true } → 效果 { weaponEquipped:true }
  Action「射击」：    前置 { weaponEquipped:true, enemyVisible:true } → 效果 { enemyDead:true }
目标 = 期望的世界状态 { enemyDead:true }
规划：从目标反向搜索（A*/BFS on 效果匹配前置）→ 动作链 [找武器, 装备, 接敌, 射击]
```

```cpp
// 规划器核心循环（贪心/A* 反向）
Plan PlanGoal(const WorldState& goal, const WorldState& current, const vector<Action>& actions) {
    open list 按 (剩余差距 + 已付成本) 排序
    取最接近满足 goal 的动作 → 把它的 Precondition 变成新的子目标 → 递归
    直到子目标被当前世界状态满足 → 链即计划
}
```

- **运行时重规划**：世界变了（武器没了）→ 计划作废 → 重新规划。AI 表现出"变通"，其实只是诚实地跟着状态走
- 成本设计让 AI 有"性格"：胆小的 AI 逃跑动作成本极低——同一套系统不同性格

## HTN（Hierarchical Task Network，层级任务网络）

```
与 GOAP 的本质区别：动作是"分层"的
  复合任务（Compound Task）：有多个"方法（Method）"，每个方法 = 条件 + 子任务列表
  原子任务（Primitive Task）：可执行动作 + 前置/效果
规划 = 自顶向下分解：第一个条件满足的 Method 展开成子任务，递归到全原子
```

| | GOAP | HTN |
|---|---|---|
| 搜索 | 反向/前向搜索（可找到意外解法） | 预定义分解路径（设计师可控） |
| 确定性 | 可能给出"聪明但怪"的计划 | 计划总是设计过的 |
| 成本 | 搜索开销 | 分解快、内存结构清晰 |
| 使用者 | F.E.A.R.、泰坦陨落（部分） | Horizon 系、UE 社区方案 |

- 检索资料共识：**要"惊喜"用 GOAP，要"可控"用 HTN**；两者都比行为树难调（UWA 文章观点：设计难度高一个档）

## 混合架构（工业落地的真实形态）

```
决策层（低频）：HTN/GOAP 规划出"意图"（如：包抄左侧）
执行层（高频）：行为树/简单 FSM 执行意图的原子动作
反应层（事件）：紧急打断（被击中 → 直接进受击/逃跑）
三层各用其长：规划的全局性 + 行为树的实时反应 + 事件的确定性打断
```

- 规划不能每帧做：世界状态哈希变化才重规划 + 规划结果缓存 + 规划预算（跨帧分步，见 [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏 AI/游戏AI总览|游戏AI总览]] 预算制）

## 面试高频

- GOAP 三要素？规划怎么搜的？（前置/效果/成本；从目标反向匹配前置的 A*）
- GOAP 和 HTN 谁更可控？为什么？（HTN：分解路径预定义；GOAP 搜索可能出意外解）
- 行为树和 GOAP 怎么混用？（规划层出意图、行为树执行、事件层打断——说出分层理由）
- 重规划的时机与成本控制？（状态哈希变化触发 + 缓存 + 预算）

## 延伸

- 执行层主力：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏 AI/状态机与行为树|状态机与行为树]]
- 寻路是规划的地理部分：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏 AI/寻路与导航网格|寻路与导航网格]]
