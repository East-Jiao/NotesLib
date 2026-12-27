# 0. 学习地图（先读我）

**vLLM 是当今 LLM 推理与服务的事实标准**：UC Berkeley 2023 年开源，核心思想 **PagedAttention**（借鉴操作系统虚拟内存分页来管理 KV Cache），如今已是 GitHub 9 万+ Star、社区与工业界广泛部署的推理引擎。本笔记核心来自 SOSP 2023 论文 *Efficient Memory Management for LLM Serving with PagedAttention*（Kwon et al.）、vLLM 官方博客与文档（文末参考文献）。

**三遍读法**：
1. **第一遍懂原理**：§1 推理为什么慢 → §2 三大核心技术（PagedAttention / 连续批处理 / 前缀缓存），这是全文的灵魂
2. **第二遍懂系统**：§3~§4 架构与调度（V0→V1 演进、抢占、块管理），建立"引擎内部视角"
3. **第三遍会上手**：§5~§8 模型/量化/并行/实战调优/对比选型，直接服务于部署工作

**前置知识**：建议先读 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Transformer|Transformer]]（尤其其 §4.4 掩码与 §8.5 KV Cache / GQA / MLA 一节），本笔记的 KV Cache 概念直接承接它。

> 一句话剧透：**LLM 推理的瓶颈在显存而不是算力——谁把 KV Cache 的显存管好、把 GPU 批喂满，谁就快。vLLM 用"分页"解决前者，用"连续批处理"解决后者，两招换来相对传统方案 2~24 倍的吞吐。**

---

# 1. 背景：LLM 推理为什么慢

## 1.1 两个阶段，两种瓶颈

一次自回归生成请求在服务侧分两段（对应 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Transformer|Transformer]] 的解码过程）：

| 阶段 | 做什么 | 特征 | 瓶颈 |
|---|---|---|---|
| **Prefill（预填充）** | 一次性并行处理整段 prompt，生成第一个 token | 矩阵大、算术强度高 | **算力（compute-bound）** |
| **Decode（解码）** | 逐 token 自回归：每个新 token 都要读全部权重 + 全部 KV Cache | 每步只算 1 个 token，权重读一遍只用一次 | **显存带宽（memory-bound）** |

> Decode 阶段每生成一个 token，都要把几十 GB 的权重从显存搬进计算单元，却只做一次"读取→乘加"。**算力大量空转，带宽被打满**——这就是为什么单请求解码永远吃不满 GPU 算力。

## 1.2 出路：批处理（Batching）

把多个请求捆成一批：**权重读一次，供整批请求共用**，算术强度成倍提升。但批大小有一个硬上限——

$$\text{可用批大小} \le \frac{\text{显存} - \text{权重} - \text{激活}}{\text{每序列 KV Cache}}$$

**KV Cache 决定并发上限**。所以问题转化为：KV Cache 有多大、有多少被浪费了？

## 1.3 KV Cache 有多大？（承接 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Transformer|Transformer]] §8.5）

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/KV缓存内存账.png|540]]

$$\text{KV/序列} = 2 \times \text{层数} \times \text{KV头数} \times \text{head\_dim} \times 2\text{B} \times \text{序列长度}$$

（GQA 减 KV 头数、MLA 低秩压缩，都能显著缩小它——模型侧的优化；**服务侧的问题见 §2.1**。）

## 1.4 服务质量指标

| 指标 | 含义 | 主要受谁影响 |
|---|---|---|
| **TTFT** | 首 token 延迟 | Prefill 长度、排队、chunked prefill |
| **TPOT / ITL** | 每 token 生成间隔 | Decode 带宽、批大小 |
| **Throughput** | 系统总吞吐（token/s） | 批大小、显存利用率 |

**吞吐与延迟天然互斥**：批越大吞吐越高，单请求的 ITL 也被摊薄变慢。调参本质是在这两者间找业务要的平衡点。

---

# 2. 三大核心技术

## 2.1 PagedAttention：像管理内存页一样管理 KV Cache（灵魂）

### 问题：KV Cache 的显存被大量浪费

传统推理系统**按"最大序列长度"为每个请求预留一段连续显存**存 KV Cache。而序列实际长度随机（有人问一句，有人传一篇长文），导致：

| 浪费类型 | 说明 |
|---|---|
| **预留浪费（over-reservation）** | 按最大长度预留，实际只用到一部分 |
| **内部碎片** | 序列结束时，预留块里没填满的尾部 |
| **外部碎片** | 显存被切成不连续小块，新请求找不到足够长的连续空间 |

论文实测：**现有系统 KV Cache 的有效利用率只有 20%~38%，即 60%~80% 的显存被白白浪费**。浪费的显存 = 本可以服务的并发 = 白买的吞吐。

### 方案：虚拟内存分页

| 操作系统 | PagedAttention |
|---|---|
| 进程 | 序列（请求） |
| 页面（4KB） | **块 Block（默认 16 个 token 的 KV）** |
| 页表 | **块表（Block Table）：逻辑块 → 物理块** |
| 按需分配页、允许不连续 | KV 块按需分配，物理上可以散落各处 |
| 共享内存页 + 写时复制 fork | **共享前缀块 + Copy-on-Write** |

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/PagedAttention原理.png|560]]

**带来的三件事**：
1. **按需分配**：序列增长才占块 → 显存浪费从 60~80% 降到 **<4%**（只剩最后一块的内部碎片）→ 同样显存能塞下更多并发 → 吞吐提升
2. **块粒度共享**：并行采样（一次 prompt 采多个输出）、beam search、相同 system prompt 的请求，前缀块直接共享引用，不再各存一份（论文实测此类场景内存最多省 55%）
3. **写时复制（CoW）**：共享前缀的请求一旦"分叉"（某个 token 不同了），才把共享块复制成私有块——和进程 fork 一个道理

### 效果（论文与官方博客数据）

| 对比 | 提升 |
|---|---|
| vs HuggingFace Transformers 原生 pipeline | **最高 24×** 吞吐 |
| vs TGI（HuggingFace 推理服务） | **3.5×** |
| vs FasterTransformer / Orca（论文 SOTA 基线） | **2~4×**（同延迟下） |
| LMSYS Chatbot Arena 生产实测 | 日均 3 万请求下 GPU 数量**减半**，较 HF 后端最高 30× |

## 2.2 连续批处理（Continuous Batching）：把 GPU 批喂满

批处理本身不是新事物，传统**静态批处理**的问题是：一批请求必须等**最慢的**那个完成才能整批结束，早完成的槽位一直空转。

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/连续批处理.png|560]]

- **连续批处理（迭代级调度）**出自 Orca（OSDI 2022）：**每生成一步（一次迭代）后**，完成的请求立刻退出、等待队列的新请求立刻补位
- vLLM 把它做得彻底：**因为 KV Cache 是分块的（PagedAttention），新请求加入不需要找连续大块显存**——两大技术互为前提，这是 vLLM 高效的关键组合
- 效果参考：Anyscale 的经典复现中，连续批处理比静态批处理**吞吐最高提升 23 倍**（同时 p50 延迟更低）

## 2.3 自动前缀缓存（Automatic Prefix Caching）

- **思想**：很多请求共享相同前缀（system prompt、few-shot 示例、RAG 文档、多轮对话历史、Agent 工具定义）——它们的 KV 块内容完全一样，**缓存复用，不必重算**
- **实现**：对每个块的内容做哈希 → 相同内容的块直接映射到同一物理块（引用计数管理）；配合 CoW 保证安全；按 **LRU 淘汰**
- **V1 的"零开销"前缀缓存**：V0 开启前缀缓存有可测的调度开销，V1 重写后 0% 命中率时性能退化 <1%，因此**默认开启**
- 典型收益：多轮对话、批量跑同一 system prompt 的任务，TTFT 大幅下降、吞吐显著提升（命中部分只需 decode）

> 记忆锚点：**PagedAttention 省的是"空间"（显存），连续批处理省的是"时间"（GPU 空转），前缀缓存省的是"计算"（重复 prefill）。三者叠加 = vLLM 的基本盘。**

---

# 3. 系统架构：从 V0 到 V1

## 3.1 V1 架构总览（2025 年起的默认引擎）

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/V1系统架构.png|520]]

| 组件 | 职责 | 关键设计 |
|---|---|---|
| **API Server / AsyncLLM** | 对外服务：OpenAI 兼容 API、Anthropic Messages API、gRPC；分词与多模态预处理在**独立进程异步**做，不阻塞 GPU 循环 | 前端还可做响应流式输出、工具解析 |
| **EngineCore** | 引擎主循环（独立进程），CPU 侧调度与 GPU 执行**流水线重叠** | 通过 ZeroMQ IPC 只传**增量 diff**，把 CPU 开销压到极低 |
| **Scheduler（调度器）** | 决定每步迭代谁上 GPU；**统一 token 预算**（`{request_id: token数}`），不再区分 prefill/decode 批次 | chunked prefill、抢占、优先级都在这一层 |
| **KV Cache 管理器** | 块表、块池、前缀缓存（LRU）、抢占重算 | 即 §2.1 的分页系统 |
| **Executor / GPU Worker** | 多进程（单机）或 Ray（多机）启动 GPU Worker | 张量并行下的对称架构：只传 diff，不做全量广播 |
| **ModelRunner + 注意力后端** | persistent batch（持久批：完成的请求不销毁、只改元数据）+ CUDA Graph / torch.compile 分段图 | 注意力后端可插拔：FlashAttention / FlashInfer / FlashMLA / Triton |
| **Sampler** | 采样（temperature/top-p/top-k）、logprobs、投机解码验证 | 与调度循环解耦 |

## 3.2 V0 → V1 演进（为什么重构）

| | V0（2023 初版） | **V1（2025-01 alpha 发布，同年成为默认）** |
|---|---|---|
| 进程模型 | 前端/引擎耦合 | **EngineCore 独立进程**，CPU 调度与 GPU 执行重叠 |
| 调度器 | prefill/decode 分开处理，分支复杂 | **统一 token 预算调度**，一套逻辑覆盖 chunked prefill、前缀缓存、投机解码 |
| 前缀缓存 | 可选、有调度开销 | **零开销、默认开启**（0% 命中时退化 <1%） |
| GPU 侧 | 每步重建批状态 | **persistent batch** + piecewise CUDA Graph + torch.compile |
| 性能 | — | 相同硬件下吞吐最高 **1.7×** |
| 多模态 | 事后修补 | 一等公民：预处理异步化、图像哈希前缀缓存、encoder cache |

> 演进的内在逻辑：模型推理快到一定程度后，**CPU 调度开销与 Python 瓶颈**成为新的短板（8B 模型在 H100 上单步 GPU 计算仅约 5ms，CPU 若跟不上，GPU 就在饿等）。V1 的重构全部围绕"把 CPU 开销藏进 GPU 执行的影子里"。

---

# 4. 调度与内存管理细节

### 一个请求的生命周期

```plaintext
到达 → 分词/多模态预处理（异步）
     → waiting 队列
     → 被调度（需满足：KV 有块可分 + token 预算未满）
     → prefill（可能被切成多个 chunk，与 decode 混跑）
     → running（每步 decode 一批 token；persistent batch 不销毁）
     → 完成 → 退出 → KV 块归还/进前缀缓存
```

### 关键机制

| 机制 | 做什么 | 为什么 |
|---|---|---|
| **Chunked Prefill** | 把长 prompt 的 prefill 切成块，与 decode 混在同一批迭代里跑 | 一个 32K 长文 prefill 会"卡住"整批 decode 一大段时间，ITL 尖刺；切块后长任务与短任务互相插步 |
| **抢占（Preemption）** | KV 块耗尽时，把 running 中**最后进入**的请求踢出，腾块给老请求 | 防止系统死锁；被抢占请求后续**重算**（重新 prefill，通常比换入快）或 **swap 到 CPU**（仅 V0，V1 只重算） |
| **优先级 / FCFS** | 默认先到先服务；可配优先级 | 业务分级 |
| **块大小（block-size）** | 默认 16 token/块 | 越小碎片越少但块表/元数据开销越大，16 是工程平衡点 |
| **Hybrid KV 管理** | 注意力块与 Mamba/SSM 状态块分开管理池 | 支持混合架构模型（如 Mamba 类层） |

### 与 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Transformer|Transformer]] 推理优化的对应关系

| 模型侧（改架构） | 服务侧（vLLM） |
|---|---|
| GQA / MQA / MLA 压缩 KV（见 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Transformer\|Transformer]] §8.5） | 分页管理 + 前缀缓存 + 块共享 |
| FlashAttention（精确算快） | 作为可插拔注意力后端直接使用 |
| 投机解码（架构无关） | 引擎级支持：n-gram / EAGLE / Medusa / MTP / draft 模型 |

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/投机解码.png|520]]

投机解码要点：**小模型/规则快速起草 k 个 token → 大模型一次前向并行验证 → 接受的留下、被拒处按目标模型分布重采样**——数学上与逐 token 采样完全同分布（无损），实测通常 2~3× 加速；**代价是接受率低时反而更慢**（草稿质量差 = 白做验证）。

---

# 5. 模型与量化支持

### 模型覆盖（200+ 架构）

| 类别 | 例子 |
|---|---|
| Decoder-only 文本 | LLaMA / Qwen / Mistral / DeepSeek / Gemma…（新模型常 Day-0 支持） |
| MoE | DeepSeek-V3、Mixtral、Qwen-MoE（专家并行 EP） |
| **混合架构** | 注意力 + Mamba/SSM 混合模型 |
| 多模态 VLM | LLaVA、Qwen-VL 等（图像即 token，走同一引擎） |
| Pooling 类 | embedding / rerank / reward / 分类模型（E5-Mistral、GTE、ColBERT） |
| 语音 | Whisper（语音转文字） |

### 量化（省显存 = 提并发 = 提吞吐）

| 方式 | 说明 |
|---|---|
| **权重量化** | FP8（动态，NVIDIA 主推）、INT8、INT4（AWQ / GPTQ）、GGUF、compressed-tensors 等 |
| **KV Cache 量化** | `--kv-cache-dtype fp8`：KV 减半 → 并发近乎翻倍（对精度更敏感，需评估） |
| 新格式 | MXFP8 / MXFP4 / NVFP4（新一代硬件原生低精度） |

> 量化的收益路径：权重减半 → 显存腾出 → KV 块池变大 → 并发/批变大 → 吞吐涨。**它不是单纯"算得快"，而是给 §2.1 的分页系统腾地盘。**

---

# 6. 多卡与多机：并行怎么选

![[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/并行部署拓扑.png|560]]

| 方式 | 切什么 | 适用场景 | 代价 |
|---|---|---|---|
| **TP 张量并行** | 层内的权重矩阵 | 单层放不下、想低延迟；卡间要有 NVLink | 每步 all-reduce 通信频繁 |
| **PP 流水线并行** | 层间分段 | 跨机（NVLink 够不着时）；层数多的巨模型 | 流水线气泡（靠 micro-batch 填） |
| **DP 数据并行** | 整模型复制 | 吞吐横向扩展；多副本互为灾备 | 需前置负载均衡 |
| **EP 专家并行** | MoE 的专家分布到各卡 | DeepSeek/Mixtral 类 | 专家路由通信 |
| **CP 上下文并行** | 超长序列切到多卡 | 百万级上下文 | 注意力跨卡通信 |
| **P/D 分离** | prefill 与 decode 用不同实例 | 两阶段资源画像完全不同，分开扩缩容（实验特性） | KV 要跨实例传输（LMCache / Mooncake / NIXL） |

**经验法则**：单层放不下 → TP；层数多要跨机 → PP；纯吞吐扩展 → DP；MoE → EP；prefill/decode 负载失衡 → P/D 分离。

---

# 7. 实战上手

## 7.1 安装与两条使用路径

```bash
pip install vllm            # 或使用官方 docker 镜像（版本与 CUDA/torch 强绑定，推荐镜像）
```

**路径一：离线批量推理（LLM 类）**

```python
from vllm import LLM, SamplingParams

llm = LLM(model="Qwen/Qwen2.5-7B-Instruct",
          gpu_memory_utilization=0.9)          # 预留 KV 池的显存比例

sp = SamplingParams(temperature=0.7, max_tokens=512, n=4)   # n=4 → 并行采样，prompt KV 共享
outs = llm.generate(["用一句话解释 PagedAttention"], sp)

for o in outs:
    print(o.outputs[0].text)                    # 4 个候选共享同一段 prompt 前缀块
```

**路径二：在线服务（OpenAI 兼容 API）**

```bash
vllm serve Qwen/Qwen2.5-7B-Instruct \
  --max-model-len 32768 \
  --gpu-memory-utilization 0.9 \
  --max-num-seqs 256
# 前缀缓存与 chunked prefill 在 V1 默认开启
```

```python
# 客户端 = 标准 OpenAI SDK，只换 base_url
from openai import OpenAI
client = OpenAI(base_url="http://localhost:8000/v1", api_key="EMPTY")
resp = client.chat.completions.create(
    model="Qwen/Qwen2.5-7B-Instruct",
    messages=[{"role": "user", "content": "你好"}],
    stream=True,
)
```

## 7.2 高频参数速查

| 参数 | 默认/典型值 | 作用与调法 |
|---|---|---|
| `--gpu-memory-utilization` | 0.9 | 给 KV 池的显存比例。**不要拉满**：激活、CUDA Graph、多模态 encoder 都要余量 |
| `--max-model-len` | 模型上限 | 按业务截断——KV 池按它预留，调小直接换并发 |
| `--max-num-seqs` | 1024（V1 默认） | 并发上限：延迟敏感调小，吞吐优先调大 |
| `--max-num-batched-tokens` | 数千~8192 | 每步 token 预算：影响 chunked prefill 粒度与 ITL 平稳度 |
| `--block-size` | 16 | KV 块大小，一般不动 |
| `-tp / --tensor-parallel-size` | 1 | 张量并行卡数 |
| `--kv-cache-dtype fp8` | 关 | KV 减半提并发，需评估精度 |
| `--quantization fp8/awq/gptq` | 关 | 权重量化 |
| `--enable-lora` | 关 | 多 LoRA 热插拔服务 |
| `--enable-auto-tool-choice --tool-call-parser …` | 关 | Agent 工具调用解析 |
| `--reasoning-parser …` | 关 | 思考型模型（DeepSeek-R1/Qwen3）拆分思考/正文 |
| `--enforce-eager` | 关 | 禁 CUDA Graph——**调试用**，生产别开 |

## 7.3 典型应用姿势

| 场景 | 怎么用 |
|---|---|
| **结构化输出** | OpenAI 接口 `extra_body={"guided_json": schema}`（xgrammar 后端），JSON 百分之百合法 |
| **RAG / Agent** | 长且固定的 system prompt + 文档前缀 → 前缀缓存命中，多轮成本大降 |
| **一题多答** | `n=k` 并行采样：prompt 的 KV 只算/存一份（CoW 分叉） |
| **embedding / rerank** | Pooling 接口部署检索模型 |
| **RL 训练的 rollout 引擎** | veRL 等 RLHF 框架用 vLLM 做高速采样；配套 sleep mode（训练时释放 KV 池显存）与权重热更新 |

## 7.4 监控与压测

- **Prometheus 指标**（`/metrics`）：重点看 `gpu_cache_usage_perc`（KV 池水位）、`num_preemptions`（>0 说明显存不够、在打架）、`num_requests_waiting`、TTFT/ITL 分布
- **官方压测**：`vllm bench serve` / `vllm bench throughput`（改并发数扫吞吐-延迟曲线）
- **调优决策树**：
```plaintext
吞吐低？
├─ KV 水位低（gpu_cache_usage 低）→ 并发没喂上：客户端并发/批处理
├─ preempt 频繁 → 显存不够：调小 max-model-len / 上量化 / 加卡
├─ prefix 命中低但有公共前缀 → 检查前缀是否逐字相同（哈希严格匹配）
└─ TTFT 尖刺 → 长 prefill 干扰：max-num-batched-tokens 调小 / chunked prefill
```

---

# 8. 与同类系统对比 + 选型

| 系统 | 定位 | 特点 |
|---|---|---|
| **vLLM** | 通用服务**事实标准** | PagedAttention、模型/硬件覆盖最广、社区最活跃、文档最全 |
| TGI | HuggingFace 官方 | Rust 实现、与 HF 生态紧耦合 |
| TensorRT-LLM | NVIDIA 极致性能 | 深度编译优化，性能上限高；部署复杂、绑定 NVIDIA |
| SGLang | 高吞吐 + 结构化 | RadixAttention（前缀树复用）与 vLLM 前缀缓存同思路，结构化输出强 |
| LMDeploy | 轻量高效 | TurboMind 引擎，量化友好 |
| llama.cpp / Ollama | 本地/边缘 | CPU、Mac 友好，适合个人玩模型，非生产并发场景 |

**选型口诀**：生产服务默认 **vLLM**；NVIDIA 卡想榨干算力且能忍受工程复杂度 → TensorRT-LLM；Agent/RAG 前缀复用极重 → 对比 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/SGLang|SGLang]]；笔记本上跑着玩 → Ollama。

---

# 9. 自检清单（能答出来才算学会）

1. prefill 和 decode 各自的瓶颈是什么？为什么 decode 是 memory-bound？（§1.1）
2. 批处理为什么能提速？批大小的硬上限由什么决定？（§1.2）
3. 默写 KV Cache 大小公式，并估算 Llama-3-8B @8K 的占用。（§1.3）
4. 传统按最大长度预留 KV 显存，会造成哪三种浪费？（§2.1）
5. PagedAttention 的块表如何工作？分别对应操作系统的哪些概念？（§2.1）
6. 为什么分页后显存浪费 <4%？（§2.1）
7. parallel sampling 为什么能省一半以上显存？CoW 什么时候触发？（§2.1）
8. 连续批处理解决什么问题？它和 PagedAttention 谁是谁的前提？（§2.2）
9. 前缀缓存命中的条件是什么？什么业务最受益？（§2.3）
10. V1 相比 V0 的四个核心改动？为什么要重构？（§3.2）
11. 抢占发生了说明什么？被抢占请求怎么恢复？（§4）
12. chunked prefill 在平衡哪两个指标？（§4 / §1.4）
13. TP/PP/DP/EP/P·D 各切什么？给一个 70B 模型 8 卡部署的搭配。（§6）
14. 投机解码什么时候反而变慢？（§4）
15. 线上 preempt 指标持续增长，你的处置顺序是什么？（§7.4）

---

# 10. 常见误区与注意事项

- ❌ 以为 vLLM 快"只是因为连续批处理"：**核心是 PagedAttention 的显存管理**；连续批处理在传统显存管理下会被碎片卡住，两者互为前提
- ❌ `gpu-memory-utilization` 拉到 0.99：激活、CUDA Graph、多模态 encoder、碎片都需要余量 → 启动或运行中 OOM
- ❌ 把 vLLM 当训练框架：它是**纯推理/服务引擎**；训练用 transformers/DeepSpeed 等，vLLM 在 RLHF 里只承担 rollout 采样
- ❌ 投机解码无脑开：草稿模型太弱、接受率低时**验证成本 > 收益**，反而变慢
- ❌ 混淆吞吐与延迟：吞吐优先就大并发大批；延迟敏感就压 `max-num-seqs`——参数方向相反
- ❌ KV cache 量化与权重量化等同看待：KV 量化直接影响注意力精度，更敏感，必须 A/B 评估
- ❌ 前缀缓存"前缀差不多就行"：哈希匹配要求**逐 token 一致**，system prompt 改一个字就全 miss（动态内容放后缀）
- ❌ 认为 vLLM 只能跑 NVIDIA：已支持 AMD、TPU、Gaudi、昇腾、Apple Silicon、x86/ARM CPU 等
- ✅ 看监控先看三件套：**KV 水位、preempt 次数、TTFT/ITL 分布**——大部分性能问题一眼定位
- ✅ 版本升级用官方 docker 镜像（与 torch/CUDA 强绑定），新模型常 Day-0 支持
- ✅ 深入源码顺序：`EngineCore.step()` → `Scheduler.schedule()` → `KVCacheManager` → `PagedAttention` kernel，一周能读通主干

---

# 11. 参考资料与延伸阅读

**原始论文与官方**
| 资料 | 说明 |
|---|---|
| Kwon et al., *Efficient Memory Management for LLM Serving with PagedAttention*, SOSP 2023 | https://arxiv.org/abs/2309.06180 vLLM 的理论根基，本笔记主纲 |
| vLLM 官方博客（2023-06 开源发布） | https://blog.vllm.ai/2023/06/20/vllm.html 24×/3.5× 数据出处 |
| vLLM V1 发布博客（2025-01） | https://blog.vllm.ai/2025/01/27/v1-alpha-release.html V1 重构全解析 |
| vLLM 官方文档 | https://docs.vllm.ai 特性矩阵、参数、模型支持、vllm bench |

**背景技术**
| 资料 | 说明 |
|---|---|
| Yu et al., *Orca*, OSDI 2022 | https://arxiv.org/abs/2206.01831 迭代级调度（连续批处理）来源 |
| Anyscale, *Continuous batching* 博客（2023） | https://www.anyscale.com/blog/continuous-batching-llm-inference 23× 数据与图解 |
| Dao et al., *FlashAttention*, 2022 | https://arxiv.org/abs/2205.14135 注意力内核（vLLM 后端之一） |
| GQA / MLA 论文 | 见 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Transformer\|Transformer]] §8.5 与参考资料 |
| Leviathan et al., *Speculative Decoding*, 2023 | https://arxiv.org/abs/2211.17192 投机解码理论与无损性证明 |
| Mooncake（KV 分离存储）, 2024 | https://arxiv.org/abs/2407.00079 P/D 分离场景的 KV 传输层 |

**图片说明**：本笔记 Image 文件夹内 6 张图均为自绘示意图（matplotlib），其中 PagedAttention 图与连续批处理图分别按 SOSP'23 论文与 Anyscale 博客的经典版式重绘汉化，详见 [[HydraLib/Documents/Structured Notes/07.人工智能/大语言模型/Image/图片来源说明|图片来源说明]]。
