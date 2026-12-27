# GPU架构与SIMT

把 NVIDIA 的 SM 掰开看：warp 调度、执行单元、缓存层次——写高性能 compute 的前提。

## NVIDIA GPU 的层级结构

```
GPU
 └─ GPC（图形处理集群）×N
     └─ SM（流式多处理器）×M        ← 计算的基本单位
         ├─ Warp 调度器 ×4（每周期发射指令给 warp）
         ├─ FP32/INT32/张量核心 ×128（分区分区处理）
         ├─ 寄存器堆（256KB/SM，被所有 resident 线程分摊）
         ├─ 共享内存/L1（128~228KB 可配置拆分）
         └─ 纹理/常量缓存
显存：GDDR6X/HBM，由 L2 缓存（数 MB~数十 MB）桥接
```

## SIMT 执行模型（核心考点）

```
线程（thread）：最小执行单元，有自己的寄存器
warp：32 线程的锁步小组——同一指令、不同数据（各线程有自己的寄存器值）
block：线程块，调度到一个 SM 上（内部可通过共享内存协作+同步）
grid：所有 block 的集合，对应一次 kernel 发射
```

### 分支发散（Divergence）——SIMT 的原罪

```
if (threadIdx.x % 2) { A } else { B }
warp 内一半走 A 一半走 B → 硬件掩码串行执行两段（两者都执行，各自屏蔽一半）
最坏情况：分支把 warp 拆得越散越慢 → "数据并行代码不要 per-thread 分支"
消除技巧：排序数据让同 warp 走同分支；用算术替代分支（max/min/select）
```

### 延迟隐藏（Latency Hiding）

```
GPU 无乱序执行/深分支预测——靠"换线程"隐藏访存延迟：
  SM 上驻留多个 warp，一个 warp 等内存时调度器立刻切到另一个
占用率（Occupancy）= 驻留 warp 数 / 最大 warp 数
  受限因素：寄存器用量（每线程越多 → 驻留线程越少）、共享内存用量、block 大小
  但占用率高 ≠ 快：指令级并行（ILP）充分的低占用 kernel 也能打满带宽——面试辩证点
```

## NVIDIA 架构演进（简历谈资）

| 架构 | 年代 | 关键点 |
|---|---|---|
| Fermi/Kepler | 2010-2013 | 现代 GPU 计算雏形 |
| Pascal | 2016 | NVLink、FP16 |
| **Volta/Turing** | 2017-2018 | **独立线程调度（Volta：warp 内分支不再全串行）**、Tensor Core、RT Core |
| Ampere | 2020 | 三代 Tensor、稀疏加速 |
| **Hopper/Blackwell** | 2022-2024 | HBM3、线程块簇、DPX 指令、Transformer Engine |

- Turing 的 mesh shader、DLSS 也是同代产物——图形与计算融合的里程碑

## 缓存层次与一致性

```
寄存器（每线程私有，最快）
→ 共享内存/L1（block 内共享，SM 私有）
→ L2（全 GPU 共享，跨 SM 一致点）
→ 显存（GDDR/HBM）
CPU 侧的 L3 大缓存在 GPU 上没有对应物——GPU 用"大寄存器堆+共享内存"手工管理数据复用
```

## 面试高频

- warp 是什么？分支发散怎么产生、怎么优化？
- 占用率是什么？受什么限制？占用率高就快吗？（寄存器/共享内存/block 大小；不一定，ILP 也重要）
- GPU 怎么隐藏内存延迟？（多 warp 切换 vs CPU 的乱序+缓存）
- Volta 的独立线程调度改变了什么？（warp 内分支可真正独立分叉收敛）
- 共享内存和 L1 的关系？（同一块物理 SRAM 可配置拆分）

## 延伸

- 内存访问优化：[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/异构计算/GPU内存层次与优化|GPU内存层次与优化]]
- 编程模型：[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/异构计算/CUDA编程模型|CUDA编程模型]]
