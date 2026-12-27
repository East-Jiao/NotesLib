# C++性能优化

引擎岗的 C++ 面试最终都会落到性能：**写出对缓存、分支、SIMD 友好的代码**。

## 性能层级模型（先看层级再动手）

```
1. 算法复杂度     O(n²)→O(n log n) —— 十个数量级的差距，永远优先
2. 内存访问模式   缓存命中 / 预取 —— 常数因子里最大的坑（10~100 倍）
3. 并行化         多核利用（4~16 倍）
4. 指令级         SIMD（4~8 倍）、分支消除、内联
5. 微优化         移位代替乘除、寄存器分配 —— 编译器已做得很好，最后再想
```

## 缓存友好（引擎性能的第一性原理）

```
缓存行 64B：
  - 遍历 SoA 连续数组 → 硬件预取命中（理想）
  - 遍历指针链表/对象图 → 每 Node 可能一次 miss（200+ 周期）
数据导向设计（DOD）：按"访问模式"组织数据，而不是按"概念"（见 [[ECS与组件模式]]）
热冷分离：结构体里的 rarely-used 字段拆到 side table（缓存行不浪费）
对齐与 padding：alignas(64) 防伪共享（多线程计数器各自独占缓存行）
```

```cpp
// 伪共享（false sharing）—— 多线程性能的经典坑
struct Counters { atomic<int> a; atomic<int> b; };  // a,b 同一缓存行！
// 两线程分别改 a/b → 缓存行来回弹跳 → 慢 10 倍
struct alignas(64) PaddedCounter { atomic<int> v; };  // 每计数器独占一行
```

## 分支与预测

```
分支预测失败 ≈ 15~20 周期；热路径的分支命中率决定吞吐
手段：
  - 数据布局让分支可预测（排序后处理 / 按状态分桶批量处理）
  - 无分支写法：掩码运算、cmov（编译器自动）
  - [[likely]] / [[unlikely]]（C++20）标注冷热分支
  - 虚函数/函数指针 = 间接分支（BTB 压力）——热循环外才用
```

## SIMD 实战

```cpp
#include <immintrin.h>
// 4 组 float 相加
__m128 a = _mm_load_ps(pa), b = _mm_load_ps(pb);
_mm_store_ps(out, _mm_add_ps(a, b));
// 编译器自动向量化：无别名约束（__restrict）、简单循环、连续访问 —— 写"向量化友好"的代码比手写 intrinsics 优先
```

- SoA 布局是 SIMD 的前提（见 [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/引擎数学库|引擎数学库]]）；跨平台用编译器函数封装（`_mm_*`/`_mm256_*`/NEON 分支）

## 移动语义与零拷贝（现代 C++ 的性能观）

- 返回值优化（RVO/NRVO）：`return T(...)` 直接原地构造——**别写 `return std::move(local)`**（反而禁用 RVO，笔试高频陷阱）
- pass-by-value + move 惯用法：`void Set(std::string s) { m_s = std::move(s); }`
- `reserve` 预分配容器；`string_view/span` 传只读数据（见 [[HydraLib/Documents/Structured Notes/03.编程语言/C++/07.标准演进/C++11_14_17核心新特性|C++11_14_17核心新特性]]）

## 编译器与工具链

| 主题 | 要点 |
|---|---|
| 优化等级 | -O2 基线；PGO（按 profile 优化）对分支密集代码再提 10~20% |
| 内联 | `inline` 只是链接性提示；真正由成本模型决定；`__forceinline` 慎用（代码膨胀） |
| 别名 | `__restrict` 帮助向量化；指针别名是自动向量化的头号杀手 |
| 检测 | perf/VTune/Tracy 定位；**先测量后优化**（见 [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/调试与性能分析\|调试与性能分析]]） |

## 面试高频

- 为什么链表遍历比数组慢很多，即使复杂度相同？（每步 cache miss 200 周期 vs 预取命中）
- 什么是伪共享？怎么修？（同缓存行变量被多核写；alignas(64) 隔离）
- 为什么 `return std::move(local)` 是反模式？（禁用 NRVO；编译器对返回局部变量自动 move）
- 给你一段热点代码，优化流程？（测量→层级定位→数据布局→并行→SIMD→复测）

## 延伸

- 缓存原理：[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机系统基础/7.高速缓存|高速缓存]]（计算机系统基础）
- DOD 架构：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/ECS与组件模式|ECS与组件模式]]（游戏引擎开发）
