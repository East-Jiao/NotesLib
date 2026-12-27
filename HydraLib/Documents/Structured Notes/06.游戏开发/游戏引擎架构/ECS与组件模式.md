# ECS与组件模式

组织"游戏对象"的两种主流架构：**GameObject-Component（GoC）** 与 **ECS（Entity-Component-System）**。引擎岗位笔试爱考后者。

## GameObject-Component（Unity 经典）

```
GameObject（容器，Transform 除外无逻辑）
 ├─ MeshRenderer
 ├─ Rigidbody
 └─ 自定义脚本组件（Update/OnCollisionEnter...）
```

- 组件互相**通过 GameObject 找彼此**（GetComponent），本质是"挂了接口的对象"
- 问题：组件间强引用（Spider 在 Transform 上）、Update 分散导致缓存不友好、难并行

## ECS（Entity-Component-System）

三大角色，**严格分工**：

| 角色 | 是什么 | 有什么 |
|---|---|---|
| Entity | 轻量 ID（u32 句柄） | 什么都没有 |
| Component | 纯数据结构体（POD） | Position、Velocity、Health… |
| System | 纯逻辑函数 | 遍历"拥有某组组件"的实体并处理 |

```cpp
struct Position { float x, y; };
struct Velocity { float dx, dy; };

void MovementSystem(float dt) {              // 只写逻辑
    for (auto [pos, vel] : registry.view<Position, Velocity>()) {
        pos.x += vel.dx * dt;
        pos.y += vel.dy * dt;
    }
}
```

## 为什么 ECS 快：数据导向设计（DOD）

- 组件按**类型连续存储**（struct of arrays）：`view<Position, Velocity>` 遍历的是两段连续内存
- CPU 缓存行 64B：连续遍历时预取命中率高；GoC 里对象散布在堆上，每次 GetComponent 都可能 cache miss
- System 之间**天然无共享状态** → 无锁并行（每个 System 声明读/写哪些组件，调度器按读写集合排期）

```cpp
// EnTT 风格：组件池 + 稀疏集
entt::registry reg;
auto e = reg.create();
reg.emplace<Position>(e, 0.f, 0.f);
reg.emplace<Velocity>(e, 1.f, 2.f);
```

- 原型（Archetype）实现：同组件组合的实体放在同一个 chunk（UE Mass、Unity DOTS 即此路线）
- 增删组件 = 换 archetype（拷贝数据），查询 = 遍历 archetype 列表

## 对比总结（面试背诵版）

| | GoC | ECS |
|---|---|---|
| 组织方式 | 对象为中心 | 数据为中心 |
| 内存布局 | 分散（指针网络） | 连续（SoA/Archetype） |
| 并行 | 难（组件互引） | 易（读写集合声明） |
| 逻辑复用 | 继承/组件 | System 组合 |
| 适合 | 玩法快速迭代 | 大量实体（粒子/兵海/SLG） |

## 引擎落地

- Unity：经典 GoC + **DOTS**（ECS + Job System + Burst 编译）
- UE：Actor-Component 为主 + **Mass Entity**（大规模人群）+ Chaos
- 自研引擎：EnTT（C++ 最流行 ECS 库）、Flecs
- 实际项目常**混用**：玩法对象用 GoC，高频数据（投射物、寻路单元）下沉 ECS

## 面试高频

- ECS 三大角色各是什么？为什么性能好？（数据连续 + 逻辑无状态 + 并行友好）
- Archetype 和 SparseSet 两种存储的取舍？（原型利于整体遍历，稀疏集利于单组件随机访问与增删）
- 事件驱动 vs 每帧轮询在 ECS 里怎么选？（System 内轮询天然并行，跨 System 用 CommandBuffer 延迟结构性变更——**遍历中不能增删组件**）

## 延伸

- 更新调度：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/多线程与Job系统|多线程与Job系统]]
- 组件与引擎对象的生命周期：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/对象生命周期与内存管理|对象生命周期与内存管理]]
