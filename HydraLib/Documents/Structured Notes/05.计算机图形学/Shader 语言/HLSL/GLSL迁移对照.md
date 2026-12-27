# 用法

已有 GLSL 基础（见 GLSL 笔记）时，把这篇当**移植速查表**：逐节对照翻译，最后是高频 bug 清单。逐条手工移植之外，也可以走工具路线：glslang 编出 SPIR-V，再用 spirv-cross 反编译回 HLSL（保底方案）；DXC 本身不接受 GLSL 输入，核心代码仍建议手工对表翻译。

# 类型对照

| GLSL | HLSL |
|---|---|
| `vec2/3/4` | `float2/3/4` |
| `ivec2/3/4`、`uvec*`、`bvec*` | `int2/3/4`、`uint*`、`bool*` |
| `mat2/3/4` | `float2x2/3x3/4x4` |
| `matCxR`（C 列 R 行） | `floatRxC`（**行 x 列**，与 GLSL 命名互为镜像） |
| `float16_t` 系列 | `float16_t`（SM6.2+） |
| `sampler2D` | `Texture2D` + `SamplerState` 两个对象 |
| `image2D` | `RWTexture2D<>` |
| `atomic_uint` | `RWStructuredBuffer<uint>` + Interlocked |

# 限定符与接口对照

| GLSL | HLSL |
|---|---|
| `layout(location=N) in/out` | 语义 `TEXCOORDn` / `POSITION` / 自定义 |
| `gl_Position` | `: SV_Position`（VS 出）/ `gl_FragCoord` → PS 入 `SV_Position` |
| `flat out` | `nointerpolation` |
| `centroid in` | `centroid`（放语义前） |
| `layout(binding=N) uniform UBO {...}` | `cbuffer : register(bN)` |
| `layout(std140)` | cbuffer 默认打包（近似 std140，见 [[HydraLib/Documents/Structured Notes/05.计算机图形学/Shader 语言/HLSL/常量缓冲与资源绑定\|常量缓冲与资源绑定]] 差异） |
| `buffer` 块（SSBO） | `StructuredBuffer` / `RWStructuredBuffer` |
| `layout(constant_id=N) const int` | 未直接对应（SM6.6 可用全局 const + 重编译；Vulkan-DXC 支持 SPIR-V 特化常量语法） |
| `layout(push_constant) uniform` | Vulkan-DXC：`[[vk::push_constant]]` |
| `#version 450 core` | 无；编译目标 vs_6_0 决定版本 |

# 语句与运算符

| GLSL | HLSL |
|---|---|
| `M * v`（列向量右乘） | `mul(v, M)`（行向量左乘，见下"矩阵方向"） |
| `M * N`（矩阵积） | `mul(M, N)`（注意顺序要反：见下） |
| `v * v`（逐分量） | `v * v`（相同）；**矩阵 `*` 是逐分量**不是矩阵积！ |
| 无隐式窄化 | 有隐式转换（int i = 2.7 静默截断） |
| `v.xy = v.yx;` 合法 | 写入 swizzle 分量必须唯一，交换用临时变量 |
| `discard` | `discard` / `clip(x)` |

# 矩阵方向（头号移植 bug）

两边约定互为转置，三条规则：

1. **存储**：GLSL 默认列主序；HLSL 默认行主序（CPU 侧上传同一块内存时解释不同）
2. **乘法**：GLSL `M * v`（矩阵左乘列向量）↔ HLSL `mul(v, M)`（行向量左乘矩阵）——**等价的变换**
3. **链乘**：GLSL `P * V * M * v` ↔ HLSL `mul(v, mul(M, mul(V, P)))`，或先 `transpose` 一次按原顺序乘

`m[i]`：GLSL 取第 i **列**；HLSL 取第 i **行**。gl_Position 分量 `m[2].w` 之类的下标代码移植时全部要镜像。

实务建议：选一种"世界惯例"并写注释——多数引擎选"HLSL 行主序 + mul(v, M)"，从 GLSL 移植时把所有矩阵常量统一 transpose 一次（或上传时转置），乘法方向全部反转。

# 内置函数对照（浓缩版）

完整表见 [[HydraLib/Documents/Structured Notes/05.计算机图形学/Shader 语言/HLSL/5.内置函数|5.内置函数]]，最常撞的：

| GLSL | HLSL |
|---|---|
| `mix` | `lerp` |
| `fract` | `frac` |
| `inversesqrt` | `rsqrt` |
| `mod` | `fmod`（**负数行为不同**：fmod 结果符号随被除数；需要 GLSL 语义写 `x - y * floor(x/y)`） |
| `dFdx/dFdy/fwidth` | `ddx/ddy/fwidth` |
| `fma` | `mad` |
| `texture(t, uv)` | `t.Sample(s, uv)` |
| `textureLod` | `SampleLevel`（VS/CS 里必须用它） |
| `texelFetch` | `Load` |
| `textureSize` | `GetDimensions` |
| `atomicAdd` | `InterlockedAdd` |
| `subgroupAdd` 等 | `WaveActiveSum` 等 |
| — | `saturate`（clamp 0..1，HLSL 惯用） |

# 管线级差异清单

| 项 | GLSL/OpenGL | HLSL/D3D |
|---|---|---|
| 裁剪 Z | $[-1,1]$ | $[0,1]$ |
| Y 轴 | NDC 向上、纹理原点左下 | NDC 向下、纹理原点左上 |
| varying 插值 | 默认透视校正 | 同样；`nointerpolation`= flat |
| 多渲染目标 | `layout(location=n) out` 数组 | `SV_Target0..7` |
| 深度输出 | `gl_FragDepth`（需 early tests 声明反转） | `SV_Depth` / `[earlydepthstencil]` |

# 移植流程建议（ Checklist ）

1. 全局搜替换类型名（vec3→float3 …）
2. 每个阶段加输入/输出结构体 + 语义，替换 in/out 全局变量
3. 矩阵：统一 transpose 策略 + mul 方向（**单独一次提交，别和逻辑改动混着**）
4. uniform 块 → cbuffer（检查 16 字节行差异：紧凑数组改 StructuredBuffer 或手动打包）
5. texture() 族 → 对象方法（VS/CS 里的 texture() 换 SampleLevel）
6. 坐标系：投影矩阵 Z/Y 适配 + 纹理 V 翻转决策
7. 检查 mod/隐式转换/swizzle 写入三处语义差异
8. 编译期开 `/WX`（警告当错误）+ 双 API 渲染对比截图回归

# 高频移植 bug 速查

| 症状 | 根因 |
|---|---|
| 模型瘫成一团/消失 | 矩阵没转置或 mul 方向错 |
| 光照方向反了 / 法线插值怪 | 矩阵镜像问题；或 non-normalized（normalize 漏了在转置后） |
| 纹理镜像上下颠倒 | V 翻转 |
| 深度比较全错 | 裁剪 Z 范围没适配（[0,1]） |
| 循环数组索引错位 | 隐式 int/float 转换 |
| `x mod y` 负数错 | fmod 语义 |
| 效果"几乎对但不稳定" | 未初始化变量：GLSL 容忍部分路径，HLSL 未初始化值未定义——`(T)0` 全零初始化 |
