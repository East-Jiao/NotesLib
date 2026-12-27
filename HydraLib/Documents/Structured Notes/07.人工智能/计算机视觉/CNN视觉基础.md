>难度：★3☆☆☆
>前置：[[HydraLib/Documents/Structured Notes/07.人工智能/计算机视觉/空域滤波与卷积|空域滤波与卷积]]、[[HydraLib/Documents/Structured Notes/07.人工智能/计算机视觉/边缘检测与特征点|边缘检测与特征点]]

# CNN 视觉基础

## 为什么是卷积：归纳偏置的胜利

全连接网络处理 224×224×3 图像，第一层就要 150528 个权重/神经元——参数爆炸且无视图像的两大先验：**局部性**（相邻像素相关）与**平移不变性**（猫在左上还是右下都是猫）。CNN 把这两个先验「焊死」在网络结构里：

| 先验 | 对应机制 | 效果 |
|---|---|---|
| 局部性 | 卷积核只看 k×k 邻域（**感受野**） | 参数量从全局降到局部 |
| 权重共享 | 同一个核滑过全图 | 参数量再降几个数量级 + 平移等变性 |
| 层次组合 | 浅层边缘 → 中层纹理/部件 → 深层物体 | 与 [[HydraLib/Documents/Structured Notes/07.人工智能/计算机视觉/边缘检测与特征点\|边缘检测与特征点]] 的手工特征链同构，但自动学习 |

关键认知：**传统 CV 里你手工设计的滤波器组（Gabor/Sobel 簇），CNN 第一层会自己学出来**——可视化经典论文（Zeiler & Fergus 2014）证实第一层核呈现定向边缘/颜色斑点的形态。

## 卷积层的三要素

$$
\text{输出尺寸} = \frac{N + 2P - K}{S} + 1
$$

- **N**：输入尺寸，**K**：核大小，**P**：padding（补零），**S**：stride（步长）。$K=3, P=1, S=1$ 时尺寸不变；$S=2$ 时减半（下采样）
- **通道**：输入 C 通道 → 每个「输出通道」是一个 $C \times K \times K$ 的 3D 核；卷积核的数量 = 输出通道数（这是「卷积层参数」的主体）
- **1×1 卷积**：只混合通道、不看空间——便宜的通道升维/降维（bottleneck 结构的核心）

**参数量**：一层 $C_{in} \times C_{out} \times K^2$（+偏置 $C_{out}$）。对比全连接的 $H W C_{in} \times H W C_{out}$，差了几个数量级——这就是 CNN 能深的物理原因。

## 经典架构时间线（面试高频）

| 网络 | 年份 | 关键贡献 |
|---|---|---|
| LeNet-5 | 1998 | 卷积+池化+全连接的原型（手写数字） |
| **AlexNet** | 2012 | ReLU + Dropout + GPU 训练 + 数据增强，ImageNet 错误率砍半，引爆深度学习 |
| VGG-16 | 2014 | 极简哲学：全程 3×3 小核堆叠（两层 3×3 感受野=一层 5×5，参数更少非线性更强） |
| GoogLeNet | 2014 | Inception 多尺度并行分支 |
| **ResNet** | 2015 | **残差连接** $y = F(x) + x$，解决深网络退化问题，破百层 |

**ResNet 的直觉**：与其让网络硬学目标映射 $H(x)$，不如让它学**残差** $F(x) = H(x) - x$——最差情况学成恒等映射（F→0），至少不比浅层差；梯度经 shortcut 直通反向传播，解决梯度消失。这一思想后来统治了从视觉到 NLP 的一切深度网络（Transformer 里的残差流同源）。

## 池化、激活与归一化

- **MaxPool 2×2**：保留局部最强响应，尺寸减半、平移鲁棒；GPU 时代常被 stride=2 卷积替代（可学习下采样）
- **ReLU**：$\max(0, x)$，极廉价、缓解梯度消失（sigmoid 两端饱和）；变体 LeakyReLU/GELU
- **BatchNorm**：对每个通道按 batch 统计做标准化 + 可学习的缩放平移；稳定训练、允许更大学习率；推理用滑动平均（固定参数）。注意 BN 与 Dropout 早期组合有坑，现代架构常只留 BN/LN
- **Dropout**：训练期随机置零防过拟合；全连接层标配（卷积层用 Spatial Dropout）

## 训练流程与迁移学习

```cpp
// LibTorch 示例。x 为 N×3×H×W 浮点图像，y 为 N 个 int64 类别索引。
// 假设 backbone 的输出为 N×512，特征来自已训练且冻结的主干网络。
#include <torch/torch.h>
torch::nn::Linear head(512, 4);
torch::optim::Adam optimizer(head->parameters(), torch::optim::AdamOptions(1e-3));
void step(torch::Tensor features, torch::Tensor y) {
    head->train();
    optimizer.zero_grad();
    auto logits = head->forward(features.detach());
    auto loss = torch::nn::functional::cross_entropy(logits, y);
    loss.backward();
    optimizer.step();
}
```

**迁移学习**：ImageNet 预训练的通用特征（边缘/纹理/部件）对几乎所有视觉任务有效。数据少 → 冻结主干只训头；数据中等 → 低学习率整体微调。游戏行业实战：几乎没有公司从零训视觉模型，都是「预训练 + 微调 + 蒸馏剪枝上端侧」。

## 从分类到一切：CNN 作为视觉基座

分类网络去掉最后的池化+全连接，输出的特征图（如 7×7×2048）就是**通用视觉特征**，供下游一切任务使用：检测（→ [[HydraLib/Documents/Structured Notes/07.人工智能/计算机视觉/目标检测从传统到深度学习|目标检测从传统到深度学习]]）、分割（→ [[HydraLib/Documents/Structured Notes/07.人工智能/计算机视觉/图像分割|图像分割]]）、姿态估计、深度估计……以及近年 **ViT（Vision Transformer, 2020）** 把图像切 16×16 patch 当 token 序列处理，在大数据上超越 CNN——但 CNN 在小数据/端侧/低延迟场景依然是性价比之王。

## 在游戏中的应用

- **图像分类玩法**：扫现实物品触发彩蛋（「拍一只猫得 10 金币」）；垃圾分类/识花类益智游戏的核心就是分类模型。
- **玩家/主播辅助**：自动识别游戏内场景切换（加载界面/战斗中/菜单）来联动录制、打标签、触发特效。
- **美术资产管线**：风格分类器自动归档素材；用 CNN 特征做「以图搜图」找相似贴图；自动检测违规内容（隐私/版权）。
- **性能与部署**：端侧推理（NCNN/TensorRT/Metal Performance Shaders）让手机游戏内跑视觉 AI；INT8 量化 + 剪枝把 ResNet18 压到几 MB——面试聊到游戏 AI 落地时的加分项。
- **理解引擎渲染 AI**：DLSS/FSR 的超分网络（卷积 U-Net 结构）、NVIDIA 的时序降噪器——都是 CNN 在渲染端的直系应用。

## 延伸

- 卷积核的「手工版祖先」：[[HydraLib/Documents/Structured Notes/07.人工智能/计算机视觉/空域滤波与卷积|空域滤波与卷积]]
- CNN 输出的特征图怎么变成框：[[HydraLib/Documents/Structured Notes/07.人工智能/计算机视觉/目标检测从传统到深度学习|目标检测从传统到深度学习]]
- 怎么变成像素级 mask：[[HydraLib/Documents/Structured Notes/07.人工智能/计算机视觉/图像分割|图像分割]]

>参考：
> - CS231n: Convolutional Neural Networks（Stanford 官方笔记）：https://cs231n.github.io/convolutional-networks/
> - CS231n: Transfer Learning 课程材料：https://cs231n.github.io/
> - Krizhevsky et al., *ImageNet Classification with Deep CNNs* (AlexNet), NIPS 2012：https://proceedings.neurips.cc/paper/4824-imagenet-classification-with-deep-convolutional-neural-networks.pdf
> - He et al., *Deep Residual Learning* (ResNet), CVPR 2016：https://arxiv.org/abs/1512.03385
> - PyTorch torchvision models 文档：https://pytorch.org/vision/stable/models.html


C++ 示例依赖 [LibTorch](https://docs.pytorch.org/tutorials/advanced/cpp_frontend.html)，按目标平台匹配库版本、编译器 ABI 和设备。
