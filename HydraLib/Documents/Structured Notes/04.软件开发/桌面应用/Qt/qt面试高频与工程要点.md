# Qt 面试高频与工程要点浓缩

> 难度：★2 · 前置：全部 Qt 篇目 · 定位：刷题前的高频考点速查

## 十大高频问题速答

1. **信号槽 vs 回调函数**：解耦（发送者不需知道接收者）、多对多、类型安全（Qt5 函数指针版编译期检查）、跨线程排队；代价是 moc 元信息与间接调用开销
2. **moc 是什么**：元对象编译器，扫描 Q_OBJECT 类生成信号实现/属性/动态类型代码——Qt 非「纯 C++」的根源
3. **QThread 正确姿势**：moveToThread（服务型对象）vs 继承 run（一次性）；对象不能有 parent；QTimer 必须在其线程启动
4. **跨线程更新 UI**：信号槽 QueuedConnection 投递回 GUI 线程；禁止工作线程直调控件
5. **connect 第五种重载（Lambda）的坑**：默认上下文是发送者——捕获 this 时传 this 作上下文，防悬垂
6. **对象树内存管理**：父子关系自动 delete——new 控件不写 delete 是**正确用法**；顶层窗口自己管理
7. **deleteLater 为什么存在**：QObject 可能正被事件使用，立即 delete 冒突；投递删除事件到所属线程队列
8. **QTableWidget vs QTableView+Model**：便利类全量驻内存（万行卡）；Model/View 按需取数+代理过滤
9. **事件循环卡死排查**：GUI 线程有耗时槽——profiler 看 exec 里的长帧；重活移工作线程
10. **QSS vs palette**：QSS 表达力强（伪状态/子控件）但破坏原生观感；palette 改色保主题——混合用

## 工程纪律清单

- [ ] 新类带 UI 交互默认继承 QObject/QWidget 并挂 Q_OBJECT
- [ ] 工作线程零 UI 调用；结果全走信号
- [ ] 耗时任务可取消（标志位+分片）与进度上报（progress 信号）
- [ ] 资源字符串进 tr()；图标进 qrc
- [ ] 构建三件套 AUTOMOC/AUTOUIC/AUTORCC 齐开
- [ ] windeployqt 产物跑一次冒烟再分发

## 与游戏引擎岗位的关联话术

「引擎编辑器是 Qt 的主战场：我在 Qt 里写过 profiler 时间轴（QPainter 自绘）、资产浏览器（Model/View 懒加载）、3D 视口嵌入（QOpenGLWidget 与引擎渲染器共享 GL 上下文）。Qt 的信号槽和引擎事件系统同构，moveToThread 与 Job System 的线程亲和是同一套思想。」

## 相关

[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt框架总览与信号槽|Qt框架总览与信号槽]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt事件循环与多线程|Qt事件循环与多线程]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/学习导航|Qt目录]]
