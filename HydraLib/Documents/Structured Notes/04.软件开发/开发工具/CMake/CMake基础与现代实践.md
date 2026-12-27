# CMake 基础与现代实践

C++ 没有统一构建系统，CMake 是事实标准：它不编译代码，而是**生成**各平台构建系统的工程（Makefile/Ninja/VS），再由后者编译。引擎与游戏项目多平台开发的起点。

# 最小项目

```cmake
# CMakeLists.txt（项目根）
cmake_minimum_required(VERSION 3.24)
project(Engine LANGUAGES CXX)                    # 项目名与语言

add_executable(game src/main.cpp)                # 目标：可执行文件 + 源文件列表
target_compile_features(game PRIVATE cxx_std_20) # 语言标准：写在 target 上，不写全局 CMAKE_CXX_STANDARD
```

```bash
cmake -B build -DCMAKE_BUILD_TYPE=Release   # 配置阶段：生成 build/（out-of-source，源码树不脏）
cmake --build build                          # 构建阶段：跨平台统一命令
./build/game
```

- **out-of-source**：一切产物进 build/，删除 build/ 即完全重来
- 生成器：Linux 默认 Makefile，装了 Ninja 推荐 `cmake -B build -G Ninja`（快）；Windows 用 Visual Studio 生成器（多配置，`--config Release` 在构建阶段选）

# target 优先（现代 CMake 的核心思想）

一切属性挂在 target 上，不用全局变量式命令（`include_directories`/`add_definitions` 是旧写法）：

```cmake
add_library(engine STATIC
    src/renderer/renderer.cpp
    src/ecs/world.cpp
    src/core/math.cpp)
target_include_directories(engine
    PUBLIC  include            # 使用者也需要（对外头文件）
    PRIVATE src)               # 仅自己编译时需要
target_link_libraries(engine
    PUBLIC  glm::glm-header-only
    PRIVATE spdlog::spdlog)    # 依赖会自动传递 include 目录与链接

target_compile_options(engine PRIVATE -Wall -Wextra)   # MSVC 用 /W4，需按编译器分支
```

- **PUBLIC/PRIVATE/INTERFACE** 三种传播：接口库（`add_library(hdr INTERFACE)`）适合 header-only（GLM/stb）
- 库类型：STATIC（静态库，游戏客户端最常用）/ SHARED / INTERFACE

# 依赖管理

```cmake
# 方式一：find_package——找系统/包管理器安装的库
find_package(SDL2 REQUIRED CONFIG)

# 方式二：FetchContent——把第三方库拉进构建（推荐用于教学与中小项目）
include(FetchContent)
FetchContent_Declare(glm
    GIT_REPOSITORY https://github.com/g-truc/glm.git
    GIT_TAG        1.0.1)
FetchContent_MakeAvailable(glm)      # 之后 target_link_libraries(game PRIVATE glm::glm)
```

大型工程用 vcpkg/Conan 预编译依赖 + `find_package`；CMake 3.24+ 的预设（`CMakePresets.json`）把常用配置组合固化成 `cmake --preset windows-release`。

# 游戏项目结构示例

```text
myengine/
├── CMakeLists.txt              # add_subdirectory 逐层组装
├── engine/                     # 引擎：静态库
│   ├── CMakeLists.txt
│   ├── include/engine/…        # 对外头文件
│   └── src/…
├── game/                       # 游戏：可执行文件
│   ├── CMakeLists.txt          # target_link_libraries(game PRIVATE engine)
│   └── src/main.cpp
├── third_party/                # FetchContent / 子模块
└── CMakePresets.json
```

```cmake
# 根 CMakeLists.txt
add_subdirectory(engine)
add_subdirectory(game)
```

# 实用特性

```cmake
target_precompile_headers(engine PRIVATE <vector> <string> <memory>)   # PCH：大项目编译提速
set_target_properties(game PROPERTIES VS_DEBUGGER_WORKING_DIRECTORY "$<TARGET_FILE_DIR:game>")  # 调试工作目录
target_compile_definitions(engine PRIVATE $<$<CONFIG:Debug>:ENGINE_DEBUG>)   # 生成器表达式：按配置注入宏
include(CTest)                          # 单元测试：add_test + ctest
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)   # 导出 compile_commands.json：clangd 代码补全用
```

- 资源拷贝：`add_custom_command(TARGET game POST_BUILD COMMAND ${CMAKE_COMMAND} -E copy_directory ...)` 把 assets 复制到可执行目录
- 缓存变量：`option(BUILD_EDITOR "Build editor" ON)`，命令行 `-DBUILD_EDITOR=OFF` 开关
- 编译器选择：`-DCMAKE_CXX_COMPILER=clang++`；交叉编译用 toolchain 文件（`-DCMAKE_TOOLCHAIN_FILE=…`，给 Android/Switch 等平台）

# 常见坑

- 改了 CMakeLists 不生效 → 重新 configure（Ninja/VS 生成器大多自动触发）
- 链接错误找不到符号 → 库没链接/顺序错（老式链接器在意顺序；target_link_libraries 已处理大半）
- 头文件目录写成了 PRIVATE 却被使用者 include → 改 PUBLIC/INTERFACE
- MSVC 与 GCC 编译行为差异（未初始化、隐式转换）→ 两个编译器都开最高警告当静态检查用

# 相关

[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/引擎导论/04.游戏引擎架构|04.游戏引擎架构]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/引擎导论/02.图形渲染管线|02.图形渲染管线]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go工程实践|Go工程实践]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/引擎导论/学习导航|_目录]]
