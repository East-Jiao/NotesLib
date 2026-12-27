# NPU与AI加速器

神经网络专用硬件的崛起：Tensor Core、量化、手机 NPU——游戏与引擎行业的 AI 算力地图。

## 为什么需要专用加速器（Amdahl 与 roofline）

```
神经网络计算 = 矩阵乘 × 海量 + 低精度可容忍
GPU 通用核心浪费在"非矩阵乘"逻辑上 → 专用 MAC 阵列（乘加单元）密度暴涨
Roofline 模型：算力/带宽的权衡——AI 负载多为访存受限（memory-bound）
  → 加速器同时堆算力（MAC 阵列）与带宽（HBM）+ 压缩数据（低精度量化）
```

## Tensor Core（NVIDIA 的矩阵引擎）

```
一个 Tensor Core = 4×4 矩阵乘加单元（FP16 输入、FP32 累加）
与 CUDA Core 的关系：Tensor Core 专跑 WMMA/MMA 指令（整块矩阵一条指令）
精度族：FP16/BF16/INT8/FP8（Hopper）——精度越低吞吐越高
稀疏加速：50% 稀疏的权重可跳过零值 → 翻倍吞吐
游戏应用：DLSS 的神经网络推理就跑在 Tensor Core 上
```

## 量化（Quantization）——部署的核心技术

```
FP32 → INT8/INT4：模型体积/带宽 ÷4~8，NPU 上速度 ×2~4
方法：
  PTQ 训练后量化（需要校准集微调少量参数）
  QAT 量化感知训练（训练时模拟量化，精度更高）
精度陷阱：激活分布的离群值 → 逐通道缩放/混合精度（敏感层保 FP16）
游戏应用：手机端超分/降噪模型 INT8 部署在 NPU
```

## 手机与终端 NPU

| 平台 | NPU | 接入方式 |
|---|---|---|
| 高通骁龙 | Hexagon DSP | SNPE / QNN SDK |
| 苹果 A/M 系列 | Neural Engine | Core ML |
| 联发科 | APU | NeuroPilot |
| 华为 | 达文西 NPU | CANN/MindSpore Lite |

```
调度框架：NNAPI（Android）/ Core ML（iOS）/ ONNX Runtime 路由
游戏用例：超分（XeSS mobile 类）、语音识别、截图智能、NPC 语音
约束：NPU 与 GPU 的带宽/散热共享——特效叠加要预算（见 [[移动端渲染优化]]）
```

## 服务器 AI 推理与游戏行业的交集

```
AI NPC：大语言模型推理（GPU 服务器）→ 对话式 NPC；token 流回客户端
AIGC 资产：材质/贴图/动画生成（训练在数据中心，应用在引擎）
反作弊：服务器端行为模型推理
运维现实：推理服务的显存管理/batching/量化——与引擎优化同源（带宽/延迟/预算）
```

## 硬件趋势（谈资）

```
数据流架构（dataflow）：近存计算（PIM）突破访存墙
Chiplet：算力小芯粒拼装（MI300/Blackwell NV-HBI）
可重构：FPGA 用于低延迟定制加速（高频交易/原型）
光子计算：远期
```

## 面试高频

- Tensor Core 和 CUDA Core 的区别？什么时候用哪个？（矩阵块指令 vs 通用；AI 用 TC）
- 量化的原理与两类方法？（低精度表示；PTQ/QAT；离群值问题）
- Roofline 模型怎么指导优化？（算术强度 vs 机器平衡点；memory-bound 先降带宽）
- 手机上 AI 功能走 NPU 还是 GPU？（专用度/带宽/散热/框架路由）
- 游戏行业哪些场景已经吃到 AI 加速红利？（DLSS/AIGC 资产/AI NPC）

## 延伸

- 推理引擎底层：[[HydraLib/Documents/Structured Notes/07.人工智能/01.机器学习与深度学习基础/学习导航| 深度学习]]（AI 板块）
- 移动预算：[[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/移动端渲染优化|移动端渲染优化]]（渲染管线）
