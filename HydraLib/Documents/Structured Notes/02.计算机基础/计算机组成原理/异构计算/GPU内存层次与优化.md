# GPU内存层次与优化

GPU 程序 90% 的性能优化都在回答一个问题：**下一次访存能不能快一点**。

## 内存层次全景

![[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/异构计算/Image/GPU内存层次.png|470]]

| 层次 | 位置 | 延迟 | 归属 | 用途 |
|---|---|---|---|---|
| 寄存器 | SM 内 | ~1 周期 | 每线程 | 局部变量（编译器分配） |
| 共享内存 | SM 内 SRAM | ~30 周期 | block 内共享 | 手工管理的暂存/复用 |
| L1/纹理缓存 | SM 内 | ~30-40 | SM | 自动缓存全局访问 |
| L2 | 芯片级 | ~200 | 全 GPU | 跨 SM 一致点 |
| 全局显存 | 板载 | 400~600 | 全部 | 大数据 |
| 本地内存 | 显存 | 同上 | 每线程 | 寄存器溢出/大数组（**慢，要避免**） |

- **"本地内存"陷阱**：kernel 里的大数组/被动态索引的变量会溢出到显存——profiler 里的 local memory usage 是红色信号

## 合并访问（Coalescing）——第一性能法则

```
warp 的 32 线程同时访问相邻地址：
  好：thread i 访问 base + i → 硬件合成 1 次 128B 事务（理想）
  坏：thread i 访问 base + i*stride → 拆成 32 次独立事务（慢 32 倍！）
矩阵行主序：按行遍历（x 为最快维）合并；按列遍历不合并
  经典解法：用共享内存做"转置中转"——非合并读入共享，合并写出（转置 kernel 的标准实现）
```

## 共享内存与 bank 冲突

```
共享内存物理上分 32 个 bank（4 字节宽），可同时服务
warp 内多线程访问同一 bank 的不同地址 → 串行化（bank conflict，慢 N 倍）
例外：广播（同地址）不受限
经典案例：矩阵转置的 padding——stride=33 避免列访问全撞同一 bank
__syncwarp 后的 warp 级共享交换：shuffle 指令（__shfl_xor）更快，不经过共享内存
```

## 数据复用设计（算法级优化）

```
GEMM（矩阵乘）教学版：每线程读整行整列 → O(n³) 次全局访存
分块（Tiling）版：
  1. block 协作把 A 的行块、B 的列块搬进共享内存
  2. 块内每线程累乘
  3. 数据复用从 O(n) 提到 O(block_size) —— 分块大小权衡共享内存容量
  cuBLAS 的极致版：寄存器分块 + double buffer + Tensor Core
思想迁移：任何"每个元素被用多次"的算法（卷积/转置/最邻近）都该分块
```

## 其他优化抓手

```
常量内存：__constant__，64KB，广播访问（全 warp 同地址）零开销——存参数/查找表
纹理内存：空间局部性 + 硬件插值（图像处理友好）
只读缓存：__ldg() / const __restrict__ 标注走纹理路径
Pinned memory：见 [[跨设备数据传输与同步]]
避免分支发散与 bank conflict 之外的第三杀：uncoalesced access
性能检查顺序：合并访问 → 占用率 → 共享内存用法 → 指令开销
```

## 面试高频

- 合并访问是什么？怎么写出合并的 kernel？（warp 内相邻线程访问连续地址）
- bank conflict 举例与解法？（转置 padding；shuffle 替代）
- 分块优化的思想与容量权衡？
- 寄存器溢出（local memory）是什么导致的？
- 优化一个慢 kernel 的排查顺序？

## 延伸

- 硬件基础：[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/异构计算/GPU架构与SIMT|GPU架构与SIMT]]
- 与 CPU 缓存对照：[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机系统基础/7.高速缓存|高速缓存]]（计算机系统基础）
