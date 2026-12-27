# Qt 工程化：CMake 集成、部署与资源系统

> 难度：★3 · 前置：[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt事件循环与多线程|Qt事件循环与多线程]] · 关联：[[HydraLib/Documents/Structured Notes/04.软件开发/开发工具/CMake/CMake基础与现代实践|CMake工程实践]]

## CMake 集成（Qt6 的标准方式）

Qt6 全面转向 CMake（qmake 已弃用），`find_package(Qt6)` 是入口：

```cmake
cmake_minimum_required(VERSION 3.21)
project(EditorTool LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_AUTOMOC ON)     # 自动跑 moc（扫描 Q_OBJECT 头文件）
set(CMAKE_AUTOUIC ON)     # 自动处理 .ui（Designer 表单）
set(CMAKE_AUTORCC ON)     # 自动处理 .qrc 资源

find_package(Qt6 REQUIRED COMPONENTS Widgets)
qt_standard_project_setup()

qt_add_executable(EditorTool
    main.cpp mainwindow.cpp mainwindow.h
)
target_link_libraries(EditorTool PRIVATE Qt6::Widgets)
```

要点：
- **AUTOMOC** 是关键：构建系统自动找 Q_OBJECT 头文件跑 moc 并链入——手动时代最易漏的就是这一步
- `qt_add_executable`（vs 普通 add_executable）：Qt6 推荐，自动处理 win32 GUI 入口（无控制台黑窗）与平台差异
- 组件化：Qt6::Widgets / Qt6::Network / Qt6::Multimedia 按需链接，减小依赖

## 资源系统（qrc）

```xml
<!-- resources.qrc -->
<RCC>
  <qresource prefix="/icons">
    <file alias="play.png">assets/play.png</file>
  </qresource>
</RCC>
```
代码里 `QIcon(":/icons/play.png")`——资源**编译进可执行文件**（压缩存储），工具分发免带素材目录。大资源（贴图/音频）仍走外部文件+流式。

## 部署（Windows）

1. Release 构建 → exe 单文件不含 Qt DLL
2. `windeployqt EditorTool.exe` 自动拷贝所需 DLL（Qt6Widgets.dll、平台插件 platforms/qwindows.dll 等）
3. 常见坑：缺 platforms 插件 →「could not find or load the Qt platform plugin windows」；MSVC 运行库未装 → 缺 vcruntime140.dll
4. 安装包：windeployqt 产物 + Inno Setup/NSIS 打包

## 相关

[[HydraLib/Documents/Structured Notes/04.软件开发/开发工具/CMake/CMake基础与现代实践|CMake工程实践]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/资源管线/打包与构建系统|打包与构建系统]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/学习导航|Qt目录]]
