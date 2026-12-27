# Qt/QML 与引擎编辑器集成

> 难度：★4 · 前置：[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt图形绘制与自定义控件|Qt图形绘制与自定义控件]] · 关联：[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt工程化与cmake集成|Qt工程化与CMake集成]]

## 编辑器为什么要嵌引擎渲染

关卡编辑器的核心是 3D 视口：编辑器 UI（Qt）负责面板/属性/资源树，**渲染视口由引擎渲染器绘制**。集成模式：

```cpp
// QOpenGLWidget 派生类里调引擎渲染
class ViewportWidget : public QOpenGLWidget {
    void initializeGL() override { engineInit(); }
    void resizeGL(int w, int h) override { engineResize(w, h); }
    void paintGL() override {
        engineDrawFrame();              // 引擎渲染一帧到当前 FBO
    }
};
```

要点：
- 上下文所有权：GL 上下文属于 Qt 线程（GUI 线程），引擎渲染要么在 GUI 线程（工具级可接受），要么引擎自建线程 + Qt 侧只做**纹理共享/ blit**（高级：FBO 共享或 wglDXOpenDeviceNV 与 D3D 互操作）
- 帧驱动：QTimer(60fps) 或 swap 垂直同步触发 update()，别用无限循环
- 输入转发：把 Qt 键鼠事件转成引擎输入结构（相机控制、Gizmo 拾取）

## QML 的定位

QML = 声明式 UI（类 JSON 语法 + JS），适合**快速做工具界面**：
- 与 C++ 交互：`Q_PROPERTY`/`Q_INVOKABLE` 暴露数据，`QQmlContext` 注入上下文
- 优势：热重载快、动画系统强（Behaviors/Transitions）、触控友好
- 取舍：纯 C++ QWidget 性能与控件密度更高，QML 适合「界面感」强的工具（启动器、远控面板）；桌面专业工具两派都在用——UE/UEFN 用 Qt，Unity Hub/Blender 自绘

## 混合集成踩坑清单

1. **QOpenGLWidget 与 QWidget 合成**：默认走独立 FBO 合成，老平台可能闪烁——`Qt::AA_ShareOpenGLContexts` 必设
2. **多视口**：每个视口独立 QOpenGLWidget = 独立上下文，跨视口共享资源要 `QOpenGLContext::setShareContext`
3. **DPI**：GL 坐标是物理像素，Qt 逻辑坐标——`devicePixelRatio()` 换算，否则高 DPI 下视口模糊
4. **关闭/重启**：GL 资源在 `aboutToBeDestroyed` 信号后清理，防止上下文先亡资源后炸

## 相关

[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt图形绘制与自定义控件|Qt图形绘制与自定义控件]] [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/渲染抽象层RHI|渲染抽象层RHI]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/学习导航|Qt目录]]
