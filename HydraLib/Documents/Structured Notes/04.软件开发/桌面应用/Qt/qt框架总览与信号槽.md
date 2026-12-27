# Qt 框架总览与信号槽

> 难度：★2 · 前置：[[HydraLib/Documents/Structured Notes/03.编程语言/C++/07.标准演进/C++11_14_17核心新特性|C++11_14_17核心新特性]] · 参考线：Qt 6 官方文档（doc.qt.io）

## Qt 是什么、为什么引擎工具链离不开它

Qt 是跨平台 C++ 应用框架：GUI 控件 + 对象模型（信号槽/元对象）+ 全套工具库（网络/SQL/多媒体）。游戏行业的主战场不是游戏本体，而是**引擎编辑器、内部工具、调试面板**——需要「桌面级 UI + 跨平台 + 与 C++ 无缝」，Qt 是事实标准（UE 编辑器是 Qt 定制版，Maya/Telegram Desktop 同源）。

## 信号与槽（Signals & Slots）

Qt 的对象通信核心，解决「事件源不知道接收方」的解耦问题（与 [[HydraLib/Documents/Structured Notes/04.软件开发/软件工程/设计模式/观察者与事件驱动|观察者与事件驱动]] 同源）：

```cpp
class Worker : public QObject {
    Q_OBJECT                              // 元对象宏：moc 的入口
signals:
    void progressChanged(int percent);    // 声明即可，moc 自动生成实现
public slots:
    void onStart(int total);
};

// 连接：发送者信号 → 接收者槽
connect(worker, &Worker::progressChanged,
        dialog, &ProgressDialog::setValue);
```

关键机制：
- **moc（Meta-Object Compiler）**：Qt 构建时扫描头文件，为含 Q_OBJECT 的类生成元信息代码（信号实现、类型注册）——这是 Qt 不是「纯 C++库」的原因，CMake 集成的核心就是跑 moc
- **连接类型**：`Qt::DirectConnection`（同步，等同直接调用）、`Qt::QueuedConnection`（跨线程投递到接收者线程的事件队列，**线程安全的标准做法**）、`Qt::AutoConnection`（同线程直调，跨线程排队）
- **Lambda 连接**（Qt 5+）：`connect(btn, &QPushButton::clicked, this, [this]{ ... })`——第五种重载，注意捕获 this 的生命周期

## 与 C++ 的关系（面试常问）

- 信号槽本质是**编译期类型检查的观察者模式**，Qt5 起用函数指针重载，编译期就能查签名
- `Q_OBJECT` 宏要求类继承 QObject 且启用 moc；纯 C++ 类没有这套机制——这是「Qt C++」与「标准 C++」的分界线
- 不用 moc 也可以做信号槽（如 sigslot/boost.signals2），但失去属性系统/动态类型/翻译支持

## 相关

[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt窗口与布局|Qt窗口与布局]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt事件循环与多线程|Qt多线程与事件循环]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/学习导航|Qt目录]]
