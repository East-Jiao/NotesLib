# Qt 窗口、布局与控件体系

> 难度：★2 · 前置：[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt框架总览与信号槽|Qt框架总览与信号槽]]

## QWidget 家族

- **QWidget** 是一切可见对象的基类：窗口、控件都是 QWidget。它组合了「事件处理 + 绘制 + 几何 + 样式」
- 顶层窗口（无父）与子控件（有父）的差异：子控件**随父销毁、坐标相对父**——Qt 的对象树就是内存管理（父子关系自动 delete，不需要手写析构）

```cpp
auto *window = new QWidget;
auto *layout = new QVBoxLayout(window);   // 布局挂在 window 上
layout->addWidget(new QLabel("名称："));
auto *edit = new QLineEdit;
layout->addWidget(edit);
window->show();
```

## 布局系统（Layout）

| 布局 | 用途 |
|---|---|
| QHBoxLayout / QVBoxLayout | 水平/垂直排布 |
| QGridLayout | 网格（表单） |
| QFormLayout | 标签+输入成对（设置页） |
| QStackedLayout | 层叠切换（向导页） |

布局的职责是**在 resize 时重新分配子控件几何**——手写 setGeometry 是反模式。嵌套布局表达复杂界面；弹簧（QSpacerItem）控制对齐。

## 常用控件与模型视图

- 基础：QLabel/QLineEdit/QPushButton/QComboBox/QSpinBox/QCheckBox
- 容器：QTabWidget/QGroupBox/QDockWidget（IDE 式停靠面板——编辑器工具的标配）
- **Model/View**：QListView/QTreeView/QTableView + QAbstractItemModel。大表格（如引擎资产列表上万行）必须用 Model/View 而非 QTableWidget（后者是便利类，全量驻内存）
- 自定义绘制：重写 `paintEvent(QPaintEvent*)`，用 QPainter 画——引擎 profiler 的时间轴图表就这么做

## 样式与主题

- QSS（Qt Style Sheets）：语法仿 CSS，`qApp->setStyleSheet("QPushButton { background:#4a6fa5; }")`
- 深浅主题切换：重设 QSS + palette；图标用 QIcon 换主题变体
- 高 DPI：Qt6 默认开启自动缩放，`QT_ENABLE_HIGHDPI_SCALING` 旧版手动

## 相关

[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt事件循环与多线程|Qt多线程与事件循环]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt工程化与cmake集成|Qt工程化与CMake集成]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/学习导航|Qt目录]]
