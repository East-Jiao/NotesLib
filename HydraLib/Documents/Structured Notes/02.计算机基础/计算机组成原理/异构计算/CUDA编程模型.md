# CUDA编程模型

NVIDIA 的异构编程标准：把 GPU 当" Many-core 协处理器"来发射任务。

## 编程模型：Host + Device

```cpp
// 一段向量加法的完整 CUDA 程序骨架
__global__ void vecAdd(const float* a, const float* b, float* c, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;   // 全局线程 id
    if (i < n) c[i] = a[i] + b[i];                   // 每线程处理一个元素
}

int main() {
    float *da, *db, *dc;
    cudaMalloc(&da, bytes);                          // 显存分配
    cudaMemcpy(da, ha, bytes, cudaMemcpyHostToDevice);
    int blocks = (n + 255) / 256;
    vecAdd<<<blocks, 256>>>(da, db, dc, n);          // 发射 kernel：<<<grid, block>>>
    cudaMemcpy(hc, dc, bytes, cudaMemcpyDeviceToHost);
    cudaFree(da);
}
```

| 函数限定符 | 在哪跑 | 谁调用 |
|---|---|---|
| `__global__` | device | host 发射（也可 device 发起动态并行） |
| `__device__` | device | device 内调用 |
| `__host__` | host | host 调用 |

## 线程层次：grid → block → thread（必考）

![[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/异构计算/Image/CUDA线程层次.png|520]]

```
grid（网格）= block 的二维/三维阵列
block（线程块）= thread 的阵列；分配到一个 SM；block 内可用共享内存 + __syncthreads() 协作
thread：最小单元；内建变量 threadIdx / blockIdx / blockDim / gridDim

设计原则：
  - block 内线程才能协作（共享内存不能跨 block）
  - block 数量要多（覆盖所有 SM，尾部 block 补位）
  - 每 block 线程数取 32 的倍数（128~512 常用）
```

## 同步原语

```cpp
__syncthreads();              // block 内屏障：所有线程到齐才继续
__syncwarp();                 // warp 内收敛（Volta 后分支重汇合）
cudaDeviceSynchronize();      // host 等全部 kernel 完成
atomicAdd(&shared, 1);        // 原子操作（全局/共享内存均可）
// 协作组（Cooperative Groups）：更灵活的线程分组同步
```

- **没有跨 block 的全局屏障**（除非 cooperative launch）——block 间的依赖要么拆 kernel，要么用原子计数自旋（警惕：block 可能不同时在跑！）

## 流（Stream）与事件（Event）

```
Stream = GPU 上的任务队列：同流内串行，不同流可并行
cudaStream_t s; cudaStreamCreate(&s);
kernel<<<grid, block, 0, s>>>(...);            // 异步发射
cudaEventRecord(ev, s); cudaStreamWaitEvent(s2, ev);   // 流间依赖
典型用法：拷贝与计算重叠（copy engine 与 SM 是独立硬件）：
  分块流水：传块1 → [传块2 ‖ 算块1] → [传块3 ‖ 算块2] ...
默认流（legacy）：隐式同步语义坑——新代码显式建流
```

## 错误处理与调试

```cpp
#define CUDA_CHECK(x) do { auto e = (x); if (e != cudaSuccess) \
    fprintf(stderr, "%s:%d %s\n", __FILE__, __LINE__, cudaGetErrorString(e)); } while (0)
// kernel 发射是异步的——错误要 cudaGetLastError() + cudaDeviceSynchronize() 后才能抓到
// 工具：nsys（时间线）/ ncu（kernel 级剖析）
```

## 面试高频

- 手写 vectorAdd 的完整流程（分配/拷贝/发射/回收）？
- grid/block/thread 的层次与设计原则？
- `__syncthreads()` 和 `cudaDeviceSynchronize()` 的区别？（block 内 vs host 等 device）
- 怎么让拷贝与计算重叠？（多流 + 分块流水线）
- kernel 报错为什么抓不到现场？（异步执行；需要同步后查错误）

## 延伸

- 硬件执行细节：[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/异构计算/GPU架构与SIMT|GPU架构与SIMT]]
- 内存优化：[[HydraLib/Documents/Structured Notes/02.计算机基础/计算机组成原理/异构计算/GPU内存层次与优化|GPU内存层次与优化]]
