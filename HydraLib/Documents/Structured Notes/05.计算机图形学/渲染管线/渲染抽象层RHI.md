# 渲染抽象层RHI

RHI（Render Hardware Interface）把 D3D12 / Vulkan / Metal 的差异关在接口后面——渲染岗面试的架构题主场。

## 核心对象模型（对齐现代 API）

```cpp
// 设备与对象：句柄化 + 描述符创建
struct DeviceDesc { bool raytracing; uint32_t framesInFlight; };
struct BufferDesc  { uint64_t size; BufferUsage usage; MemoryType mem; };
struct TextureDesc { uint32_t w, h, depth; Format fmt; TextureUsage usage; uint16_t mips; };
struct PipelineDesc {                      // PSO：全部状态一次给齐
    Shader vs, ps; VertexLayout layout;
    RasterState raster; DepthState depth; BlendState blend[8];
    Format rtFormats[8]; uint8_t rtCount;
};

class RHI {
public:
    virtual BufferHandle   CreateBuffer(const BufferDesc&) = 0;
    virtual TextureHandle  CreateTexture(const TextureDesc&) = 0;
    virtual PipelineHandle CreatePipeline(const PipelineDesc&) = 0;   // 昂贵，要缓存
    virtual CmdList*       GetCmdList(QueueType) = 0;
    virtual void           Submit(Span<CmdList*>, FenceSignal) = 0;
};
```

- **PSO 不可变**：改一个混合状态 = 新建 PSO → 引擎必须做 PSO 缓存（哈希 PipelineDesc）与预热（见 [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/资源管线/材质与着色器资产|材质与着色器资产]]）
- **命令录录制（CmdList）**：`BeginPass(renderTargets) → SetPipeline → BindResources → Draw → EndPass`——无全局状态机，全显式

## 资源状态与屏障

```cpp
// 资源生命周期内的状态机（显式 API 要求程序员声明）
Texture: Undefined → RenderTarget → ShaderResource → TransferDst → ...
Barrier: { resource, before, after, queue }   // 状态切换时提交
```

- 手写屏障极易错（漏屏障 = 数据竞争 = 花屏）→ **FrameGraph 自动生成**（见 [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/渲染架构与帧流程|渲染架构与帧流程]]）
- 隐式 API（OpenGL/Metal 部分场景）由驱动推断——性能不可控

## 内存与上传

| 堆类型 | 访问 | 用途 |
|---|---|---|
| Default/DeviceLocal | 仅 GPU | 常驻纹理/网格（最终住所） |
| Upload/HostVisible | CPU 写 GPU 读 | staging：先写这里再 CopyCommand 搬运 |
| Readback | GPU 写 CPU 读 | 像素回读、GPU 耗时 |

- 上传路径：`CPU 写 staging → cmd: CopyBufferToImage（staging→default）→ 帧末释放 staging`
- 大纹理分块上传限流（见 [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/资源管线/资源加载与异步IO|资源加载与异步IO]]）；瞬态 RT 用 placed resource / aliasing 省显存

## 抽象的代价与取舍（架构题）

| 方案 | 优点 | 代价 |
|---|---|---|
| 虚接口（每后端一个类） | 模块清晰、可运行时切换 | 虚调用（帧级调用可忽略）、间接层厚 |
| 编译期后端（宏/模板） | 零开销 | 编译慢、后端代码互相污染 |
| 混合（UE RHI） | 热路径直通 + 平台宏 | 复杂度最高 |

- 抽象粒度黄金律：**对齐"最低公分母的现代能力"**（命令录制/显式同步/描述符），漏出的平台特性用扩展接口（`QueryFeature(Raytracing)`）+ 专用旁路
- OpenGL 式全局状态机抽象是反模式：D3D12 上无法高效实现（状态验证与翻译开销）

## 面试高频

- RHI 为什么不抽象成 OpenGL 风格？（现代 API 是显式命令+显式同步，状态机抽象做不出性能）
- PSO 是什么？为什么贵？怎么管？（全管线状态打包编译；创建昂贵；哈希缓存+预热+盘上缓存）
- 屏障（Barrier）漏了会怎样？（读写竞争/数据损坏；框架自动化生成是正解）
- 上传堆和默认堆为什么要分开？（CPU 可写内存与 GPU 最优内存物理上不同；staging copy 模式）

## 延伸

- 命令如何被多线程填充：[[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/多线程渲染|多线程渲染]]
- 资源状态与 FrameGraph：[[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/渲染架构与帧流程|渲染架构与帧流程]]
