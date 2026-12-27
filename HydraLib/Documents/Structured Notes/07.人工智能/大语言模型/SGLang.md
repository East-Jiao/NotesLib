# 0. 学习地图（先读我）

**SGLang 是与 vLLM 同源的另一个一线推理引擎**：UC Berkeley / LMSYS 团队出品（[[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/vLLM|vLLM]] 也是这个生态的），2023 年底以"结构化生成语言"起家，2024 年进化为完整的高性能服务引擎。它有三张王牌：**RadixAttention（前缀树 KV 复用）、零开销调度器、开箱即用的结构化输出**；2025 年又凭对 DeepSeek 系列的深度优化（DP Attention、大规模 EP、PD 分离、MTP）成为部署 DeepSeek 的事实标准之一。xAI 用它服务 Grok 3，PyTorch 官方博客宣布其加入 PyTorch 生态，官方仓库称其**每天在生产环境生成数万亿 token**。本笔记核心来自论文 *SGLang: Efficient Execution of Structured Language Model Programs*（NeurIPS 2024）、LMSYS 官方博客与官方文档（文末参考文献）。

**三遍读法**：
1. **第一遍懂原理**：§2~§4 三大核心（RadixAttention / 零开销调度 / 结构化输出），这是 SGLang 的灵魂
2. **第二遍懂系统**：§5~§7 架构、投机解码与 DeepSeek 优化组合拳，建立"引擎内部视角"
3. **第三遍会上手**：§8~§9 实战调参与对比选型，直接服务于部署工作

**前置知识**：建议先读 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/vLLM|vLLM]]（PagedAttention、连续批处理、前缀缓存、投机解码的基础都在那篇，本笔记不重复展开），KV Cache 概念见 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Transformer|Transformer]] §8.5。

> 一句话剧透：**vLLM 解决"一个请求怎么跑得快"，SGLang 从"怎么编排一大堆 LLM 调用"起家——把重复前缀的 KV 存成一棵树复用（RadixAttention），把 CPU 调度藏进 GPU 的影子里（零开销调度），把"必须输出合法 JSON"做成一个加速器（结构化输出），最后在 DeepSeek 上把这套本事发挥到极致。**

---

# 1. 背景：SGLang 从哪来

## 1.1 两段进化史

| 阶段 | 时间 | 形态 | 关键内容 |
|---|---|---|---|
| **DSL 阶段** | 2023-12（NeurIPS 2024） | 编程语言/库 | 前端 DSL（`gen` / `select` / `fork` / `join` 等原语）+ **RadixAttention** 跨调用复用 KV + 压缩 FSM 结构化输出；多调用场景（Agent、并行采样、思维树）相对当时系统吞吐**最高 6.4×** |
| **引擎阶段** | 2024 至今 | 完整推理服务引擎 | 吸收连续批处理、chunked prefill、TP/EP/PD 分离等全部业界标配；v0.4（2024-12）零开销调度器；2025 年 DeepSeek 全家桶优化、96 卡 PD 分离部署对齐官方性能 |

论文测的场景就是今天 Agent 应用的日常：多轮对话、few-shot、CoT 自洽性采样（一个 prompt 采 N 个答案）、思维树——这些场景的共同点是**大量重复前缀**。RadixAttention 一出手就是数倍提速，这也奠定了 SGLang 的基因：**为"多调用、重前缀"的工作负载而生**。

## 1.2 与 vLLM 的血缘

两者同出 UC Berkeley / LMSYS 生态，思想互相流动：SGLang 吸收了 vLLM 的 PagedAttention 与连续批处理，vLLM V1 的"CPU/GPU 重叠调度"也与 SGLang 的零开销调度器同思路（还引用了同一篇 NanoFlow）。差异在工程取舍与主打场景——见 §9 对比表。

---

# 2. 核心一：RadixAttention（前缀树缓存复用）

## 2.1 原理

[[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/vLLM|vLLM]] §2.3 的自动前缀缓存是"相同前缀的 KV 块直接映射复用"；RadixAttention 把这个思想做成一等公民：**把所有请求的 KV Cache 组织成一棵基数树（radix tree），以 token 序列为节点**。

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/RadixAttention原理.png|560]]

一次请求的生命周期：

1. **匹配**：新请求的 token 序列从树根向下走，能走多远就命中多远
2. **复用**：命中的前缀直接引用已有 KV，**跳过这段的 prefill**（论文称 jump forward）——首 token 延迟直接砍掉一大截
3. **写回**：只有未命中的尾部真正计算，算完作为新节点插入树中，供后续请求复用
4. **逐出**：显存吃紧时按 **LRU** 从最久未用的叶子开始释放；**正被请求引用的节点有引用计数保护，不会被逐出**

配合 `--page-size`（默认 1，即 token 级匹配粒度）和**层级缓存**（`--enable-hierarchical-cache`，显存放不下的 KV 写到主机内存，命中后再搬回来），命中率可以做得非常高。

## 2.2 与 vLLM 前缀缓存的异同

| | vLLM 自动前缀缓存 | SGLang RadixAttention |
|---|---|---|
| 结构 | 按块哈希建索引 | **显式前缀树**，token 级粒度 |
| 默认 | V1 默认开启 | 默认开启（`--disable-radix-cache` 关） |
| 两级缓存 | LMCache 等外挂方案 | 内置 hierarchical cache（显存→主存） |
| 配套路由 | 交给你自己的负载均衡 | **缓存感知 router**：把请求发给"最可能命中"的实例（§3.3） |

本质是同一个思想，SGLang 把"树 + 层级 + 路由"整条链路都打通了——**前缀复用率高（多轮对话、Agent、批量同 system prompt）的负载，SGLang 的优势区间就在这里**。

## 2.3 谁最受益

| 场景 | 为什么命中率高 |
|---|---|
| 多轮对话 | 第 N 轮 = 第 N-1 轮的完整前缀，只算新增一句话 |
| Agent 工具循环 | system prompt + 工具定义每轮都一样，只是历史在增长 |
| few-shot / RAG | 长而固定的前缀被全体请求共享 |
| 一题多答（n 路采样）/ 自洽性 | 并行分叉共享同一段 CoT 前缀 |
| 结构化多调用 | DSL 的 fork/join 天然产生共享前缀 |

> 记忆锚点：**vLLM 用"分页"管好一份 KV，SGLang 用"一棵树"让一份 KV 被最多人复用。**

---

# 3. 核心二：零开销调度器与缓存感知路由

## 3.1 问题：CPU 成为新瓶颈

LLM 推理不是只有 GPU 在干活：批调度、KV 分配、前缀匹配、采样参数处理全是 CPU 的活。有测量表明**未优化的引擎多达一半的时间耗在 CPU 开销上**。模型越小、张量并行度（TP）越大，单步 GPU 计算越短，CPU 越跟不上——GPU 就在饿等。

## 3.2 重叠调度（overlap scheduling）

解法简单直接：**让 CPU 提前一步干活**。调度器常驻事件循环，在第 i 步 GPU 计算的同时，把第 i+1 步的批打包、KV 分配、radix 匹配全部准备好（用 future token 机制解开数据依赖），CUDA event 精确同步。

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/零开销调度.png|540]]

v0.4 用 Nsight 剖面验证 GPU **无空闲间隙**，实测吞吐对比旧版 **+1.1×**、对比其他 SOTA 引擎 **+1.3×**，且**默认开启**（`--disable-overlap-schedule` 关闭）。vLLM V1 后来也采用了同样的重叠思想——这条"把 CPU 开销藏进 GPU 影子"的路，两个引擎殊途同归。

## 3.3 缓存感知负载均衡（sglang-router）

多实例部署时，轮询（round-robin）会把共享前缀的请求打散到不同实例，缓存全部白瞎。SGLang 的 router：

- 用 Rust 实现（比 Python 方案快约 2 倍），独立包 `sglang-router`
- 在 router 侧维护一棵**近似 radix tree**，预测每个 worker 的前缀命中率，把请求发给最可能命中的实例，同时兼顾负载不均
- 无需 worker 间同步（通信自由设计）

官方基准（共享前缀负载、`--dp-size 8`）：吞吐 **82.7k → 158.6k token/s**，命中率 **20% → 75%**——吞吐最高 **1.9×**，命中率 **3.8×**。用法就是个 drop-in 替换：

```bash
python -m sglang_router.launch_server --model-path <模型> --dp-size 8
```

---

# 4. 核心三：结构化输出（约束解码）

Agent 调工具必须吐合法 JSON；分类任务必须吐指定选项之一。SGLang 从 DSL 时代就把这件事做成了引擎级能力。

## 4.1 原理：FSM 掩码 + 跳跃前推

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/约束解码FSM.png|560]]

1. **编译**：把 JSON Schema / 正则 / EBNF 编译成有限状态自动机（FSM）
2. **掩码**：每步解码时按当前 FSM 状态限制 logits，只放行合法 token——输出百分之百语法合法，不再"生成后解析失败重试"
3. **跳跃前推（jump-forward）**：当 FSM 走到"后面一整段都是确定文本"的路径时（比如 JSON 里 `"name": "` 这样的字面量），**一次性把这段 token 补全，完全不调用模型**——模型前向次数大幅减少

SGLang 曾凭自研压缩 FSM 就是 JSON 解码最快的引擎；v0.4 起集成 **XGrammar**（MLC 团队的文法引擎：把词表分成"上下文无关"和"上下文相关"两类，无关 token 离线预检查），JSON 场景比其他开源方案**最高再快 10×**，其论文声称编译层面相对现有方案最高 **100×**。

## 4.2 怎么用

| 方式 | 写法 |
|---|---|
| OpenAI 兼容接口 | `response_format={"type": "json_schema", "json_schema": {...}}` |
| 前端 DSL | `sgl.gen("answer", regex=r"yes\|no")`、`sgl.gen(..., json_schema=dict)` |
| 选择题 | `sgl.select("branch", choices=["A", "B", "C"])`——一步受限解码，不用生成再比对 |

服务端可换后端：`--grammar-backend xgrammar`（另有 outlines 等）。

> ❗ 注意：约束的是**语法**不是**事实**——JSON 一百个合法，字段内容照样可能一本正经地胡说。

---

# 5. 系统架构

## 5.1 一条请求的旅程

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/SGLang系统架构.png|560]]

| 组件 | 职责 |
|---|---|
| **TokenizerManager** | 分词、请求状态管理、流式输出（异步，不阻塞 GPU 循环） |
| **Scheduler** | 独立 CPU 进程：重叠调度循环、批打包、chunked prefill、抢占/重算、投机解码调度；**RadixAttention 前缀树就在这一层** |
| **TP/EP Worker × N** | GPU 进程：ModelRunner 执行前向；注意力后端可插拔（FlashInfer / FlashAttention-3 / FlashMLA / Triton）；CUDA Graph 回放、torch.compile、采样与验证 |
| **Detokenizer** | 独立进程：token → 文本，流式吐回客户端 |

所有进程间走 **ZeroMQ IPC**，CPU 各司其职互不阻塞；KV 池显存启动时一次性预留（`--mem-fraction-static`，默认 0.9），与模型权重分池管理。多实例时前置 sglang-router（§3.3）。

## 5.2 特性速览

| 能力 | 支持 |
|---|---|
| 模型 | LLaMA / Qwen / DeepSeek / Gemma / Mistral 等主流 LLM 与多模态 VLM（新模型常 Day-0 支持） |
| 量化 | FP8、AWQ、GPTQ 等 |
| 并行 | TP / DP / EP / PD 分离（§7） |
| 投机解码 | EAGLE / EAGLE3 / MTP（NEXTN）/ 独立草稿模型（§6） |
| 结构化输出 | JSON Schema / 正则 / EBNF / choice（§4） |
| 其他 | 多 LoRA 热插拔、CUDA Graph、torch.compile、Prometheus 指标 |

---

# 6. 投机解码：EAGLE 与 MTP

原理承接 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/vLLM|vLLM]] §4：**草稿模型快速起草 k 个 token → 目标模型一次前向并行验证 → 接受最长的匹配前缀**。数学上与逐 token 采样完全同分布（无损），代价是接受率低时验证白做。

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/EAGLE投机解码.png|560]]

SGLang 是 EAGLE 系列工程化的标杆，并率先把 DeepSeek 原生的 MTP 做成即插即用：

| 方法 | 草稿从哪来 | 要点 |
|---|---|---|
| **EAGLE / EAGLE3** | 一个 1 层小草稿头，输入 = 目标模型倒数第二层特征 + 上一步采出的 token | 复用目标模型的特征与 KV，草稿质量高；按 top-k **树形分叉**多条草稿路径，一次前向整树验证 |
| **MTP（NEXTN）** | DeepSeek 模型自带的"多 token 预测"层（发布权重时附赠） | 无需外挂草稿模型；官方博客实测：小规模长上下文场景 51 → 82 token/s/rank（**+60%**），平均**接受长度 ≈ 2.44**；128×H200 大集群 +14.2% |

实测经验（官方博客）：`draft_token_num=2` 是稳健起点；日志里看平均接受长度——持续 >2 可以试更长草稿，掉了就缩回来。

```bash
# EAGLE-3（需草稿权重）
--speculative-algorithm EAGLE3 --speculative-draft-model-path <草稿模型> \
  --speculative-num-steps 3 --speculative-eagle-topk 1 --speculative-num-draft-tokens 4
# DeepSeek MTP（权重自带，零外挂）
--speculative-algorithm NEXTN --speculative-num-steps 1 \
  --speculative-eagle-topk 1 --speculative-num-draft-tokens 2
```

> 投机解码与推理引擎里其他优化是**乘法关系**：MTP 已与 DP Attention、EPLB、DeepEP、TBO、PD 分离打通组合。

---

# 7. DeepSeek 优化组合拳

DeepSeek-V3/R1 是 671B 的 MoE + MLA 架构：256 个专家吃显存、MLA 只有 1 个 KV 头（TP 时每个 GPU 都得复制一份 KV）——传统 TP 部署两头吃亏。SGLang 针对 DeepSeek 做了全链路优化，**是首个开源达到 DeepSeek 官方吞吐量级的推理系统**。

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/DeepSeek推理优化.png|560]]

## 7.1 四件套

| 优化 | 解决什么 | 效果 |
|---|---|---|
| **① MLA + DP Attention** | TP 下 1 个 KV 头被复制 N 份 | 注意力部分改按**数据并行**划分（各 GPU 管各的请求，KV 不复制），进 MoE 层前 all-gather、出层后再分发；v0.4 博客实测 8×H100 解码吞吐 **1.9×**（`--enable-dp-attention`） |
| **② 大规模 EP** | 256 个专家权重放不下、跨节点路由贵 | 专家散布到几十张卡（`--deepep-mode`）：**DeepEP** 通信库（normal 模式配 prefill、low-latency 模式配 decode、auto 自动选）、**DeepGEMM** 分组矩阵乘、**EPLB** 专家重平衡（256+32 冗余专家，实测 prefill 1.49× / decode 2.54×） |
| **③ TBO 双批重叠** | EP 的 all-to-all 通信露馅 | 把一个批拆成两个微批，微批 B 的**计算**盖住微批 A 的**通信**（`--enable-two-batch-overlap`）；prefill 吞吐 **+27%~35%**，还让单卡 batch 从 8k 提到 16k token（decode 需 batch>128 才划算） |
| **④ MTP** | 逐 token 解码串行 | 见 §6，输出吞吐最高 +60% |

## 7.2 PD 分离：走到集群尺度

统一调度 prefill/decode 在这个尺度下有三个毛病：prefill 批不断打断 decode（ITL 尖刺）、DP attention 下各 worker 快慢不一、DeepEP 两种模式没法在同一进程共存。SGLang 的 **PD 分离**（`--disaggregation-mode prefill / decode`）：

1. decode 侧**先握手并预分配好 KV 空间** → prefill 侧开算
2. 算好的 KV 经 **RDMA 后台线程**传输（Mooncake / NIXL，不阻塞调度器）
3. decode 实例接手，纯解码

## 7.3 端到端成绩单（2025-05 官方博客）

| 指标 | 数值 |
|---|---|
| 集群 | 12 节点 × 8×H100（96 卡），PD 分离 + 大规模 EP |
| 单节点吞吐（输入 2K） | **52.3k 输入 / 22.3k 输出 token/s** |
| 对比同资源朴素 TP | 输出吞吐最高 **5×** |
| prefill EP32 vs TP16 | 每卡吞吐 **3.3×**，距 DeepSeek 官方 profile **5.6%** |
| decode EP72 vs TP16 | **5.2×**；模拟 MTP 下距官方 **6.6%** |
| 成本 | ≈ **$0.20 / 1M 输出 token**，约为官方 API 价格的 **1/5** |

代价也要知道：这套配置是**吞吐导向**的，TTFT 2~5 秒、ITL ~100ms——离在线实时场景还有距离。**吞吐型离线任务（批量蒸馏、评测、数据合成）用组合拳；在线低延迟场景不必全开。**

---

# 8. 实战上手

## 8.1 安装与启动

```bash
pip install "sglang[all]"          # 或官方 docker 镜像

# 小模型单机多卡
python -m sglang.launch_server --model-path Qwen/Qwen2.5-7B-Instruct --tp 2 --port 30000

# DeepSeek V3/R1 单机 8×H100（DP Attention + MTP，示意配置）
python -m sglang.launch_server \
  --model-path deepseek-ai/DeepSeek-R1 \
  --tp 8 --enable-dp-attention --dp 8 \
  --speculative-algorithm NEXTN --speculative-num-steps 1 \
  --speculative-eagle-topk 1 --speculative-num-draft-tokens 2 \
  --mem-fraction-static 0.8 --trust-remote-code
```

默认端口 **30000**，暴露 OpenAI 兼容 API（`/v1/chat/completions`）与原生 API。客户端换 `base_url` 即用（同 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/vLLM|vLLM]] §7.1 的写法）。

## 8.2 前端 DSL：把多调用写成一个函数

```python
import sglang as sgl

@sgl.function
def multi_turn(s, question):              # 普通多轮
    s += sgl.system("你是乐于助人的助手。")
    s += sgl.user(question)
    s += sgl.assistant(sgl.gen("answer", max_tokens=256))

@sgl.function
def parallel_review(s, code):             # 一个上下文分叉两路并行生成
    s += sgl.system("你是代码评审专家。")
    s += sgl.user(f"评审这段代码：\n{code}")
    forks = s.fork(2)                     # fork：共享前缀 KV，两路并行
    forks[0] += sgl.assistant(sgl.gen("风格问题", max_tokens=256))
    forks[1] += sgl.assistant(sgl.gen("安全风险", max_tokens=256))
    s.join(forks)                         # join：汇合结果

@sgl.function
def route(s, question):                   # 受限选择：一次前向定分支
    s += sgl.user(question)
    s += sgl.select("branch", choices=["查询订单", "投诉建议", "其他"])
```

fork 的两路共享同一段前缀 KV（RadixAttention 自动处理），批内并行生成——这正是论文里 6.4× 提速的场景。

## 8.3 高频参数速查

| 参数 | 默认 | 作用与调法 |
|---|---|---|
| `--mem-fraction-static` | 0.9 | 权重 + KV 池预留显存比；OOM 先降它（开 DP attention 时常降到 0.7~0.8） |
| `--chunked-prefill-size` | 数千 | prefill 分块大小，影响 ITL 平稳度 |
| `--schedule-policy` | fcfs | 出批策略 |
| `--schedule-conservativeness` | 1.0 | 调大更保守（少触发重算抢占） |
| `--page-size` | 1 | KV 页大小；增大可省元数据，代价是匹配粒度变粗 |
| `--disable-radix-cache` | 关 | 关闭前缀树缓存（前缀无复用的负载可关） |
| `--disable-overlap-schedule` | 关 | 关闭重叠调度（仅调试用） |
| `--enable-dp-attention` | 关 | DeepSeek MLA 注意力数据并行（配合 `--dp`） |
| `--enable-two-batch-overlap` | 关 | TBO 双批重叠（大规模 EP 时开） |
| `--deepep-mode` | auto | normal / low_latency / auto |
| `--enable-eplb` | 关 | 专家重平衡（需专家负载统计） |
| `--speculative-*` | 关 | 投机解码（§6） |
| `--enable-hierarchical-cache` | 关 | 显存→主存两级 KV 缓存 |
| `--attention-backend` | 自动 | flashinfer / fa3 / flashmla / triton |
| `--grammar-backend` | xgrammar | 结构化输出后端 |
| `--disaggregation-mode` | 关 | prefill / decode（PD 分离角色） |

## 8.4 压测与监控

```bash
# 官方压测工具（扫不同并发下的吞吐-延迟曲线）
python -m sglang.bench_serving --backend sglang \
  --dataset-name random --num-prompts 500 \
  --random-input-len 4096 --random-output-len 2048
```

- 监控：Prometheus `/metrics`（队列长度、running 请求数、KV 池水位、TTFT/ITL 直方图）；启动日志里还能看到**缓存命中率**与投机解码**平均接受长度**
- 调优决策树：

```plaintext
吞吐/延迟不对？
├─ 缓存命中率低但负载有公共前缀 → 检查前缀是否逐字一致；多实例上 router；
│                                  动态内容挪到后缀；考虑 hierarchical cache
├─ 小模型大 TP 吞吐上不去 → 确认 overlap 调度已开（默认开）；升级引擎版本
├─ DeepSeek 解码慢 → 开 DP attention / MTP；大规模集群再上 EP + TBO + PD 分离
├─ OOM → 降 --mem-fraction-static；关投机解码试跑；长上下文场景检查 KV 水位
└─ 输出 JSON 频繁解析失败 → 上 response_format 约束（§4），别靠 prompt 祈祷
```

---

# 9. SGLang vs vLLM：对比与选型

| 维度 | vLLM | SGLang |
|---|---|---|
| 出身 | UC Berkeley，2023-06 开源 | 同门，2023-12 以 DSL 起家转引擎 |
| 核心记忆点 | **PagedAttention**（显存分页） | **RadixAttention**（前缀树复用） |
| 调度 | V1 统一 token 预算 + 重叠 | 重叠调度（先做，默认开）+ 缓存感知 router |
| 结构化输出 | guided 接口（xgrammar 等后端） | FSM 掩码 + **跳跃前推**，起家本领，最快之一 |
| DeepSeek 服务 | 支持完整 | **深度优化**：DP Attention / 大规模 EP / TBO / PD 分离 / MTP 全家桶 |
| 投机解码 | n-gram / EAGLE / MTP 等 | EAGLE 系工程化标杆，MTP 即插即用 |
| 生态与文档 | 事实标准，模型/硬件覆盖最广，社区最大 | 追赶中但势头猛；xAI（Grok 3）、PyTorch 生态背书 |
| 定位一句话 | **通用生产默认之选** | **重前缀、重结构化、DeepSeek 场景的性能之王** |

**选型口诀（承接 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/vLLM|vLLM]] §8）**：生产服务默认 **vLLM**；**多轮 Agent / 固定超长 system prompt / 大规模结构化输出 / DeepSeek 集群**——先试 **SGLang**；想榨干 NVIDIA 算力且不怕工程复杂 → TensorRT-LLM；本地玩模型 → Ollama。两者都讲 OpenAI 协议，**切换成本低**：同一份真实负载双引擎压测，数据说了算。

---

# 10. 自检清单（能答出来才算学会）

1. SGLang 起家时解决的是什么问题？DSL 的 fork/join 原语对应什么执行模式？（§1.1 / §8.2）
2. RadixAttention 的树节点存的是什么？命中后跳过了哪一段计算？（§2.1）
3. 前缀树逐出时为什么只从叶子开始？什么节点不能逐？（§2.1）
4. 对比 vLLM 的前缀缓存：两者结构差异是什么？SGLang 多了哪两个配套？（§2.2）
5. 为什么"小模型 + 大 TP"下 CPU 调度开销问题最严重？（§3.1）
6. 重叠调度靠什么把"提前准备的第 i+1 步"与"正在算的第 i 步"解依赖？（§3.2）
7. 轮询负载均衡怎么毁掉前缀缓存？缓存感知 router 怎么解决？（§3.3）
8. 跳跃前推为什么能"0 次模型前向"？约束解码保证的是什么、不保证什么？（§4）
9. MLA 模型在 TP8 下为什么 KV 会被复制？DP Attention 怎么解决？（§7.1）
10. DeepEP 的 normal 与 low-latency 两种模式各配哪个阶段？为什么？（§7.1）
11. TBO 是怎么"藏"通信的？decode 时 batch 多小就不划算？（§7.1）
12. PD 分离解决了统一调度的哪三个问题？KV 怎么从 P 传到 D？（§7.2）
13. MTP 的"接受长度 ≈ 2.44"是什么意思？draft_token_num 怎么调？（§6）
14. 96 卡成绩单里 52.3k/22.3k 指什么口径？这套配置的 TTFT/ITL 代价是什么？（§7.3）
15. 你的业务是多轮 Agent + 工具调用 JSON，vLLM 和 SGLang 各怎么配？用什么数据决定取舍？（§9 / §8）

---

# 11. 常见误区与注意事项

- ❌ 把 RadixAttention 当成一种新注意力算子：它是 **KV Cache 的组织与复用结构**，注意力计算本身照旧（那些 kernel 见 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Transformer|Transformer]] §8）
- ❌ 以为前缀树"什么都能缓存"：显存有限、LRU 逐出，**动态内容（时间戳、用户名）放进前缀会把后面的全部前缀打偏**——动态内容放后缀
- ❌ 把"零开销调度"理解为 CPU 没有开销：开销还在，只是**被重叠进了 GPU 计算的影子**；单步 GPU 越长（大模型、长 prefill）收益越小
- ❌ 结构化输出 = 事实正确：FSM 只保证**语法合法**，内容幻觉照旧，关键业务仍要校验语义
- ❌ 投机解码无脑开：接受率低的负载反而更慢；MTP 的草稿长度看日志接受长度调，掉了就缩
- ❌ 开 DP Attention 只加 `--dp`：必须 `--enable-dp-attention` 且与 `--tp` 配合，同时把 `--mem-fraction-static` 降下来给激活留余量
- ❌ 把 SGLang 当训练框架：纯推理/服务引擎；训练用 transformers/DeepSpeed，RLHF rollout 可用 SGLang 采样
- ❌ 拿吞吐导向的 96 卡配置直接上线在线业务：那套 TTFT 2~5s / ITL ~100ms，是离线吞吐机器
- ✅ 上线前用 `sglang.bench_serving` 扫吞吐-延迟曲线，用**真实业务负载**在 vLLM / SGLang 各压一遍再定
- ✅ 版本节奏很快（v0.4 → DeepSeek 优化 → MTP 一路迭代），部署前对照官方文档核对参数默认值
- ✅ 深入源码顺序：`launch_server` → `managers/scheduler.py`（事件循环与 overlap）→ `mem_cache/radix_cache.py` → `model_executor/model_runner.py`，一条线读通主干

---

# 12. 参考资料与延伸阅读

**原始论文与官方**
| 资料 | 说明 |
|---|---|
| Zheng et al., *SGLang: Efficient Execution of Structured Language Model Programs*, NeurIPS 2024 | https://arxiv.org/abs/2312.07104 DSL + RadixAttention + 压缩 FSM，本笔记主纲（最高 6.4×） |
| SGLang v0.4 博客：Zero-Overhead Scheduler 等（2024-12） | https://lmsys.org/blog/2024-12-04-sglang-v0-4/ 零开销调度 1.1×/1.3×、router 1.9×/3.8×、DP Attention 1.9×、xgrammar 10× |
| 博客：Deploying DeepSeek with PD Disaggregation and Large-Scale EP（2025-05） | https://lmsys.org/blog/2025-05-05-large-scale-ep/ 96×H100 成绩单与 §7 全部细节 |
| 博客：Accelerating SGLang with MTP（2025-07） | https://lmsys.org/blog/2025-07-17-mtp/ MTP +60%、接受长度 2.44 |
| SGLang 官方文档 | https://docs.sglang.ai 参数、特性矩阵、部署指南 |
| SGLang GitHub | https://github.com/sgl-project/sglang 生产采用情况（xAI Grok 3 等） |

**背景技术**
| 资料 | 说明 |
|---|---|
| vLLM 与 PagedAttention | 见 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/vLLM\|vLLM]] 全篇与参考资料——本笔记多处承接 |
| 博客：Compressed FSM 结构化输出（2024-02） | https://lmsys.org/blog/2024-02-05-compressed-fsm/ 跳跃前推的前身 |
| Dong et al., *XGrammar*, 2024 | https://arxiv.org/abs/2411.15100 词表预检查 + 自适应掩码（编译最高 100×） |
| NanoFlow, 2024 | https://arxiv.org/abs/2408.12757 CPU/GPU 重叠思想来源之一 |
| DeepSeek 系统设计（profile-data） | https://github.com/deepseek-ai/profile-data TBO 与 PD 分离的官方参照 |
| Mooncake（KV 分离存储）, 2024 | https://arxiv.org/abs/2407.00079 PD 分离的 KV 传输层（SGLang 内置对接） |
| EAGLE 系列 | https://arxiv.org/abs/2401.15077 EAGLE-1 论文（草稿头复用特征思想） |

**图片说明**：本笔记 Image 文件夹内 6 张图均为自绘示意图（matplotlib），其中 RadixAttention 图按论文树形复用思想、零开销调度图按 v0.4 博客版式重绘汉化，详见 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/图片来源说明|图片来源说明]]。
