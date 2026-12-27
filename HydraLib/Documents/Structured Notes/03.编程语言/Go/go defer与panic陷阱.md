# Go defer、panic 与 recover 陷阱

> 难度：★3 · 前置：[[HydraLib/Documents/Structured Notes/03.编程语言/Go/5.Go错误处理|5.Go错误处理]] · 面试地位：Go 笔试出题率极高（陷阱题集中地）

## defer 三规则（官方文档原文级别）

### 规则 1：后进先出（LIFO）

多个 defer 按注册顺序**倒序**执行——栈式回滚：

```go
func main() {
    defer fmt.Println(1)
    defer fmt.Println(2)
    defer fmt.Println(3)
}   // 输出 3 2 1
```

直觉：defer 是「资源释放栈」——后开的文件先关。

### 规则 2：参数立即求值（注册时定格）

```go
func main() {
    i := 0
    defer fmt.Println("defer:", i)   // 打印 0！参数在 defer 语句时已求值
    i = 100
    fmt.Println("end:", i)           // 打印 100
}
```

**要引用最终值，用闭包**（`defer func() { fmt.Println(i) }()`——捕获引用而非拷贝）。笔试最爱考这里。

### 规则 3：可读写命名返回值

```go
func work() (err error) {
    defer func() {
        if r := recover(); r != nil {
            err = fmt.Errorf("recovered: %v", r)   // 修改命名返回值 = 替换结果
        }
    }()
    panic("boom")
}
// 返回 err = "recovered: boom" —— recover 与 defer 配合的底层机制
```

## recover 的唯一正确姿势

`recover()` **只在 defer 的函数里直接调用**才生效；包在嵌套函数里调用返回 nil：

```go
defer recover()                      // ✗ 无效：recover 在 recover 栈帧执行
defer func() { recover() }()         // ✓ 有效：recover 在 defer 闭包栈帧执行
```

## 陷阱清单（笔试/实战双高频）

| 陷阱 | 后果 |
|---|---|
| 循环里 defer 文件 Close | 文件句柄堆积到函数结束才释放（defer 是函数级不是块级）→ 循环体里包函数或手动关 |
| defer 参数求值误解 | 日志/清理拿到旧值 |
| nil 接口返回（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/4.Go接口与泛型\|4.Go接口与泛型]]） | `err != nil` 为 true 的幽灵错误 |
| recover 用错栈帧 | panic 照样炸进程 |

## 资源管理的工程模式

```go
// 打开即写 defer 关闭（惯性纪律）
f, err := os.Open(path)
if err != nil { return err }
defer f.Close()
```

配对场景（锁）：`mu.Lock(); defer mu.Unlock()`——与 C++ RAII 同思想（见[[HydraLib/Documents/Structured Notes/03.编程语言/C++/02.生命周期与所有权/06.智能指针与内存管理|RAII]]），Go 用 defer 达成。

## 相关

[[HydraLib/Documents/Structured Notes/03.编程语言/Go/5.Go错误处理|5.Go错误处理]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/6.Go并发编程|6.Go并发编程]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/4.Go接口与泛型|4.Go接口与泛型]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/学习导航|Go目录]]
