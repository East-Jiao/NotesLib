# 多线程与Job系统

现代引擎 = "把一帧拆给所有核心"。Job System 是引擎岗位面试出镜率最高的系统设计题。

## 为什么不用裸 std::thread

- 线程创建销毁贵 → **线程池常驻**（每核一线程，避免频繁调度）
- 直接给任务配线程 → 并发数失控、同步复杂
- 引擎需要的是：**任意拆小任务 + 自动负载均衡 + 声明依赖**——即 Job System

## Job System 核心概念

```cpp
// Job = 可执行单元 + 依赖声明
JobHandle MoveJob = Jobs::ParallelFor("Move", entities.size(),
    [](uint32_t i, float dt) {
        positions[i] += velocities[i] * dt;      // 每个实体独立，天然可并行
    }, SplitChunk(64), dt);

JobHandle CollisionJob = Jobs::Schedule("Collision", [dt]{
    BroadPhase(); NarrowPhase(); Solve();
}, DependsOn(MoveJob));                          // 显式依赖：物理等移动完成

Jobs::Run();        // 主线程也参与执行任务（work stealing），帧末等待全部完成
```

三大要素：

1. **任务队列 + 工作窃取（Work Stealing）**：每核一个队列，闲队列从忙队列尾偷任务——负载均衡的关键
2. **依赖图（DAG）**：Job 声明"等谁"，调度器只跑就绪任务——把同步写进结构而不是锁
3. **并行原语**：`ParallelFor`（数据并行主力）、普通 Schedule、Fence/Counter（计数器归零唤醒）

## 引擎一帧的任务图（典型）

![[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/Image/一帧任务图.png|500]]

```
输入 ──► 游戏逻辑 ──► 动画更新 ──► 物理步进 ──► 场景提交 ──► 渲染命令录制 ──► 提交GPU
             │            │                          │
             └─ UI 布局   └─ 混合/IK                    └─ 剔除(并行) / 阴影 / 剔除后排序
音频混音、网络收发、流式加载 IO：独立长任务，与其他并行
```

- **帧间流水线**：GPU 渲第 N-1 帧时 CPU 逻辑第 N 帧——注意**三重缓冲下的数据竞态**：渲染读第 N-1 帧数据时逻辑在写第 N 帧 → 需要**双缓冲**（游戏状态镜像两份交替写读，见 [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/渲染架构与帧流程|渲染架构与帧流程]]）

## 数据竞争与安全设计（笔试最爱）

| 手段 | 说明 |
|---|---|
| 读写声明 | Job 声明读/写哪些组件（ECS），调度器保证不并行冲突（[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/ECS与组件模式\|ECS与组件模式]]） |
| 双缓冲 | 写副本，帧末交换（动画姿态、粒子） |
| 命令缓冲 | 并行阶段只"记录动作"，单线程或原子队列统一执行（渲染命令、结构性变更） |
| 原子/无锁队列 | MPSC 任务队列：`push` 原子链表 + `pop` CAS |
| 线程局部存储 | 每线程分配器/随机数（避免锁全局堆） |

```cpp
// 无锁 MPSC 队列骨架（面试手写高频）
struct Task { virtual void Execute() = 0; Task* next; };
std::atomic<Task*> m_head{nullptr};

void Push(Task* t) {
    Task* old = m_head.load(std::memory_order_relaxed);
    do { t->next = old; }
    while (!m_head.compare_exchange_weak(old, t, std::memory_order_release));
}
```

- `memory_order` 最低限度：acquire/release 配对足够；relaxed 只用于纯计数
- **死锁来源**：Job 内同步等待另一个未完成 Job → 嵌套等待要用"让出执行"（当前线程帮跑其他任务，即 run-until-complete 语义）

## SIMD 与缓存（单核也要压榨）

- 数据布局 SoA 让 SIMD 自然对齐（4 float 一批，SSE；8 float，AVX）——见 [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/引擎数学库|引擎数学库]]
- 任务分块（chunk 64~256 个元素）：平衡窃取粒度与缓存局部性

## 面试高频

- 描述 Job System 三要素；工作窃取为什么从队尾偷？（队头是老任务缓存热；队尾是新分块，窃取大块减少往返）
- 双缓冲解决什么问题？举例。（渲染线程读 N-1、逻辑写 N；动画姿态/粒子池）
- 并行遍历中怎么处理"结构性修改"（增删组件/对象）？（命令缓冲 + 帧末统一执行）
- 主线程等待 Job 完成时浪费了吗？（没有——主线程参与窃取执行，Run 阻塞 = 边等边干）
- 一个 Job 等自己 = 死锁；Job A 等 B、B 等 A = 死锁——调度器怎么防？（依赖图建环检测/拒绝循环依赖 API 层面杜绝）

## 延伸

- 渲染命令并行录制：[[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/多线程渲染|多线程渲染]]（渲染管线）
- ECS 读写集合：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/ECS与组件模式|ECS与组件模式]]
