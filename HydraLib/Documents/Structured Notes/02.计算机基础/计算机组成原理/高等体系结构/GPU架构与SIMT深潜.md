# GPU 架构与 SIMT 深潜

> 难度：★★★★☆（★4）
> 前置：[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/高等体系结构/流水线与指令级并行|流水线与指令级并行]]（ILP 思想，本篇是「吞吐型处理器」的对偶）、[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机系统基础/7.高速缓存|高速缓存]]与[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/高等体系结构/多核架构与互连网络|多核架构与互连网络]]（存储带宽的极端形态）
> 参考：NVIDIA《H100 Tensor Core GPU Architecture Whitepaper》 https://resources.nvidia.com/en-us-hopper-architecture/nvidia-h100-tensor-c ；NVIDIA Pascal 白皮书（GP100 PDF） https://www.nvidia.com/content/dam/en-zz/Solutions/Data-Center/pascal-p100-whitepaper.pdf ；NVIDIA 开发者博客《Life of a triangle》 https://developer.nvidia.com/blog/life-of-a-triangle-nvidias-logical-pipeline/ ；CUDA C++ Programming Guide https://docs.nvidia.com/cuda/cuda-c-programming-guide/

## 一、CPU 与 GPU：一对对偶

| 维度 | CPU 核心 | GPU SM |
|---|---|---|
| 设计目标 | 低延迟（单线程快） | 高吞吐（总量大） |
| 每线程资源 | 大缓存、强分支预测、深乱序窗口 | 极少缓存，靠**换线程藏延迟** |
| 并行单位 | 2~16 核 × 2 超线程 | 上万硬件线程槽位 |
| 晶体管去向 | 控制/缓存 | ALU |

两种哲学面对同一个问题「内存很慢」：

- CPU：**预测 + 乱序** 把等待时间填满（[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/高等体系结构/乱序执行与寄存器重命名|乱序执行与寄存器重命名]]）
- GPU：**成千上万线程排队换岗**，一组线程等内存时立刻执行另一组——延迟被「数量」淹没

## 二、SIMT 执行模型

线程组织层级（NVIDIA 术语）：

```plaintext
Grid ──▶ Block（块,分到 SM）──▶ Warp（线程束,32 线程）
                                  └── 同 Warp 内 32 线程锁步（lockstep）执行同一指令
```

- **Warp 是硬件调度的最小单位**：SM 维护多个 warp 槽位，每周期从就绪 warp 里挑一个发射——调度开销极低，切换零成本（寄存器就躺在物理文件里）
- Warp 内 32 通道共享一条指令流 = SIMD 的「软化」：同一条指令驱动 32 个通道各带各的寄存器与 PC
- **占用率（Occupancy）**：SM 上活跃 warp 数 / 硬件上限。够多才能在 memory latency 上盖住；受寄存器/共享内存用量约束

## 三、发散与带宽：SIMT 的两个命门

### 1. 分支发散（Divergence）
同一 warp 走向不同分支时，硬件**串行执行两条路径、屏蔽各自不走的通道**：

```plaintext
if (tid % 2) { A } else { B }     // warp 内一半走 A 一半走 B
实际耗时 = 走 A 的通道数 × A + 走 B 的通道数 × B（两个半速 pass）
```

对策：把「按数据值分支」改写成「按数据组织预分组」（排序、分块、物化成不同缓冲），让 warp 内天然一致——这与 CPU 分支预测的结论殊途同归，但 GPU 没有预测器替你兜底，**组织数据是唯一解**。

### 2. 合并访存（Coalescing）
warp 一次访存请求覆盖 32 个线程的地址：**连续**则硬件合并成尽量少的 32B/128B 事务；跨步大或随机则一个事务只服务一个线程，有效带宽暴跌数十倍。

- SoA + 单位 stride 访问是 GPU 侧的标配；AoS 结构在 GPU 上几乎必然带宽浪费
- 共享内存（on-chip SRAM，warp 间低延迟交换）的 bank 冲突：同 bank 多通道访问被串行化

## 四、图形管线的 SIMT 视角

一张三角形的一生（NVIDIA 官方博客的框架）：

```mermaid
flowchart LR
    IA[Input Assembler 取顶点] --> VS[Vertex Shader 线程束]
    VS --> RS[光栅化 Rasterizer]
    RS --> PS[Pixel/Fragment Shader 线程束]
    PS --> ROP[输出合并 ROP]
    VS & PS -. 驻留 .-> SM[SM 线程槽位池]
```

- 顶点/像素着色器就是临时 warp：单元产出坐标/像素 → 占一个线程槽 → 跑完释放
- **像素四元组（Quad, 2×2）**：导数计算（ddx/ddy）的基本单位；quad 内走不同分支 → 三角形边缘处着色浪费（quad overshading），大量细碎三角形会放大此税
- Early-Z、带宽墙（ROP 与显存）、显存位宽——GPU 的性能画像与 CPU 完全不同：**瓶颈常在带宽而非算力**（rtx 场景尤甚）

## 五、引擎优化关联

- **Compute Shader 与 ECS 的联姻**：物理/粒子/剔除放进 compute，本质是承认「数据并行吞吐」和 CPU 侧的 SoA 是同一件事——GPGPU 的现代形态；DNV：GPU Driven Rendering 把剔除/LOD/绘制调用也搬上 GPU，动机就是把 CPU-GPU 往返从热路径消灭
- **CPU→GPU 传输是显卡的 NUMA**：PCIe 带宽远低于显存带宽——上传/回读要批量化、异步化（类似[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/高等体系结构/多核架构与互连网络|多核架构与互连网络]]的「本地优先」原则）；现代主机/APU 的统一内存把这条边界模糊化，但一致性代价仍在（参照 HSA 的 SVM 理念）
- **材质/着色器的分支纪律**：把 uniform 分支（所有像素同结果）与 dynamic 分支区分开；重材质分支上提到材质桶/PSO 级别，别让每个像素去猜
- **Indirect + Instance**：draw call 数量本身是 CPU 端的「分支税」，GPU 驱动管线用一次 draw 承载万级实例——数量与吞吐的思维转换
- 性能验证：NVIDIA Nsight Graphics（warp 发散、占用率、带宽）、AMD Radeon GPU Profiler（wavefront 视图）——把本篇概念对上计数器

## 相关
- [[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/高等体系结构/多核架构与互连网络|多核架构与互连网络]]——CPU-GPU 互联与统一内存
- [[HydraLib/Documents/Structured Notes/02.计算机基础/计算机系统基础/7.高速缓存|高速缓存]]——带宽与延迟权衡的参照系
- [[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/高等体系结构/流水线与指令级并行|流水线与指令级并行]]——延迟优先 vs 吞吐优先的设计对偶
- [[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/高等体系结构/体系结构对游戏引擎优化的启示|体系结构对游戏引擎优化的启示]]——数据并行的工程总纲
