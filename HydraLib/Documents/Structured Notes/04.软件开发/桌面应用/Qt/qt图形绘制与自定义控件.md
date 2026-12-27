# Qt 图形绘制与自定义控件

> 难度：★3 · 前置：[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt窗口与布局|Qt窗口与布局]]

## QPainter 与 paintEvent

自定义绘制的唯一入口是重写 `paintEvent()`：

```cpp
void TimelineWidget::paintEvent(QPaintEvent *) {
    QPainter p(this);
    p.setRenderHint(QPainter::Antialiasing);
    p.fillRect(rect(), QColor(30, 32, 38));              // 背景
    for (int i = 0; i < frameCount; ++i) {
        int x = frameToX(i);
        p.setPen(Qt::NoPen);
        p.setBrush(frameMs[i] > 16.7 ? QColor(205,115,103) : QColor(94,156,114));
        p.drawRect(x, height()-h(frameMs[i]), barW, h(frameMs[i]));   // profiler 帧柱
    }
}
```

原则：
- paintEvent 里**只读缓存数据、只做绘制**——重活放数据层，画完即返回（每帧 UI 线程 16ms 预算，与游戏帧同纪律）
- 需要重画调 `update()`（异步合并）而非 `repaint()`（同步强制）
- 局部重画传 `update(dirtyRect)` 减少合成开销

## 两种「重 UI」路线的选择

| 路线 | 适用 | 特点 |
|---|---|---|
| QPainter/QWidget | 控件型工具、表格面板 | 与布局/事件系统集成，CPU 绘制 |
| **QOpenGLWidget / QQuickItem** | 3D 预览、时间轴大数据、GPU 绘制 | 混合渲染：QWidget 里嵌 GL 上下文 |

引擎编辑器的 3D 视口 = QOpenGLWidget 包引擎渲染器；时间轴/曲线编辑器（几千个元素）用 QQuickItem（Scene Graph，GPU 批处理）或自绘 QPainter+视锥裁剪。

## QGraphicsView 框架（场景图式 2D）

节点连线编辑器（蓝图/材质图）的标准解：QGraphicsScene 管大量 Item（百万级理论），QGraphicsView 负责视口变换（缩放/平移）、Item 碰撞与选择。比裸 QPainter 强在**空间索引与交互**，比 QML 强在纯 C++。

## 高性能清单

- 大量静态内容先画进 QPixmap/QImage 缓存，paintEvent 里贴图
- 视锥裁剪：只画可见区域的元素（与渲染剔除同思想）
- 定时刷新用 QTimer(16ms) 驱动 update()，别用 while+sleep
- 抗锯齿/平滑是有代价的：按需开启

## 相关

[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt框架总览与信号槽|Qt框架总览与信号槽]] [[HydraLib/Documents/Structured Notes/05.计算机图形学/学习导航|计算机图形学]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/学习导航|Qt目录]]
