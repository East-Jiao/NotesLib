# 帧同步与GPU同步

CPU 提交命令、GPU 异步执行——两者像两条流水线，**同步原语**决定谁等谁、等多久。

## 异步本质与帧流水线

![[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/Image/CPU-GPU帧流水线.png|500]]

```
CPU:  录制帧N ──提交──► 录制帧N+1 ──► 录制帧N+2
GPU:              执行帧N-1 ──► 执行帧N   ──► 执行帧N+1
      ▲ CPU 永远比 GPU 超前 1~2 帧（in-flight frames）
```

- **Frames in Flight**：GPU 还没执行完的已提交帧数。超过它 CPU 必须等待 → 资源按帧数**轮转 N 份**
- 一切"每帧更新的资源"（常量/动态顶点/描述符堆）都要 N 帧副本——这是新人最常犯的竞争错误（见 [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/常量与资源绑定|常量与资源绑定]]）

## Fence / Semaphore / Barrier

| 原语 | 同步对象 | 用途 |
|---|---|---|
| **Fence（.timeline semaphore）** | CPU ↔ GPU | 提交时信号、CPU 等待某帧执行完 → 回收该帧资源 |
| Semaphore | GPU 内部 队列↔队列 | 图形队列画完 → 呈现队列拿去显示（Present 依赖） |
| Barrier/Transition | GPU 命令间 | 单队列内资源状态转换（写完再读） |
| Event / Query | 细粒度 | GPU 内条件、计时 |

```cpp
// 帧轮转骨架（手写题）
FrameContext& ctx = frames[frameIndex % FRAME_COUNT];   // N 帧轮转
ctx.fence.Wait();              // 等 GPU 执行完"N 帧前提交的这组命令"
ctx.cmdAllocator.Reset();      // 现在才能复用这帧的命令内存/常量 ring
RecordFrame(ctx);              // 重新录制
queue.Submit(ctx.cmdList, &ctx.fence);
```

- **等待策略**：帧尾统一等（简单）vs 按需等（哪个资源还没好等哪个，更平滑）
- 检查而非等待：`fence.completed()` 判断跳过复用（比如上传堆提前退休）

## 帧率控制与呈现

```
Present(swapchain, vsync)：
  V-Sync 开：Present 阻塞到垂直回扫 → 无撕裂，+1 帧延迟，帧率锁 60
  V-Sync 关：立即翻页 → 可能撕裂（上残影下新帧）
  Mailbox 模式：总是替换最新 → 低延迟无撕裂（耗电高）
三缓冲：swapchain 3 张 → CPU 可多跑一帧，吞吐↑ 延迟↑
```

- **帧尖峰与流水线空洞**：CPU 提交晚 → GPU 饥饿（帧内空档）；GPU 慢 → CPU 被 fence 卡住。Profiling 里看 CPU/GPU 时间轴错位（见 [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/调试与性能分析|调试与性能分析]]）
- 帧率稳定手段：动态分辨率（GPU 反馈）、逻辑分帧（重任务摊帧）、渲染预算制（见 [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/渲染架构与帧流程|实时渲染架构]]）

## 跨队列并行

```
compute 队列（SSAO/光表构建）与 graphics 队列并行：
  两个 CmdList 并行执行 → semaphore 同步依赖（compute 输出 → graphics 读）
收益：GPU 内不同引擎单元（ROP/SIMD）利用更满
代价：同步复杂 + 某些架构切换队列开销大（移动端慎用）
```

## 面试高频

- 为什么要 N 帧轮转？N 取多少？资源和命令哪些要复制 N 份？（GPU 滞后；2~3；CmdList/常量 ring/描述符堆/上传堆）
- Fence 和 Semaphore 的区别？（CPU-GPU vs 队列-队列）
- 撕裂怎么产生？三种 Present 模式取舍？（立即翻页；同步/吞吐/延迟三角）
- 画面卡顿但平均帧率正常，怎么查？（1% low 帧分析、流水线空洞、fence 等待、加载尖峰）

## 延伸

- ring buffer 实践：[[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/常量与资源绑定|常量与资源绑定]]
- 帧编排上游：[[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/渲染架构与帧流程|渲染架构与帧流程]]
