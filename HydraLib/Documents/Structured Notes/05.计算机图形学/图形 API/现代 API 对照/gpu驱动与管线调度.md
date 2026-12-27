# GPU 驱动与管线调度

> 难度：★4 · 前置：[[HydraLib/Documents/Structured Notes/05.计算机图形学/图形 API/现代 API 对照/d3d12与vulkan现代图形api对比|D3D12与Vulkan现代图形API对比]] · 参考：GPUOpen 博客、NVIDIA Developer、DirectX-Graphics-Samples

## 命令的旅程

```text
引擎录命令 → 运行时校验/翻译 → 驱动(UMD/KMD) → ring buffer → GPU 前端
   CPU侧            API层            OS层          PCIe        命令处理器
```

传统 API 驱动做的事：状态跟踪、shader 编译缓存、资源重命名（GPU-CPU 并发写同步）、批量优化。现代 API 把校验提前到引擎侧，驱动变薄——这就是「draw call 变便宜」的微观解释。

## Preemption 与帧调度

- GPU 优先级队列：鼠标合成器的 flip 要插队，图形队列支持时间片抢占（粒度粗，引擎侧要避免一帧内巨长 compute）
- **Flip model / Mailbox**：交换链模式决定输入延迟与撕裂；窗口化全屏用 flip discard，独立 flip 最快
- 帧率限制：Sleep 粗糙，等 fence + VBlank 对齐才是正确姿势（引擎帧调节器）

## GPU 时间线调试

- **事件查询**：timestamp query 埋在 command list 里，读回毫秒数（注意 GPU 计数器频率换算）
- PIX/NSight/Radeon GPU Profiler 的 capture：看 draw 间隔有没有「CPU bound 缝隙」
- 常见陷阱：Present 后立刻读回数据（需等 2-3 帧）、query 结果跨帧引用造成假同步

## 与引擎帧循环的衔接

帧循环设计（见[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/游戏循环与时间管理|游戏循环与时间管理]]）里的「并行录制」：主线程准备可见列表 → N 个 worker 各录一段 command list（shadow pass / opaque / post）→ 提交线程排序提交。现代 API 才让这套 job 化渲染真正可行。

## 相关

[[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/多线程渲染|多线程渲染]] [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/帧同步与GPU同步|帧同步与GPU同步]] [[HydraLib/Documents/Structured Notes/05.计算机图形学/图形 API/现代 API 对照/学习导航|图形API进阶目录]]
