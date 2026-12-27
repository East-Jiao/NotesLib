# 0. 学习地图（先读我）

**Transformer 是现代 AI 的事实标准架构**：ChatGPT、GPT-4、BERT、LLaMA、Qwen、DeepSeek、Sora、AlphaFold2……底座全是它。本笔记核心来自论文 *Attention Is All You Need*（Vaswani et al., 2017，NeurIPS）及其后续综述与拓展论文（文末参考文献），按"**直觉 → 机制 → 演进 → 前沿**"四层展开。

**三遍读法**（适合零基础到能面试）：
1. **第一遍建立整体**：只读 §1 背景 → §2 架构总览 → §4 注意力（先不看公式推导），理解"数据怎么流"
2. **第二遍吃透核心**：精读 §4~§6，把每个"为什么"想通（为什么除以 √d_k、为什么要多头、为什么要 mask）
3. **第三遍拓宽视野**：§7~§10 演进与前沿，建立模型谱系和效率认知

**前置知识**：矩阵乘法、softmax、交叉熵、RNN/seq2seq 的基本概念（不精也没关系，§1 会补动机）。

> 一句话剧透：**Transformer = 抛弃循环结构、完全靠"注意力"让序列中每个位置直接互相交流的深度网络**。它的两个立身之本：①任意两位置一步可达（长程依赖好）②天然并行（训练快）——这两点让它成为可无限堆料的"积木"，从而有了大模型时代。

---

# 1. 背景与动机：为什么需要 Transformer

## 1.1 前 Transformer 时代的三座大山

2017 年之前的序列建模主力是 RNN/LSTM/GRU（常配合 seq2seq 编码器-解码器框架做翻译），存在三个结构性问题：

| 问题 | 说明 | 后果 |
|---|---|---|
| **顺序计算，无法并行** | t 时刻的隐状态依赖 t-1：$h_t = f(h_{t-1}, x_t)$ | 训练必须一步步来，GPU 利用率低，模型做不大 |
| **长程依赖衰减** | 两个相距 n 步的词，信息要传 n 步（路径长度 O(n)），途中不断被压缩/遗忘 | "The cat **that chased the mouse** **was** hungry" 里 was 要记住隔着很远的 cat |
| **梯度消失/爆炸** | 反向传播沿时间步连乘 | 深层时序网络难训练 |

## 1.2 注意力的起源：先有注意力，后有 Transformer

- **2014 年 Bahdanau et al.** 在机器翻译中提出**注意力**：解码每个词时，"回头看"编码器所有时间步、按相关度加权取信息，解决固定长度向量的信息瓶颈。**但 RNN 骨架还在**
- 2015 年 Luong 简化为乘性打分；2016 年起出现"自注意力"雏形（LSTMN、Decomposable Attention）
- **2017 年**，8 位 Google 研究员干脆问了一个激进的问题：*既然注意力这么好用，**把 RNN 也扔掉，只用注意力**行不行？*——答案是行，这就是论文标题 **Attention Is All You Need** 的含义

> 该论文现在是 AI 史上引用量最高的论文之一（引用超十万次）。2017 年它只是个翻译模型；2020 年 GPT-3 之后，它成了整个大模型时代的地基。

## 1.3 核心思想一句话

> **让序列里的每个位置，通过"查询-匹配-加权取值"的方式，直接看到所有其他位置**——距离为 0 的信息路径 + 完全并行的计算 + 对序列长度恒定的常数步操作。

---

# 2. 整体架构总览

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/Transformer整体架构.png|560]]

原论文是**编码器-解码器（Encoder-Decoder）**结构，面向机器翻译（源语言 → 目标语言）：

| 部分 | 结构 | 作用 |
|---|---|---|
| **编码器** | N=6 个相同层堆叠，每层 = 多头自注意力 + 前馈网络（各配残差+LayerNorm） | 把输入序列编码成一组**上下文相关的表示**（双向：每个词能看全句） |
| **解码器** | N=6 个相同层堆叠，每层 = **掩码**多头自注意力 + 交叉注意力 + 前馈网络 | **自回归生成**：一边看"已生成的目标词"（只能看过去，靠掩码），一边通过交叉注意力查询编码器输出 |
| **输入侧** | 词嵌入 ×√d_model，再**加上位置编码** | 注意力本身不知道词序，位置信息必须显式注入（§3） |
| **输出侧** | Linear（映射到词表大小）+ Softmax | 得到下一个 token 的概率分布 |

### 数据流走一遍（翻译"我爱你"→"I love you"）

```plaintext
源 token [我, 爱, 你]
  → 嵌入+位置编码 → (3, 512) 矩阵          # d_model=512，每个词一个 512 维向量
  → 编码器 6 层反复"互相交流" → 记忆 memory (3, 512)
目标 token [<s>, I]（右移一位：此刻只生成了 I）
  → 嵌入+位置编码 → 解码器
      ├ 掩码自注意力：I 只能看 <s> 和 I（看不到未来）
      ├ 交叉注意力：用 I 的 Q 去查 memory 里的 K/V → 该对齐"爱"
      └ 前馈网络加工
  → Linear + Softmax → 词表概率 → "love"
```

**所有维度都恒定于 d_model**（512），序列长度 n 只影响注意力矩阵大小——这是它便于堆叠和扩展的关键设计。

---

# 3. 输入表示：词嵌入与位置编码

## 3.1 分词与嵌入

- 文本先经**分词器**变成 token 序列：原论文用 BPE（37000 词，英德）/ word-piece（32000，英法）；GPT-2 之后流行**字节级 BPE**，任何文本都能编码
- 每个 token 查一个**可学习的嵌入矩阵** $E \in \mathbb{R}^{V \times d_{model}}$ 得到向量
- 细节：嵌入要 **乘以 $\sqrt{d_{model}}$**——词嵌入初始值较小，放大后与位置编码量级匹配，训练更稳
- 原论文里**编码器、解码器、输出投影三层共享同一个嵌入矩阵**（weight tying，省参数且效果好），这一传统保留至今

## 3.2 为什么必须"注入"位置信息

注意力的核心运算是集合式的加权求和——**打乱输入顺序，输出完全不变**。但语言顺序就是语义："狗咬人"≠"人咬狗"。所以要把"第几个位置"编码进向量。

## 3.3 原论文方案：正弦位置编码（Sinusoidal PE）

$$PE_{(pos,\,2i)} = \sin\left(\frac{pos}{10000^{2i/d_{model}}}\right), \qquad PE_{(pos,\,2i+1)} = \cos\left(\frac{pos}{10000^{2i/d_{model}}}\right)$$

- $pos$ 是位置（0,1,2,…），$i$ 是维度对编号，偶数维用 sin、奇数维用 cos
- **直觉：像很多根周期不同的时钟指针**。低维指针转得快（周期 ~2π），高维指针转得极慢（周期最长 10000·2π）。任意位置的"指纹"由 512 根指针的相位组合唯一确定

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/位置编码.png|560]]

**三个巧妙性质**：
1. **不同位置编码不同**，且不依赖训练数据（可外推到训练时没见过的更长序列）
2. **相对位置可线性表示**：$PE_{pos+k}$ 是 $PE_{pos}$ 的线性变换（旋转角度与 k 成正比），模型容易学到"下一个词"这类相对关系
3. 有界（−1~1），与词嵌入量级相配

原论文实验：**正弦编码与可学习编码效果几乎一样**（消融 (E)），但正弦版免费获得外推能力。

## 3.4 位置编码的演进（很重要，现代大模型全在这条线上）

| 方案 | 代表模型 | 思想 | 优缺点 |
|---|---|---|---|
| 正弦（绝对） | 原论文 Transformer | sin/cos 多频率组合 | 免费、可外推；绝对位置，不含相对信息于打分中 |
| 可学习绝对 | GPT-2、BERT | 每个位置学一个向量，加在嵌入上 | 简单有效；**长度硬编码**，不能外推 |
| 相对位置编码 | Transformer-XL、T5 bias | 在注意力打分里加"相对距离"项 | 更符合语言直觉；实现各异（T5 用分桶的可学习偏置） |
| **RoPE 旋转位置编码** | **LLaMA、Qwen、DeepSeek、PaLM…（现代 LLM 事实标准）** | 把 Q/K 向量按位置旋转角度 $m\theta$：内积结果只依赖**相对位置差** | 兼容注意力数学（只改 Q/K，不改 V）、可配合位置插值扩展上下文 |
| ALiBi | BLOOM、MPT | 直接在注意力分数上减 $m\cdot|i-j|$（越远罚越多） | 无需训练参数，长度外推最好之一 |

> **记忆锚点**：PE 的进化方向 = 从"加在输入上的绝对位置" → "直接编码相对位置于注意力计算中"（RoPE/ALiBi），因为语言建模本质关心相对关系。

---

# 4. 注意力机制（核心中的核心）

## 4.1 直觉：图书馆查资料

每个 token 发起一次"查资料"：

| 概念 | 类比 | 数学来源 |
|---|---|---|
| **Query（查询）** | 我要找什么（检索词） | 当前 token 的表示 × $W^Q$ |
| **Key（键）** | 每本书的标签/索引 | 所有 token 的表示 × $W^K$ |
| **Value（值）** | 书的正文内容 | 所有 token 的表示 × $W^V$ |
| 注意力权重 | 检索词与各标签的匹配度（归一化） | softmax 打分 |
| 输出 | 按匹配度把正文加权混合 | $\sum$ 权重 × V |

> 关键洞察：**Q、K、V 都是同一个输入向量经三种不同线性变换得到的**——"我该关注谁（Q）""谁能吸引我（K）""我提供什么内容（V）"三者解耦，比直接用原始向量互相算相似度灵活得多。

## 4.2 缩放点积注意力：逐步计算

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/缩放点积注意力.png|520]]

$$\mathrm{Attention}(Q, K, V) = \mathrm{softmax}\left(\frac{QK^T}{\sqrt{d_k}} + M\right)V$$

设序列长 n，每头维度 $d_k$（=64），矩阵形状：

| 步骤 | 运算 | 形状 | 说明 |
|---|---|---|---|
| ① 打分 | $QK^T$ | (n, dk)·(dk, n) = **(n, n)** | 第 i 行 = 位置 i 对所有位置的原始相关性分数 |
| ② 缩放 | ÷ $\sqrt{d_k}$ | (n, n) | 见 §4.3 |
| ③ 掩码 | + M | (n, n) | 不该看的位置置 −∞（§4.4），可选项 |
| ④ 归一化 | softmax（按行） | (n, n) | 每行变成和为 1 的**注意力分布** |
| ⑤ 加权求和 | × V | (n, n)·(n, dk) = (n, dk) | 每个位置输出 = 按注意力权重混合所有位置的 V |

**手算迷你示例**（3 个 token，$d_k=2$，仅示意 softmax 效果）：

```plaintext
Q = [1, 0]   K = [[1,0],[0,1],[1,1]]   V = [[10,0],[0,10],[5,5]]
     [0, 1]

① QK^T 行1 = [1, 0, 1]     （token1 对三者的原始分）
② ÷√2 → [0.71, 0, 0.71]
④ softmax → [0.41, 0.18, 0.41]     ← 每行和为 1
⑤ 输出行1 = 0.41·[10,0] + 0.18·[0,10] + 0.41·[5,5] = [6.15, 3.85]
   （token1 的新表示 = 主要融合了 token1 和 token3 的信息）
```

## 4.3 为什么除以 √d_k？（高频面试题）

**Q·K 是两个 d_k 维向量的点积**。设分量独立、均值 0、方差 1，则：

$$q \cdot k = \sum_{i=1}^{d_k} q_i k_i \;\Rightarrow\; \text{方差} = d_k$$

即 $d_k=64$ 时，点积的标准差约 8，数值随维度**系统性变大** → 大数值进 softmax 后趋近 one-hot（一个位置抢走全部权重，其他接近 0）→ **梯度趋近 0，学不动**。

除以 $\sqrt{d_k}$ 把方差拉回 1，让 softmax 始终工作在梯度健康的"软"区间。这是**必要设计**，不是可有可无的数值技巧。

> 记忆锚点：**点积方差 = 维度；除以 √维度 = 方差归一**。

## 4.4 两种掩码（Mask）

| 掩码 | 用在哪 | 做什么 |
|---|---|---|
| **Padding 掩码** | 编码器、解码器 | 批处理时短句补的 `<pad>` 无意义，把它们在注意力中的分数置 −∞，禁止关注 |
| **因果掩码（Causal / Look-ahead）** | 解码器自注意力 | 生成第 t 个词时**不能偷看未来**：把分数矩阵**上三角**置 −∞。没有它，训练时模型直接抄答案，推理时却没有答案可抄 |

### 为什么可以用"掩码"并行训练？
自回归生成看似必须逐词进行，但训练时**把完整目标序列一次喂入 + 因果掩码**：位置 i 只能看到 <i，因此每个位置都在做"给定前文预测下一词"的合法任务 → 一次前向 = n 个训练信号。这是 Transformer 训练效率的核心魔法。

## 4.5 多头注意力（Multi-Head Attention）

一次注意力只能学一种"关注模式"。**把 d_model 拆成 h 份，每份独立做一次注意力，再拼接**：

$$\mathrm{MultiHead}(Q,K,V) = \mathrm{Concat}(\mathrm{head}_1,\dots,\mathrm{head}_h)\,W^O$$
$$\mathrm{head}_i = \mathrm{Attention}(QW_i^Q,\; KW_i^K,\; VW_i^V)$$

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/多头注意力.png|520]]

- 原论文：h=8，每头 $d_k=d_v=512/8=64$。**总计算量与单头全维注意力相当**（每头维度变小），但表达能力更强
- 不同头自发分工：有的头盯**相邻词（局部语法）**、有的头追踪**指代关系**、有的头关注**标点/位置模式**（后续可视化研究证实，如 "What Does BERT Look At?"）
- 消融 (A)：**h=1 比最佳设置差 0.9 BLEU**（开发集 24.9 vs 25.8）；头太多（h=32）也会变差——每头维度太小，打分不精确

### 为什么不做一个"大注意力"？
多头 = **在多个子空间同时学多种关系**，且每头独立低维投影起到类似"集成"的正则作用。类比 CNN 的多个卷积核各检测一种特征。

## 4.6 注意力在架构中的三种用法（原论文表 1 下的核心设计）

| 用法 | Q 来自 | K、V 来自 | 作用 |
|---|---|---|---|
| **编码器自注意力** | 编码器输入 | 同左 | 每个源词看全部源词（双向），建立上下文表示 |
| **解码器掩码自注意力** | 解码器输入 | 同左 | 已生成部分内部互看，但**只能看过去** |
| **交叉注意力（Cross-Attention）** | 解码器当前状态 | **编码器输出 memory** | 生成每个目标词时"查询"源句该对齐哪里——机器翻译的对齐关系由此自动学出 |

> 交叉注意力是 Encoder-Decoder 架构的灵魂；Decoder-only 模型（GPT）没有这一层，Encoder-only（BERT）没有解码器，见 §7。

## 4.7 注意力到底学到了什么？

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/注意力热力图.png|420]]

注意力权重可视化显示模型自发学会了**指代消歧、句法依存、语义关联**。注意：权重只是"给 V 的加权系数"，它是可解释的**线索**而非完整解释（V 的高维混合、多头的叠加远比一张热力图复杂）。

## 4.8 复杂度账本：为什么又快又贵（原论文 Table 1）

| 层类型 | 每层计算量 | 顺序操作（能否并行） | 最大信息路径 |
|---|---|---|---|
| **自注意力** | $O(n^2 \cdot d)$ | **O(1) ✅ 完全并行** | **O(1) ✅ 一步直达** |
| 循环（RNN） | $O(n \cdot d^2)$ | O(n) ❌ 逐步串行 | O(n) ❌ |
| 卷积（k 核） | $O(k \cdot n \cdot d^2)$ | O(1) | $O(\log_k n)$ |
| 受限自注意力 | $O(r \cdot n \cdot d)$ | O(1) | O(n/r) |

- **赢在**：序列内任意两位置一步互通（长程依赖）+ 训练可全并行（GPU 吃满）
- **代价**：计算量随长度**平方增长**（n=1万 → 1 亿次两两配对），这是 §8 全部效率研究的出发点

## 4.9 注意力变体速览（打分函数层面）

| 变体 | 打分 | 备注 |
|---|---|---|
| 加性注意力（Bahdanau） | $v^T \tanh(W_q q + W_k k)$ | 有参数、小维度常用；不能矩阵化并行 |
| 点积注意力 | $q \cdot k$ | 快；原论文选择 |
| **缩放点积** | $q\cdot k/\sqrt{d_k}$ | Transformer 标准答案 |
| 双线性/硬注意力等 | — | 硬注意力（选 1 个位置）不可导被淘汰；软注意力（加权所有）成为主流 |

---

# 5. 其余组件：FFN、残差、归一化

## 5.1 前馈网络 FFN（Feed-Forward Network）

$$\mathrm{FFN}(x) = \max(0,\; xW_1 + b_1)W_2 + b_2$$

- **逐位置（position-wise）**独立施加：每个 token 各自过同一个两层 MLP（512→2048→512），中间 ReLU（原论文）
- 参数占比大：两层矩阵共 $512 \times 2048 \times 2 \approx 2.1M$ / 层，**约占总参数 2/3**
- **FFN 不是配角**：Geva et al. (2021) 指出 FFN 本质是**键值记忆库**——第一层 W1 的每行像一个"输入模式探测器"（key），第二层 W2 的每列是相应"知识输出"（value）；事实性知识大量存储于此
- **激活函数演进**：ReLU（原论文）→ GELU（BERT/GPT）→ **SwiGLU**（LLaMA/现代 LLM：$\mathrm{Swish}(xW_1)\otimes xW_3$ 再乘 $W_2$，门控双分支；为保持参数量，隐藏维取 $\approx \frac{8}{3}d_{model}$ 而非 4 倍）

## 5.2 残差连接（Residual Connection）

$$x \mapsto x + \mathrm{Sublayer}(x)$$

- 每个子层的输出**加回**输入再归一化。原论文整个网络"高度"不变（d_model 恒定），梯度可经恒等支路直达浅层
- 深层网络（几十上百层）没有它几乎训不动——Transformer 能堆到 100+ 层全靠它

## 5.3 层归一化 LayerNorm：Post-LN vs Pre-LN（架构分水岭）

| | Post-LN（原论文） | Pre-LN（GPT-2 起） |
|---|---|---|
| 位置 | `x + Sublayer(LN(x))` 之后归一化：`LN(x + Sublayer(x))` | 先归一化再进子层：`x + Sublayer(LN(x))` |
| 梯度 | 深层不稳定，**必须小学习率 + warmup** | 梯度可无损回传，**训练稳定** |
| 现状 | 历史方案（对浅层有效） | **现代 LLM 标准配置** |

后续简化：**RMSNorm**（Zhang & Sennrich, 2019，LLaMA 在用）——去掉均值中心化，只按均方根缩放，省计算效果不降。再深的网络可用 DeepNorm（微软，撑到 1000 层）。

> 记忆锚点：看一个模型多新，先看它 **Pre-LN 还是 Post-LN**、**LayerNorm 还是 RMSNorm**。

## 5.4 训练期的两个"反直觉"正则

- **Dropout 0.1**：加在每个子层输出（进残差前）以及"嵌入+位置编码"上；big 模型用 0.3。消融 (D)：没有 dropout 会明显过拟合
- **标签平滑 ε=0.1**：把 one-hot 目标改成"0.9 给正确词 + 0.1 摊给全词表"。**副作用：困惑度（PPL）变差**；**收益：BLEU 与准确率更好**——它强迫模型保持不确定性，生成时更稳健

---

# 6. 原论文训练细节与实验结论

## 6.1 超参数（原论文 Table 3 的 base / big）

| 超参 | base | big | 含义 |
|---|---|---|---|
| N（层数） | 6 | 6 | 编/解码器各 6 层 |
| $d_{model}$ | 512 | 1024 | 隐藏维度 |
| $d_{ff}$ | 2048 | 4096 | FFN 中间层（4×d_model） |
| h（头数） | 8 | 16 | 每头 64 维 |
| $d_k=d_v$ | 64 | 64 | |
| dropout | 0.1 | 0.3 | |
| 标签平滑 | 0.1 | 0.1 | |
| 训练步数 | 100K | 300K | |
| 参数量 | ~65M | ~213M | |

## 6.2 优化器与学习率调度（Noam warmup，今天还在用）

Adam（$\beta_1=0.9,\ \beta_2=0.98,\ \epsilon=10^{-9}$），学习率：

$$lrate = d_{model}^{-0.5} \cdot \min\left(step^{-0.5},\; step \cdot warmup\_steps^{-1.5}\right), \quad warmup=4000$$

- 前 4000 步**线性升温**（Post-LN 深层网络初期梯度不稳，直接大学习率会崩）
- 之后按 $step^{-0.5}$ 衰减

## 6.3 训练规模（2017 年视角）

- 数据：WMT14 英→德 450 万句对（BPE 37K）；英→法 3600 万句对
- 硬件：**8× NVIDIA P100**；batch ≈ 25000 源 token + 25000 目标 token
- base 10 万步约 **12 小时**；big 30 万步 **3.5 天**——当时已属"便宜"，为日后规模爆炸埋下伏笔

## 6.4 结果

| 任务 | 此前最佳（含集成） | Transformer base | Transformer big |
|---|---|---|---|
| WMT14 英→德 BLEU | 26.3 | 27.3 | **28.4** |
| WMT14 英→法 BLEU | — | 38.1 | **41.8**（单模型当时 SOTA） |

单模型超过以往所有集成系统 2 BLEU 以上，且泛化到英语成分句法分析也 SOTA。

## 6.5 消融实验结论（Table 3，结论比数字重要）

| 消融 | 结论 |
|---|---|
| (A) 头数 | **单头明显变差（h=1 掉 0.9 BLEU）**；h=8~16 较优；头过多（32）也降——每头维度太小 |
| (B) 每头维度 d_k | 缩小 d_k 变差 → 注意力打分需要足够容量 |
| (C) 模型大小 | **越大越好**（big 全面占优）→ 直接预示了"大力出奇迹"时代 |
| (D) dropout | 去掉严重过拟合 |
| (E) 正弦 vs 可学习 PE | **几乎无差别**（但正弦免费送外推） |
| (F) 标签平滑 | PPL 变差、BLEU/准确率变好 |

---

# 7. 三大架构范式与模型谱系

## 7.1 一张图看懂

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/三种架构范式.png|560]]

| 范式 | 注意力 | 预训练目标 | 代表 | 擅长 |
|---|---|---|---|---|
| **Encoder-only** | 双向 | 掩码语言建模 MLM（完形填空）：BERT 随机遮 15% 词（80% 换 [MASK] / 10% 随机 / 10% 不变） | BERT、RoBERTa、DeBERTa | **理解**：分类、NER、检索/ embedding |
| **Decoder-only** | 因果单向 | 自回归下一词预测 | GPT 系列、LLaMA、Qwen、DeepSeek、Mistral | **生成**：对话、写作、代码、推理 |
| **Encoder-Decoder** | 编码双向 + 解码单向 + 交叉 | span 去噪 / seq2seq | T5、BART、mT5 | 翻译、摘要等输入输出都"成序列"的任务 |

## 7.2 为什么大模型时代 Decoder-only 胜出？

1. **训练信号密度高**：每个位置都产生一个预测损失；BERT 式 MLM 只在 15% 被遮位置有信号
2. **架构简单 = 好扩展**：没有交叉注意力，结构统一（一块积木重复堆），工程与并行都简单
3. **与 KV cache 天然契合**（§8.5）：生成时历史只增不改，缓存友好
4. **上下文学习（in-context learning）**：GPT-3（175B，96 层，d=12288，96 头）发现大 decoder-only 模型不看梯度、凭 prompt 少样本即可学新任务——能力随规模涌现
5. 经验：同样数据量下 decoder-only 扩展性最好（T5 曾证明 enc-dec 高效，但在超大规模上 decoder-only 成了工程最优解）

## 7.3 走出 NLP：ViT（An Image is Worth 16×16 Words, 2020）

- 图片切成 **16×16 像素块**，每块拉平投影成一个"词"向量（224×224 图 → 196+1 个 token，加 [CLS]）
- 与 NLP Transformer **几乎零改动**通用 → 证明架构可以"模态无关"；如今多模态大模型（图文、视频、音频 token 化）全部沿用此思想
- 代价：先验少 → 需要 **JFT-300M 级大数据预训练**才超过 CNN；小数据上 CNN 的归纳偏置仍占优。层级化变体（Swin）解决了密集预测的适配问题

---

# 8. 效率演进：让注意力跑得更远（综述：Tay et al. 2020）

## 8.1 问题：O(n²) 的三重账单

序列长度翻倍 → 打分矩阵**四倍**（算力）、显存同四倍、且训练时 n×n 矩阵必须显式驻留显存。上下文 2K → 128K 的历史，就是一部"驯服平方"的历史。

## 8.2 稀疏注意力：少算一些配对（近似）

| 模型 | 模式 | 复杂度 |
|---|---|---|
| Sparse Transformer (2019) | 跨步 + 局部固定模式 | O(n√n) |
| Longformer (2020) | 滑动窗口（局部）+ 少数全局 token | O(n)，支持 4K+ |
| BigBird (2020) | 窗口 + 全局 + 随机连接 | O(n)，且理论上仍是图灵完备的通用近似器 |

## 8.3 线性 / 核方法：换掉 softmax 的指数内积（近似）

- **Linear Transformer**（Katharopoulos 2020）：用核函数 $\phi(q)\phi(k)^T$ 替换 exp 内积，把 $\mathrm{softmax}(QK^T)V$ 重排成 $\phi(Q)(\phi(K)^TV)$ → 利用结合律变 **O(n)**，甚至可写成 RNN 递推形式
- **Performer**（2020）：随机特征无偏近似 softmax 核，数学上可证明收敛
- 代价：近似 softmax 在精度敏感任务上常掉点，长文本检索类任务尤其吃亏

## 8.4 FlashAttention：不改数学，只改 IO（**精确**，工业标配）

**关键洞察：注意力慢不在算，而在显存搬运**（GPU 显存 HBM 慢、片上 SRAM 快 10 倍以上；朴素实现要把 n×n 矩阵写回 HBM）。

- **分块计算（tiling）+ online softmax**：把 Q/K/V 切小块放进 SRAM，逐块滚动算，softmax 用"运行最大值+累加和"增量修正，**从不物化 n×n 矩阵**
- 结果：**精确等价**（非近似），显存 O(n²)→O(n)，实测 2~4 倍加速；FlashAttention-2 再快约 2 倍，FA-3 用上 Hopper 硬件特性
- 意义：不改变 Transformer 数学，纯系统层优化就买到了"更长上下文"——2017 架构与 2024 系统工程的分工典范

## 8.5 推理侧：KV Cache 与"多头瘦身"（MQA / GQA / MLA）

自回归解码每个新词都要用全部历史的 K/V → **把历史的 K/V 缓存下来**（KV cache），避免重算。但缓存显存 = 2 × 层数 × n × $d_{model}$ × batch，**长上下文/大 batch 时比模型权重还大** → 必须给"每个查询头独享一份 K/V"瘦身：

| 方案 | 做法 | 代价/收益 | 使用者 |
|---|---|---|---|
| MHA 多头 | 每头独立 K/V | 质量基准；缓存最大 | 原论文、GPT-2 |
| **MQA**（Shazeer 2019） | 所有查询头**共享 1 份** K/V | 缓存缩 h 倍；质量略降 | PaLM、早期一些模型 |
| **GQA**（Ainslie 2023） | 分组共享（如 64 查询头 → 8 组） | 缓存缩 8 倍，**质量≈MHA**（把已有 MHA 权重"上训" 5% 算力即可转换） | **LLaMA-2-70B、LLaMA-3、Mistral** |
| **MLA**（DeepSeek-V2/V3） | 把 K/V 联合**低秩压缩**进一个潜向量，用后再解耦（专门处理 RoPE） | 缓存缩至 MHA 的约 5%~13%，质量不降 | **DeepSeek-V2 / V3** |

## 8.6 长上下文的其他招

- **位置编码外推/插值**：RoPE 线性插值（PI）、NTK 感知缩放、YaRN——让训在 4K 的模型用到 128K+ 而几乎不重训
- 滑动窗口注意力（Mistral：局部窗口 + 层间滚动继承远距信息）
- 上下文规模史：GPT-3 2K → GPT-4 8K/32K → 128K 常见 → Gemini 系 1M~10M
- 系统配套：PagedAttention（vLLM，显存分页管理 KV）大幅提升吞吐；投机解码（小模型起草 + 大模型并行验证）无损 2~3 倍解码加速；量化（INT8/INT4）压缩权重与 KV

> 记忆锚点：**训练看 FLOPs（FlashAttention 解决搬运），推理看显存带宽（KV cache 是主战场）**。

---

# 9. 缩放定律：Transformer 为什么能"变大变强"

## 9.1 两条经验定律

- **Kaplan et al. 2020（OpenAI）**：损失随参数量、数据量、算力呈**幂律**平滑下降，跨多个数量级成立；当时结论"优先堆参数"
- **Chinchilla 修正（Hoffmann et al. 2022, DeepMind）**：同等算力下，**数据也应等比例扩**——最优配比约 **每个参数 20 个 token**。用 70B 模型 × 1.4T token 打败了 280B 的 Gopher 和 175B 的 GPT-3 → "GPT-3 们其实都训练不足"

## 9.2 涌现能力（Emergent Abilities）

规模跨过某个阈值后，一些在小模型上接近随机的任务（多步算术、指令跟随、思维链推理）突然可用——这是"大力出奇迹"的实证基础，也是"模型是否越大越好"争论的核心（涌现是否只是度量方式造成的假象仍有讨论）。

## 9.3 规模化时间线（感受增长速度）

```plaintext
2017 Transformer   65M~213M   翻译
2018 BERT-Large   340M        理解
2018 GPT-1        117M        生成
2019 GPT-2        1.5B        少样本初现
2020 GPT-3        175B        上下文学习（in-context learning）
2021 Switch       1.6T(MoE)   稀疏化：参数大 ≠ 计算大
2022 ChatGPT      RLHF 对齐 → 面向用户
2023~ LLaMA/Qwen/DeepSeek 开源生态 + MoE + 长上下文 + 多模态
```

---

# 10. 架构前沿：MoE、挑战者与混合架构

## 10.1 混合专家 MoE（Mixture of Experts）：稀疏激活

**替换 FFN 为 N 个"专家"FFN + 一个路由器**，每个 token 只选 top-k 个专家计算：

| 模型 | 规模 | 路由 | 要点 |
|---|---|---|---|
| Switch Transformer (2021) | 1.6T 参数 | top-1 | 参数万亿级，同算力训练提速数倍 |
| Mixtral 8×7B (2023) | 47B 总 / **13B 激活** | 8 选 2 | 效果对标更大稠密模型 |
| DeepSeek-V3 (2024) | 671B 总 / **37B 激活** | 256+1 选 8 | 辅助损失-free 负载均衡，训练成本极低 |

- 本质：**参数量与计算量解耦**（总参数大、每 token 计算小）
- 难点：专家负载均衡（避免全是热门专家）、路由不稳定、显存占用（所有专家都要驻留）
- 现代旗舰模型（DeepSeek、GPT-4 疑似）多为 MoE

## 10.2 挑战者：SSM / Mamba 与线性时间模型

- **Mamba（2023）**：选择性状态空间模型——用**输入相关的隐状态递推** $h_t = \bar A h_{t-1} + \bar B x_t$ 处理序列：训练可并行（扫描）、推理**线性时间 + 常数显存**，解码吞吐约为同级 Transformer 的 5 倍，中小规模上质量可比
- 软肋：**精确检索/复制长上下文内容**类任务弱于注意力（隐状态是有损压缩）；生态与硬件优化差距
- **混合架构是现实答案**：Jamba、Samba 等**穿插**少量注意力层于 Mamba 层之间——兼得线性效率与精确回看；RWKV、RetNet 走"可并行训练的 RNN"路线
- 判断：Transformer 未被取代，但"注意力 + 线性递推"的混合正在长上下文/端侧场景渗透；2022 年后多数"新架构"本质都在回答同一题——**把 O(n²) 与 KV cache 变得便宜**

## 10.3 当前趋势速览（截至 2025）

- **Decoder-only + RoPE + RMSNorm(Pre) + SwiGLU + GQA/MLA + (MoE)** = 现代 LLM 默认配方
- 多模态原生：一切模态 token 化进 Transformer（ViT/Sora 的时空 patch）
- 推理时扩展（test-time compute）：更长思考链换取质量，注意力效率更关键
- 位置编码研究仍活跃；"注意力即一切"与"注意力+递推"两条路线并行

---

# 11. 动手实现要点（单头注意力与编码器残差）

```cpp
// LibTorch 示意。X 为 N×D，Wq、Wk、Wv 为 D×d，单头，无批维
#include <torch/torch.h>
torch::Tensor attend(torch::Tensor X,torch::Tensor Wq,
                     torch::Tensor Wk,torch::Tensor Wv) {
    auto q=X.matmul(Wq), k=X.matmul(Wk), v=X.matmul(Wv);
    auto scores=q.matmul(k.transpose(0,1))/std::sqrt(double(q.size(-1)));
    return scores.softmax(-1).matmul(v);
}
// 多头使用独立投影，并沿最后一维拼接各头，再乘输出矩阵。
// Pre-LN 的第一条残差为 X + MHA(LN(X))，第二条为 Y + FFN(LN(Y))。
// 自回归解码器需要在 softmax 前屏蔽未来位置，编码器通常不加该因果掩码。
```

**实现高频 bug 清单**（自己写时对照）：
1. 忘记 ÷√d_k，或除成了 d_k
2. 因果掩码方向搞反（该挡"未来"即分数矩阵上三角，别挡过去）
3. 掩码加在 softmax **之后**（等于没用）或用 0 代替 −∞
4. 位置编码没乘/乘错维度序（偶 sin 奇 cos）；嵌入忘乘 √d_model
5. 多头 reshape 后没有 transpose（头切错轴）
6. batch 内 padding 参与了 softmax（漏 padding mask）
7. 训练用掩码并行、推理却没做 KV cache（速度差几十倍）

> 推荐练习：逐行敲一遍 Harvard《The Annotated Transformer》；或跟 Karpathy 的"Let's build GPT"从零写 nanoGPT——写完 §4、§5 的所有概念都会内化。

---

# 12. 自检清单（能答出来才算学会）

1. 为什么 RNN 无法并行、Transformer 可以？（§1.1 / §4.4）
2. Q、K、V 各是什么？为什么用三个不同矩阵变换而不是直接用 X？（§4.1）
3. 注意力公式里为什么要除以 √d_k？不除会怎样？（§4.3）
4. 因果掩码挡住的是矩阵的哪一半？为什么训练时可以一次喂全句？（§4.4）
5. 多头注意力为什么有效？头数是不是越多越好？（§4.5 / §6.5）
6. 三种注意力用法（自/掩码自/交叉）各在哪个位置、Q 和 K·V 分别来自哪？（§4.6）
7. 自注意力、RNN、CNN 的复杂度和最大路径长度对比？（§4.8）
8. 正弦位置编码的两个巧妙性质？RoPE 解决了它什么问题？（§3.3~3.4）
9. Post-LN 和 Pre-LN 差在哪？现代 LLM 为什么换 Pre-LN + RMSNorm？（§5.3）
10. 标签平滑为什么"降低 PPL 却是坏消息"？（§5.4 / §6.5）
11. FlashAttention 为什么又"快"又是"精确"的？（§8.4）
12. GQA/MLA 各解决什么问题？为什么 LLaMA-3 选 GQA、DeepSeek-V3 选 MLA？（§8.5）
13. Chinchilla 定律说了什么？GPT-3 "错"在哪？（§9.1）
14. MoE 为什么"671B 参数"的模型每个 token 只算 37B？（§10.1）
15. Mamba 相对注意力的优劣各是什么？为什么混合架构流行？（§10.2）

---

# 13. 常见误区与注意事项

- ❌ 把"注意力"和"Transformer"划等号：注意力 2014 年就有，2017 年的突破是**只用注意力搭建整个网络**（去掉循环/卷积）
- ❌ 以为除以 √d_k 只是"数值稳定小技巧"：它直接决定 softmax 是否饱和、梯度是否存活，去掉必掉点
- ❌ 以为位置编码必须是 sin/cos：只是原论文选择；可学习、RoPE、ALiBi 各有天下，现代 LLM 主流是 RoPE
- ❌ 无脑堆头数：h=1 和 h=32 都比 h=8/16 差（消融实证）
- ❌ 用困惑度评价一切：label smoothing 会让 PPL 变差但 BLEU 更好——指标和目标要对齐
- ❌ 认为 decoder-only 赢是因为"理论更优"：更多是**训练信号密度、工程简单性、规模化经验**的综合结果，不是数学必然
- ❌ 把 FlashAttention 当成"另一种近似注意力"：它是**精确**计算，只是换了 IO 策略；而稀疏/线性注意力才是近似
- ❌ 忽视推理侧：训练只占生命周期成本一部分，KV cache、量化、投机解码决定实际体验
- ❌ 调 Transformer 不加 warmup：Post-LN 深层网络没有 warmup 大概率发散（Pre-LN 缓解但仍常用）
- ✅ 学习路径：直觉（Illustrated Transformer）→ 精读原文 → 手写实现（Annotated Transformer / nanoGPT）→ 追前沿综述（Transformer Family v2、Efficient Transformers Survey）
- ✅ 读新模型论文先抓五件事：**位置编码、归一化位置、激活函数、注意力变体（GQA/MLA/MoE）、上下文长度**——一张"架构差异表"就出来了

---

# 14. 参考资料与延伸阅读

**原始与基础**
| 资料 | 说明 |
|---|---|
| Vaswani et al., *Attention Is All You Need*, NeurIPS 2017 | https://arxiv.org/abs/1706.03762 本笔记主纲 |
| Bahdanau et al., 2014, *Neural MT by Jointly Learning to Align and Translate* | https://arxiv.org/abs/1409.0473 注意力起源 |
| Harvard NLP, *The Annotated Transformer* | https://nlp.seas.harvard.edu/annotated-transformer/ 逐行代码复现论文 |

**图解与综述（学习顺序推荐）**
| 资料 | 说明 |
|---|---|
| Jay Alammar, *The Illustrated Transformer* | https://jalammar.github.io/illustrated-transformer/ 最著名图解，Q/K/V 直觉 |
| Lilian Weng, *The Transformer Family v2.0* | https://lilianweng.github.io/posts/2023-01-27-the-transformer-family-v2/ 变体/位置编码全景综述 |
| Tay et al., *Efficient Transformers: A Survey*, 2020 | https://arxiv.org/abs/2009.06732 效率变体分类学 |

**关键拓展论文（按主题）**
| 主题 | 论文 |
|---|---|
| 理解 FFN | Geva et al., *FFN Layers Are Key-Value Memories*, 2021 — https://arxiv.org/abs/2012.14913 |
| 激活函数 | Shazeer, *GLU Variants Improve Transformer*, 2020 — https://arxiv.org/abs/2002.05202 |
| 归一化 | Xiong et al., *On Layer Normalization in the Transformer Architecture*, 2020 — https://arxiv.org/abs/2002.04745；Zhang & Sennrich, *RMSNorm*, 2019 — https://arxiv.org/abs/1907.12925 |
| 位置编码 | Su et al., *RoFormer(RoPE)*, 2021 — https://arxiv.org/abs/2104.09864；Press et al., *ALiBi*, 2022 — https://arxiv.org/abs/2108.12409 |
| 稀疏/线性注意力 | Sparse Transformers 2019 — https://arxiv.org/abs/1904.10509；Longformer — https://arxiv.org/abs/2004.05150；BigBird — https://arxiv.org/abs/2007.14062；Performer — https://arxiv.org/abs/2009.14794 |
| 精确加速 | Dao et al., *FlashAttention*, 2022 — https://arxiv.org/abs/2205.14135（续作 FA-2 — https://arxiv.org/abs/2307.08691） |
| 推理 KV | Shazeer, *MQA*, 2019 — https://arxiv.org/abs/1911.02150；Ainslie et al., *GQA*, 2023 — https://arxiv.org/abs/2305.13245；DeepSeek-V2(MLA) — https://arxiv.org/abs/2405.04434 |
| 缩放 | Kaplan et al., 2020 — https://arxiv.org/abs/2001.08361；Hoffmann et al., *Chinchilla*, 2022 — https://arxiv.org/abs/2203.15556 |
| 范式 | Devlin et al., *BERT*, 2018 — https://arxiv.org/abs/1810.04805；Brown et al., *GPT-3*, 2020 — https://arxiv.org/abs/2005.14165；Raffel et al., *T5*, 2019 — https://arxiv.org/abs/1910.10683；Dosovitskiy et al., *ViT*, 2020 — https://arxiv.org/abs/2010.11929 |
| 稀疏化/挑战者 | Fedus et al., *Switch Transformer*, 2021 — https://arxiv.org/abs/2101.03961；Jiang et al., *Mixtral*, 2024 — https://arxiv.org/abs/2401.04088；Gu & Dao, *Mamba*, 2023 — https://arxiv.org/abs/2312.00752 |
| 推理系统 | Leviathan et al., *Speculative Decoding*, 2023 — https://arxiv.org/abs/2211.17192；Kwon et al., *vLLM/PagedAttention*, 2023 — https://arxiv.org/abs/2309.06180 |
| 实践 | Karpathy, *Let's build GPT* / nanoGPT | https://github.com/karpathy/nanoGPT |

**图片说明**：本笔记 Image 文件夹内 6 张图均为自绘示意图（matplotlib），其中整体架构图、缩放点积注意力图、多头注意力图按原论文 Figure 1/2 的版式重绘，见 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/图片来源说明|图片来源说明]]。


C++ 示例依赖 [LibTorch](https://docs.pytorch.org/tutorials/advanced/cpp_frontend.html)，按目标平台匹配库版本、编译器 ABI 和设备。
