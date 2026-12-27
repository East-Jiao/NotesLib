# CMake 与游戏引擎构建

> 难度：★4 · 前置：[[HydraLib/Documents/Structured Notes/04.软件开发/开发工具/CMake/cmake多模块与第三方库|CMake多模块与第三方库]] · 关联：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/资源管线/打包与构建系统|打包与构建系统]]

## 游戏工程的构建特性（与普通软件的差异）

1. **多配置多平台矩阵**：Debug/Development/Release × Win/主机/移动——CMake 用 `CMAKE_BUILD_TYPE`（单配置生成器）或 `--config`（VS 多配置），主机平台加工具链文件
2. **Shader/资源不是 C++ 目标**：需要自定义构建步骤把 .hlsl→编译后字节码、.fbx→运行时格式
3. **增量正确性**：百万行引擎全量构建 30 分钟起步——构建图必须把依赖声明准确，否则改一个头文件全量重编
4. **可复现**：CI 里锁工具链版本（MSVC/Clang 版本、CMake 版本、第三方 tag）

## 自定义构建步骤（资源与 Shader）

```cmake
# 方式一：add_custom_command 挂在目标上（增量：只在输入变化时重跑）
add_custom_command(
    OUTPUT ${CMAKE_BINARY_DIR}/shaders/triangle.vert.spv
    COMMAND glslc ${CMAKE_SOURCE_DIR}/shaders/triangle.vert -o ${CMAKE_BINARY_DIR}/shaders/triangle.vert.spv
    DEPENDS ${CMAKE_SOURCE_DIR}/shaders/triangle.vert
    COMMENT "Compiling triangle.vert"
)
target_sources(renderer PRIVATE ${CMAKE_BINARY_DIR}/shaders/triangle.vert.spv)

# 方式二：构建期批处理资源（ cook 管线）
add_custom_target(cook_assets
    COMMAND python ${CMAKE_SOURCE_DIR}/tools/cook.py --out $<TARGET_FILE_DIR:MyGame>/assets
    DEPENDS always_cook
    COMMENT "Cooking assets"
)
add_dependencies(MyGame cook_assets)
```

- `DEPENDS` 声明输入（不写=永不重跑或每次重跑，两错都难查）
- 生成器表达式 `$<TARGET_FILE_DIR:MyGame>` 按配置展开路径（Debug/Release 各归各）

## 诊断构建问题（高频场景）

| 症状 | 排查 |
|---|---|
| 改了头文件没重编 | 该头文件没进 target_sources/未声明依赖 |
| LNK2019 未解析符号 | 漏链接库或 C/ C++ 混编（extern "C"） |
| 重复符号 | 静态库链接顺序、模板显式实例化重复 |
| 找不到 find_package | 缺 CMAKE_PREFIX_PATH 或包的 CMake config 未安装 |

工具：`cmake --build build --verbose` 看真实命令行；`ninja -t commands target` 单目标；CMake GraphViz（`--graphviz=deps.dot`）看依赖图。

## 性能优化（编译时长治理）

- **统一构建**（unity/jumbo build）：多个 cpp 合并编译，全量时间降 30-60%（UE 的 UBT 就这么干）——代价是匿名命名空间冲突与增量变慢
- **PCH**：`target_precompile_headers(engine PRIVATE pch.h)`——稳定头文件预编译
- **ccache/sccache**：命令行包一层缓存，CI 提速明显
- **并行**：`cmake --build build -j`（Ninja 默认并行）
- 精准头文件纪律：cpp 里能用前置声明就不 include——依赖图干净是增量编译的生命线

## 相关

[[HydraLib/Documents/Structured Notes/04.软件开发/开发工具/CMake/CMake基础与现代实践|CMake基础与现代实践]] [[HydraLib/Documents/Structured Notes/04.软件开发/开发工具/CMake/cmake多模块与第三方库|CMake多模块与第三方库]] [[HydraLib/Documents/Structured Notes/04.软件开发/开发工具/CMake/学习导航|CMake目录]]
