# CMake 多模块与第三方库

> 难度：★3 · 前置：[[HydraLib/Documents/Structured Notes/04.软件开发/开发工具/CMake/CMake基础与现代实践|CMake基础与现代实践]]

## 多目录工程：add_subdirectory

```text
MyEngine/
├── CMakeLists.txt          # 根
├── engine/CMakeLists.txt
├── editor/CMakeLists.txt
├── tools/CMakeLists.txt
└── third_party/
```

```cmake
# 根 CMakeLists.txt
add_subdirectory(third_party/glfw)     # 先依赖后使用
add_subdirectory(engine)               # 产出 library 目标
add_subdirectory(editor)               # link 到 engine
```

子目录各自维护 CMakeLists，根只做聚合与全局选项——引擎仓库的标准结构。

## 第三方库的四种接入方式（按优先级）

1. **FetchContent**（源码级，推荐中小库）：
```cmake
include(FetchContent)
FetchContent_Declare(json
    URL https://github.com/nlohmann/json/releases/download/v3.11.3/json.tar.xz)
FetchContent_MakeAvailable(json)
target_link_libraries(engine PRIVATE nlohmann_json::nlohmann_json)
```
2. **find_package**（系统/预装库）：
```cmake
find_package(Vulkan REQUIRED)
target_link_libraries(renderer PRIVATE Vulkan::Vulkan)   # IMPORTED 目标
```
3. **vcpkg/Conan 包管理器**（工具链文件集成，库量大时）：
`cmake -B build -DCMAKE_TOOLCHAIN_FILE=$env:VCPKG_ROOT/scripts/buildsystems/vcpkg.cmake`
4. **手写 IMPORTED 目标**（闭源 SDK 如主机平台）：
```cmake
add_library(physx SHARED IMPORTED)
set_target_properties(physx PROPERTIES
    IMPORTED_LOCATION ${SDK}/lib/PhysX64.dll
    IMPORTED_IMPLIB   ${SDK}/lib/PhysX64.lib)
```

## 版本与兼容

```cmake
find_package(OpenCV 4.8 REQUIRED)              # 最低版本
FetchContent_Declare(fmt GIT_TAG 10.2.1)       # 锁定 tag——CI 可复现的关键
```
**锁版本**是工程纪律：裸 master 引用会在上游改动后悄悄破坏构建。

## 静态 vs 共享

- 游戏客户端/工具通常**全静态**链接（分发省心）；插件系统必须共享（Qt 插件、引擎热更 DLL）
- Windows 导出符号：`target_compile_definitions(engine PRIVATE ENGINE_BUILD)` + 头文件宏 `#ifdef ENGINE_BUILD __declspec(dllexport) #else dllimport`

## 相关

[[HydraLib/Documents/Structured Notes/04.软件开发/开发工具/CMake/cmake与游戏引擎构建|CMake与游戏引擎构建]] [[HydraLib/Documents/Structured Notes/04.软件开发/开发工具/CMake/CMake基础与现代实践|CMake基础与现代实践]] [[HydraLib/Documents/Structured Notes/04.软件开发/开发工具/CMake/学习导航|CMake目录]]
