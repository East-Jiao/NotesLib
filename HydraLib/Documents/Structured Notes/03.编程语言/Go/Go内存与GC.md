# Go 内存与 GC

## 栈与堆：编译器决定

变量的内存位置由**逃逸分析**在编译期决定：

- **栈**：生命周期不超过函数的变量——分配只是移动栈指针，函数返回自动失效，与 GC 无关
- **堆**：生命周期超出函数（逃逸）的变量——由分配器管理、由 GC 回收

```go
func newUser() *User {
    u := User{Name: "kp"}       // 逃逸：返回指针，u 必须活过本次调用
    return &u
}
func sum() int {
    x := 42                     // 不逃逸：栈上分配
    return x
}
```

常见逃逸场景：

1. 返回局部变量的指针，或把局部变量存进逃逸的引用
2. 存入接口（接口值的动态内存分配）
3. 被闭包捕获引用
4. 编译期大小未知（如 `make([]int, n)`，n 是变量）或对象过大

检查工具：`go build -gcflags="-m"`，输出 `escapes to heap` / `moved to heap`。减少堆分配是内存调优的第一步——堆分配本身不贵，贵在 GC 要扫描它们。

## goroutine 栈

- 初始 2KB，按需**增长**：不够用时分配 2 倍新栈并整体拷贝（连续栈方案）；函数调用处的少量指令负责检查余量
- 深递归、大局部数组会频繁触发栈拷贝；栈收缩发生在 GC 阶段

## 堆分配器：tcmalloc 思想

runtime 自管堆内存，三级缓存把分配摊薄成无锁快路径：

```text
mcache（每 P 一份，无锁） → mcentral（每个大小级别一个，加锁） → mheap（页堆，向 OS 申请）
```

- 按**大小级别（sizeclass，约 68 个）**分级：tiny（<16B 且无指针，多个微对象合并进一块）、small（≤32KB，按级别取整）、large（>32KB，直接走 mheap）
- 分配通常只碰本地 mcache（几十纳秒）；真正的代价在 GC 扫描——**指针越少、对象越少，标记越快**
- 1.24 起 map 底层换 Swiss Table 实现，查找更快、内存更省（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/3.Go复合类型|3.Go复合类型]]）

## GC：并发三色标记-清除

Go 的 GC 是**并发标记-清除**收集器：绝大部分工作与业务 goroutine 并发执行，全程只有两次极短的 STW（标记开始与结束）。

三色抽象：

```text
白：尚未扫描（标记结束时仍为白 = 垃圾，回收）
灰：自身已可见，但其引用的对象还没扫完
黑：自身与全部引用扫描完毕
```

流程：从根（栈、全局变量）出发，灰队列逐步扩散，直到灰队列清空，回收白对象。标记期间用户 goroutine 在并发运行，靠**写屏障**维持三色不变式——指针写入时把相关对象标灰（混合写屏障，1.8 起），防止“黑对象引用白对象”导致存活对象被误收。

关键版本节点：

| 版本 | 变化 |
|---|---|
| 1.5 | 并发三色标记-清除，STW 从秒级降到 ~10ms |
| 1.8 | 混合写屏障，STW 进入亚毫秒 |
| 1.19 | GOMEMLIMIT 软内存上限 |
| 1.25 | Green Tea GC（GOEXPERIMENT=greenteagc，实验性新标记算法） |

## 触发与控制

- **GOGC**（默认 100）：堆增长到上次存活堆的 100% 时触发下一轮 GC；`GOGC=off` 关闭（慎用）
- **GOMEMLIMIT**（1.19+）：软内存上限（如 `400MiB`），逼近时自动加大 GC 力度——容器环境防 OOM 的正确工具
- 兜底：距上次 GC 超过 2 分钟强制触发
- 观察：`GODEBUG=gctrace=1` 打印每轮 GC 的暂停与回收量；分配来源看 heap profile（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go测试与性能分析|Go测试与性能分析]]）

## 减少分配的常规手段

- 预分配：`make([]T, 0, n)`、`strings.Builder`（可 `Grow`）、map 初始化时给容量提示
- 复用：`sync.Pool`（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go同步原语与context|Go同步原语与context]]）、避免循环内反复构造对象
- 减少 interface 装箱（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/4.Go接口与泛型|4.Go接口与泛型]]）与不必要的指针（小对象值传递）
- 注意 `string ↔ []byte` 转换的完整拷贝（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/3.Go复合类型|3.Go复合类型]]）

## 相关

[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go同步原语与context|Go同步原语与context]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go测试与性能分析|Go测试与性能分析]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/3.Go复合类型|3.Go复合类型]]
