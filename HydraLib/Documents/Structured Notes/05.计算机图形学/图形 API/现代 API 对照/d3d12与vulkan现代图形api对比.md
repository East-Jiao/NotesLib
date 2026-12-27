# D3D12 与 Vulkan 现代图形API对比

> 难度：★4 · 前置：[[HydraLib/Documents/Structured Notes/05.计算机图形学/图形 API/学习导航|图形API与管线]] · 参考：Microsoft DirectX-Specs、Vulkan Specification、Vulkan-Tutorial

## 为什么要「现代 API」

OpenGL/D3D11 时代驱动帮你做大量状态管理（对象生命周期、内存放置、同步），方便但不可预测。D3D12/Vulkan/Metal 把这些控制权交还给引擎：**更少的 CPU 开销、更可预测的帧时间**，代价是样板代码量翻 3-5 倍。

## 核心对象模型对比

| 概念 | D3D12 | Vulkan | 职责 |
|---|---|---|---|
| 逻辑设备 | ID3D12Device | VkDevice | GPU 抽象入口 |
| 命令录制 | CommandAllocator+List | CommandPool+Buffer | 每帧每线程录命令 |
| 内存 | ID3D12Heap/PlacedResource | VkMemory(手动bind) | 显存/主存分配 |
| 同步 | Fence/Barrier | Semaphore/Fence/Barrier | GPU-CPU 与 GPU 内同步 |
| 管线状态 | PSO（编译期固化） | VkPipeline | 状态不可变对象 |
| 描述符 | DescriptorHeap | DescriptorSet+Pool | 资源绑定视图 |

**最大设计差异**：Vulkan 的 descriptor set 是「模板复用」，D3D12 的 descriptor heap 是「句柄数组」；Vulkan renderpass 显式声明附件依赖，D3D12 没有 renderpass 概念（靠 barrier 手工表达）。

## 同步地狱与最佳实践

- **Barrier 粒度**：TransitionBarrier 要尽量合并（批量资源同状态转换一次提交）；src/dst 阶段声明过宽会损失并行
- **Frame in flight**：CPU 录第 N+2 帧时 GPU 在跑第 N 帧，per-frame 资源必须 3 份（fence 控制回收）
- **自动 vs 显式**：引擎常用「自动 barrier 追踪器」（记录每资源状态推导转换），避免人工标注出错——UE/RHI、bgfx 都这么做

## 引擎抽象层（RHI）

自研引擎通常做 RHI 层屏蔽三 API（见[[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/渲染抽象层RHI|渲染抽象层RHI]]）：接口设计要点是「以现代 API 为最小公倍数」——传统 API 用 wrapper 模拟 barrier/PSO，而不是反过来削平现代 API 的能力。

## 面试叙事点

- 「Draw call 为什么变便宜了？」——PSO 预编译+descriptor 复用+驱动不做错误检查与状态跟踪
- 「GPU hang 怎么调？」——Debug Layer/Vulkan Validation Layer 定位非法 barrier，RenderDoc 抓帧看事件流

## 相关

[[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/渲染抽象层RHI|渲染抽象层RHI]] [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/帧同步与GPU同步|帧同步与GPU同步]] [[HydraLib/Documents/Structured Notes/05.计算机图形学/图形 API/现代 API 对照/学习导航|图形API进阶目录]]
