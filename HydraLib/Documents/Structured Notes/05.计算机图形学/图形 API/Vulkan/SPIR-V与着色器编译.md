# SPIR-V 是什么

**SPIR-V** 是 Khronos 设计的着色器**二进制中间表示**：源码（GLSL/HLSL/MSL 前端）在构建期编译成 `.spv` 字节码，驱动只消费字节码不做源码编译。

- 对比 OpenGL：GLSL 源码字符串交给驱动运行时编译——错误后置、各厂商编译器行为不一（经典兼容性坑）；SPIR-V 把编译**前移到构建期**，语义定型，驱动只做最后一层优化翻译
- 同一份 SPIR-V 可被 Vulkan / OpenGL（`GL_ARB_gl_spirv`）/ OpenCL 消费
- HLSL 也能编 SPIR-V（DXC `-spirv`），所以 Vulkan 项目可以直接写 HLSL，见 HLSL 笔记

# 编译工具

| 工具 | 来源 | 特点 |
|---|---|---|
| **glslc** | Vulkan SDK / shaderc | 用法像 clang/gcc，`-o`、`-D`、`-I`、多入口都支持；**首选** |
| glslangValidator | Khronos glslang | 资格最老，`-V` 产 SPIR-V；校验信息更啰嗦 |
| shaderc | Google | glslc 的库形态，可运行时编译（引擎热重载用） |
| DXC | Microsoft | HLSL → SPIR-V（写 HLSL 的 Vulkan 项目用） |

命令行：

```bash
glslc shader.vert -o vert.spv                       # 按 .vert/.frag/.comp 扩展名识别阶段
glslc -O shader.frag -o frag.spv                    # 优化等级（性能/体积）
glslc -DMAX_LIGHTS=4 light.frag -o light.spv        # 宏定义
glslc -fshader-entry=main_cs compute.comp -o c.spv  # 自定义入口名
dxc -T cs_6_0 -E mainCS -spirv compute.hlsl -o compute.spv   # HLSL 路线
```

CMake 集成（构建期自动编译）：

```cmake
find_program(GLSLC glslc)   # 或用官方 helper： SPIRV-Tools 的 CMake 模块
add_custom_command(OUTPUT ${CMAKE_CURRENT_BINARY_DIR}/vert.spv
    COMMAND ${GLSLC} ${CMAKE_CURRENT_SOURCE_DIR}/shader.vert -o vert.spv
    DEPENDS shader.vert)
```

# Vulkan GLSL 方言要点

写法基于 GLSL 4.50+（`#version 450`），但与 OpenGL GLSL 有几处固定差异：

```glsl
#version 450
// ① 没有纹理单元概念：显式 set/binding
layout(set = 0, binding = 0) uniform SceneUBO { mat4 viewProj; vec3 lightDir; } scene;
layout(set = 0, binding = 1) uniform sampler2D albedoTex;

// ② 顶点输入/片段输出照旧用 location
layout(location = 0) in vec3 inPos;
layout(location = 0) out vec4 outColor;

// ③ 内置变量不变：gl_VertexIndex / gl_InstanceIndex / gl_FragCoord ...
//    （注意名字是 gl_VertexIndex，OpenGL 的 gl_VertexID 在 Vulkan GLSL 里不可用）
void main() {
    outColor = texture(albedoTex, uv) * vec4(scene.lightDir, 1.0);
}
```

- `set/binding` 对应描述符布局（[[HydraLib/Documents/Structured Notes/05.计算机图形学/图形 API/Vulkan/描述符与资源绑定|描述符与资源绑定]]），驱动不再自动分配单元
- `gl_VertexIndex` 与 `gl_InstanceIndex` 语义 = OpenGL 的 `gl_VertexID` / `gl_InstanceID`
- 细分/几何阶段照旧；计算着色器照旧（见 [[HydraLib/Documents/Structured Notes/05.计算机图形学/图形 API/Vulkan/计算管线|计算管线]]）
- 扩展功能用 `#extension GL_EXT_xxx : require` 显式开启（如 subgroup、ray query）
- 推荐书写习惯：一个文件一个阶段，入口统一 `main`（管线创建时 `pName` 可改）

# ShaderModule 与特化常量

```cpp
// .spv 字节码原样进 VkShaderModule——没有编译，没有错误检查（编不过在构建期就挂了）
VkShaderModuleCreateInfo moduleInfo{};
moduleInfo.codeSize = code.size();
moduleInfo.pCode    = reinterpret_cast<const uint32_t*>(code.data());
vkCreateShaderModule(device, &moduleInfo, nullptr, &shaderModule);   // 用完即可销毁
```

**特化常量（specialization constant）**：SPIR-V 级的"模板参数"，管线创建时注入，比宏更规范：

```glsl
layout(constant_id = 0) const int NUM_SAMPLES = 4;
```

```cpp
VkSpecializationMapEntry entry{0, 0, sizeof(int)};
int value = 8;
VkSpecializationInfo spec{1, &entry, sizeof(value), &value};
stageInfo.pSpecializationInfo = &spec;   // 同一 spv 派生不同常量的管线
```

# 反射：着色器告诉宿主它要什么

手写描述符布局容易和 shader 脱节，**反射工具**能从 spv 读出全部 binding 信息：

- **spirv-reflect**（官方）：输出 JSON/结构体，描述符布局、push constant、顶点输入全自动生成
- spirv-cross：反编译回 GLSL/HLSL/MSL（跨 API 移植神器）
- glslang 的 `-V -b` 可输出 SPIR-V 二进制同时 dump 绑定信息（`-e` 指定入口）

工程做法：构建期编译 + 反射生成布局代码（或运行时反射动态组管线），杜绝"shader 改了、C++ 忘改"这类不同步 bug。

# 调试信息

```bash
glslc -g shader.frag -o frag.spv          # 保留行号/源码映射（可被 RenderDoc/Nsight 显示）
```

SPIR-V disasm 看中间码：`spirv-dis frag.spv -o frag.spvasm`（学习期偶尔看看有趣，日常不必）。

# 与 OpenGL 工作流对照

| OpenGL | Vulkan |
|---|---|
| 运行时 `glShaderSource` + `glCompileShader` | 构建期 glslc 产 `.spv` |
| `glGetShaderInfoLog` 看驱动日志 | 构建期编译器日志（统一、可 CI） |
| `layout(binding=N)` + 纹理单元号 | `layout(set, binding)` + 反射生成 |
| `glUseProgram` 切换 | ShaderModule 组进管线，`vkCmdBindPipeline` |
| uniform location 查询 | 反射 / 显式声明 |
