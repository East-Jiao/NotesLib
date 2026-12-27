# Qt 事件循环与多线程

> 难度：★3 · 前置：[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt窗口与布局|Qt窗口与布局]] · 关联：[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt事件循环与多线程|Qt多线程]]（C# 板块的 .NET 对应概念可对照）

## 事件循环的本质

`QApplication::exec()` 启动事件循环：从事件队列取事件 → 分发给目标 QObject（`event()` 分发器 → 具体事件处理器如 mousePressEvent/ paintEvent）。GUI 线程被它独占。

**铁律：任何槽/事件处理里做耗时操作都会冻结界面**——因为事件循环被卡住，绘制与输入事件全部排队。标准解法是把重活移到工作线程。

## QThread 的两种正确用法

```cpp
// 方式 A：moveToThread（对象搬家，推荐给「长期服务」对象）
auto *worker = new Worker;          // 不能有父对象！
auto *thread = new QThread;
worker->moveToThread(thread);
connect(thread, &QThread::started, worker, &Worker::run);
connect(worker, &Worker::finished, thread, &QThread::quit);
thread->start();

// 方式 B：继承 run()（适合一次性任务）
class Task : public QThread { void run() override { /* 重活 */ } };
```

跨线程通信全部走 **信号槽 + QueuedConnection**：Qt 自动把调用封包投递到接收者线程的事件队列——这就是「不要跨线程直接调 UI」的 Qt 解法。worker 的定时器/网络请求也会在搬家后的线程里触发。

## 常见崩溃模式（面试高频）

1. **跨线程直调 UI**：在工作线程调 `label->setText(...)`——未定义行为。必须发信号回 GUI 线程
2. **QObject 线程亲和性误用**：`moveToThread` 的对象**不能有 parent**（对象树跨线程 delete 会炸）；QTimer 只能在自己的线程启动
3. **delete 冒突**：跨线程删除 QObject 用 `deleteLater()`（投递到所属线程的事件队列）
4. **QPixmap 只能在 GUI 线程用**：工作线程处理图像用 QImage

## 与 std::thread / C++ 并发的分工

- 短计算、无事件需求 → `std::async`/线程池（Qt::Concurrent 的 `QtConcurrent::run` 封装了它）
- 需要**进度回调/可取消/与 UI 交互** → QThread + 信号槽
- 底层同步原语照旧用 std：`std::mutex/atomic`（Qt 的 QMutex/QAtomicInt 是历史包装）

## 相关

[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt框架总览与信号槽|Qt框架总览与信号槽]] [[HydraLib/Documents/Structured Notes/03.编程语言/C++/05.并发与任务/内存模型与并发|内存模型与并发]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/学习导航|Qt目录]]
