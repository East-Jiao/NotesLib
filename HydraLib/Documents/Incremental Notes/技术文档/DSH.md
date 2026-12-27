---
title: DeepSeek Harness（DSH）架构学习笔记
aliases:
  - DSH 架构
  - DeepSeek Harness Notes
tags:
  - AI
  - Agent
  - Harness
  - DSH
  - Architecture
  - Cordis
created: 2026-12-01
---

# DeepSeek Harness（DSH）架构学习笔记

> [!info] 学习目标
> 从整体架构到运行时，再到插件扩展点，理解 DSH 如何把模型、Agent、工具、服务、事件和 UI 组合成一个可扩展的 Agent Harness。
>
> 本笔记面向有编程基础、但尚未系统学习软件架构的读者。代码以 TypeScript 伪代码或概念示例为主，具体 API 应以当前仓库版本为准。

> [!warning] 版本说明
> DSH 仍在快速演进。本文以官方仓库当前公开的 `docs/architecture.md`、`docs/architecture.zh.md`、`docs/subsystems/` 和开发 Cookbook 为依据。包名、API、配置字段可能随版本变化。实际开发前应核对当前仓库文档和类型定义。

## 目录

- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#01. DSH 的整体架构|01. DSH 的整体架构]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#02. 启动与插件组合：Profile、Bundle、Patch|02. 启动与插件组合：Profile、Bundle、Patch]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#03. Cordis：插件运行与依赖管理|03. Cordis：插件运行与依赖管理]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#04. 服务与能力：Provider、Service、Capability Seam|04. 服务与能力：Provider、Service、Capability Seam]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#05. Agent 核心：Agent、Session、Turn、Step|05. Agent 核心：Agent、Session、Turn、Step]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#06. 模型接入：LLM Provider 与 Adapter|06. 模型接入：LLM Provider 与 Adapter]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#07. Tool 系统：模型如何获得可调用能力|07. Tool 系统：模型如何获得可调用能力]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#08. 任务调度：模型决策与 Harness 执行|08. 任务调度：模型决策与 Harness 执行]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#09. Event：事件驱动与执行拦截|09. Event：事件驱动与执行拦截]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#10. Web Client 与 UI Slot|10. Web Client 与 UI Slot]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#11. 插件开发：设计、实现与维护|11. 插件开发：设计、实现与维护]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#12. 综合案例：Unity Project Assistant|12. 综合案例：Unity Project Assistant]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#13. 常见误区与问题速查|13. 常见误区与问题速查]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#14. 术语表|14. 术语表]]
- [[HydraLib/Documents/Incremental Notes/技术文档/DSH#15. 推荐学习顺序与官方资料|15. 推荐学习顺序与官方资料]]

---

# 01. DSH 的整体架构

## 1.1 DSH 是什么？

**DeepSeek Harness（DSH）是一个用于组织和运行 AI Agent 的 Harness。**

Harness 可以理解为“智能体运行框架”或“智能体执行环境”。它不只是把用户消息转发给大语言模型（LLM），还负责组织：

- 模型请求与响应；
- Agent 的执行循环；
- Session 会话与历史记录；
- Tool 工具注册、调用和执行；
- 文件系统、Shell、网络等外部能力；
- 权限、审批、沙箱与执行限制；
- 插件生命周期与运行时扩展；
- Web UI、会话展示和交互。

简单地说：

> LLM 负责理解和生成；Harness 负责给 Agent 提供运行环境，并管理它如何安全、有序地使用外部能力。

## 1.2 DSH 的核心设计思想：Everything is a Plugin

DSH 的架构文档强调：产品中的各个部分都通过 Cordis 插件组合，包括：

- 模型适配器；
- Tool Registry；
- Session 日志；
- Agent Loop；
- Web Client 功能。

这意味着 DSH 并不是一个“固定核心 + 若干外挂插件”的传统结构。基础能力本身也可以作为插件装配、替换或配置。

例如，Agent Loop 可以由一个默认插件提供，也可以在特定组合中替换；文件系统能力也可以切换到另一个 Provider。

### 为什么这样设计？

假设系统把所有功能都写死在一个巨大类中：

```text
DSH
 ├── 模型调用
 ├── 文件读取
 ├── 命令执行
 ├── 权限检查
 ├── 会话管理
 └── UI
```

那么修改文件系统可能影响 Agent，修改 UI 也可能影响会话逻辑，模块之间耦合很高。

插件化后，每项能力可以独立实现，再通过约定的服务和事件连接。

**耦合（Coupling）**：模块之间相互依赖的程度。耦合越高，修改一个模块越容易影响其他模块。

**模块化（Modularity）**：把系统拆分成职责清晰、边界明确的部分。

## 1.3 整体架构图
![[HydraLib/Archive Resource/Incremental Notes/DSH/Architecture_map.jpg]]

可以把架构理解为几个层次：

| 层次 | 主要职责 |
|---|---|
| Profile / Bundle | 决定启动时组合哪些插件 |
| Cordis | 管理插件、Context、服务、事件和生命周期 |
| Core Runtime | Session、Agent、Agent Loop、Tool Registry |
| Capability Services | LLM、文件系统、Shell、子 Agent 等能力 |
| Web Client | 浏览器端插件、Host 通信、UI 组合 |
| Providers / Consumers | 提供能力的具体实现，以及使用能力的模块 |

## 1.4 重要包与服务入口

官方架构文档给出了核心包及其 Context 服务键：

| 子系统 | 主要职责 | Context 服务 |
|---|---|---|
| `core/session` | SessionEvent 日志与内存存储 | `ctx.sessions` |
| `core/system-prompt` | Prompt Section 和 Tool Schema 组装 | `ctx.systemPrompt` |
| `core/tools` | Tool 注册与受保护执行管线 | `ctx.tools` |
| `core/agent` | Agent 接口、运行时注册表、Agent 事件 | `ctx.agents` |
| `core/agent-loop` | 默认 Agent 执行驱动 | `ctx.agentLoop` |
| `llm/llm` | 消息、流式响应、模型 Adapter 接口 | `ctx.llm` |

> [!tip] 阅读源码的切入点
> 不要一开始就从整个仓库随机翻文件。先从 `docs/architecture.md` 和 `docs/subsystems/` 建立模块地图，再进入对应 package。

---

# 02. 启动与插件组合：Profile、Bundle、Patch

这一部分解释 DSH 启动时如何决定“当前运行环境由哪些插件构成”。

## 2.1 Profile：运行配置方案

**Profile（配置档案 / 运行配置方案）** 是一套命名的插件组合配置。

它通常决定：

- 组合哪些 Bundle；
- 安装哪些额外插件；
- 使用哪份用户级 `cordis.patch.yml`；
- 采用什么运行形态。

官方提供的 Profile 模板包括：

| Profile | 用途 |
|---|---|
| `web` | Web UI 形态 |
| `headless` | 无 Web UI 的命令行/一次性运行形态 |
| `sdk` | SDK JSON-RPC 服务 |
| `sdk-minimal` | 精简 SDK 组合 |
| `acp` | 自动化 Agent Client Protocol 服务 |

可以把 Profile 理解为“启动时选择哪一套产品配置”。

## 2.2 Bundle：插件分发与组合单元

**Bundle（插件包 / 组合包）** 是一组 Cordis 配置行及其挂载代码的分发形式。

Profile 会按照顺序组合 Bundle。

例如概念上：

```text
Profile: web
  ├── dsh-base
  ├── dsh-web-app
  └── 用户 Patch
```

`dsh-base` 提供共享基础能力，`dsh-web-app` 增加浏览器应用。

## 2.3 Patch：对插件树进行配置覆盖

Patch 用于修改启动时的插件配置。

可以把它理解成配置层的“覆盖 / 插入操作”：

- 根据配置行 ID 替换整条配置；
- 插入新的配置行；
- 在更高优先级的配置层中调整已有组合。

官方文档描述的组合顺序大致是：

1. Profile 的有序 Bundles；
2. Profile 自带的 `cordis.patch.yml`；
3. Harness Home 中的用户 Patch；
4. 命令行 `--patch` 覆盖层。

后面的层可以对前面的配置进行覆盖或补充。

## 2.4 如何查看实际启动的插件树？

官方架构文档给出了查看配置树的方式：

```bash
dsh --profile web --dump-config
```

它可以帮助你确认机器当前实际启动了哪些配置行，而不是凭插件列表猜测。

> [!warning] 不要把安装等同于启用
> 一个插件存在于磁盘或安装列表中，不代表它一定进入当前 Profile 的运行时插件树。还需要看 Bundle、Profile 和 Patch 的实际组合结果。

---

# 03. Cordis：插件运行与依赖管理

Cordis 是 DSH 底层的插件框架。理解 Cordis，是理解 DSH 插件机制的关键。

## 3.1 Plugin：插件是什么？

Plugin 是一个可以被加载、运行、卸载的功能模块。

它可以：

- 注册 Service；
- 注册 Tool；
- 监听 Event；
- 注册 UI 扩展；
- 提供模型 Adapter；
- 组合其他服务。

插件通常有名称、依赖声明和入口函数。

概念示例：

```typescript
export const name = 'my-plugin';

export const inject = ['tools'];

export function apply(ctx: Context) {
  // 插件被激活后，在这里注册功能
}
```

说明：

- `name`：插件名称；
- `inject`：声明依赖哪些服务；
- `apply(ctx)`：插件激活时的入口；
- `ctx`：插件访问当前 Cordis 运行环境的上下文。

这是用于理解结构的示例，具体导入、类型和注册 API 以当前 DSH 包为准。

## 3.2 Context：插件如何访问其他能力？

**Context（上下文）** 可以理解为插件运行时能够访问的服务入口与注册环境。

例如：

```typescript
ctx.tools
ctx.llm
ctx.sessions
ctx.agents
ctx.slots
```

它们分别代表工具、模型、会话、Agent、UI 插槽等服务。

插件不必直接 `new` 出所有依赖，也不必直接引用另一个插件的内部实现类。

它通过 Context 获取已经注册的服务。

## 3.3 Inject：依赖声明

**依赖注入（Dependency Injection，DI）** 是一种设计方式：模块不自己创建所有依赖，而是声明需要什么，由运行环境提供。

例如：

```typescript
export const inject = ['tools'];

export function apply(ctx: Context) {
  // 依赖就绪后使用 ctx.tools
}
```

这里的 `inject` 表示插件需要 `tools` 服务。

如果服务尚未就绪，Cordis 会等待依赖满足后再激活对应插件执行逻辑。

这避免了插件在依赖未准备好时就访问服务。

## 3.4 插件生命周期

插件不是加载一次就永远存在。它有生命周期，概念上包括：

```text
创建 / 等待依赖
    ↓
加载
    ↓
激活
    ↓
运行
    ↓
卸载
    ↓
释放资源
```

Cordis 的一个重要机制是 **Reversible Effects（可逆副作用）**。

通俗解释：

插件注册一个工具、监听一个事件或创建一项资源时，这些注册动作应当有对应的清理方式。

插件卸载时，框架可以撤销它创建的注册和副作用。

例如：

- 注册 Tool → 卸载时移除 Tool；
- 监听 Event → 卸载时解除监听；
- 建立连接 → 卸载时关闭连接；
- 创建后台任务 → 卸载时取消或等待任务结束。

这也是为什么插件开发不能只考虑 `apply()`，还要考虑资源释放和重复加载。

## 3.5 Cordis 中几个重要术语

| 术语 | 通俗解释 |
|---|---|
| Context | 插件访问服务和进行注册的上下文 |
| Service | 通过 Context 暴露的服务 |
| Inject | 声明需要哪些服务 |
| Fiber | 插件或子生命周期的运行单元 |
| Effect | 注册产生的副作用及其清理关系 |
| Receiver | 事件接收者 / 监听器 |
| Scope | 限定注册或能力可见范围的作用域 |

**Scope（作用域）**：限定某项注册对哪些 Agent 或上下文可见。

例如，某个 Tool 可以全局注册，也可以只对一个 Agent 可见。不同作用域中可能出现相同名称的 Tool，但具体可见性和遮蔽规则需要结合注册位置判断。

---

# 04. 服务与能力：Provider、Service、Capability Seam

这一章是最容易混淆的部分，建议反复阅读。

## 4.1 Provider 是什么？

Provider 的基本含义是“提供某项能力的实现者”。

但在 DSH 中，不能把所有 Provider 都简单理解成模型厂商。

例如：

- LLM Provider：提供模型服务；
- Filesystem Provider：提供文件系统能力；
- Shell Provider：提供命令执行能力；
- Subagent Provider：提供子 Agent 创建或委派能力。

Provider 强调的是：**某个能力由谁、以什么方式实现。**

## 4.2 Service：服务契约

Service 是通过 Cordis Context 暴露给其他插件使用的服务。

它定义了使用者可以依赖的能力入口和数据约定。

例如 Shell Service 可以定义：

```text
Shell Service
  ├── run(command, options)
  ├── 返回执行结果
  └── 提供进程 / 取消相关能力
```

Consumer 不应该关心底层到底是本地 Shell 还是沙箱 Shell。

## 4.3 Capability Seam：完整的可替换能力

DSH 对可替换能力采用三角色设计：

1. **Service Definition**：定义能力契约；
2. **Service Provider**：提供具体实现；
3. **Consumer**：使用这项能力。

注意：官方文档中的 Seam 指的是三种角色组成的完整能力边界，而不是单独的接口。

### 以 Bash 执行为例

![[HydraLib/Archive Resource/Incremental Notes/DSH/Capability_seam.jpg]]

| 角色 | 例子 | 责任 |
|---|---|---|
| Service Definition | `dsh-shell` | 定义 Shell 服务和请求/结果类型 |
| Service Provider | `dsh-bash-local` | 在本机执行命令 |
| Service Provider | 沙箱执行后端 | 在受限制的环境中执行命令 |
| Consumer | `dsh-tool-bash` | 将 Shell 能力暴露为模型可调用的 `bash` Tool |

这种设计带来的好处：

假设原来使用本地 Shell，后来想换成沙箱 Shell。

只要新 Provider 实现同一 Service Definition，Consumer 就不需要知道底层实现发生了变化。

这就是 **面向接口编程（Programming to an Abstraction）** 的价值。

## 4.4 Plugin、Provider、Tool 的区别

| 名词 | 主要回答的问题 |
|---|---|
| Plugin | 这个功能模块如何装入和管理？ |
| Provider | 这项能力由谁实现？ |
| Service | 其他模块通过什么约定使用能力？ |
| Consumer | 哪个模块在使用这项能力？ |
| Tool | 如何把某项能力暴露给模型调用？ |

一个 Plugin 可以承担多个角色。例如一个插件可以注册 Service Provider，同时注册一个 Tool。

## 4.5 何时需要拆成三个包？

不需要为了“架构看起来专业”就把每个插件拆成三个包。

当能力有多个可替换实现，或者契约、实现、消费方需要独立演进时，分开更有价值。

如果只有一个简单实现，只有一个 Consumer，且没有独立演进需求，可以先放在一个包中。

> [!tip] 记忆方法
> Definition 规定“怎么用”；Provider 负责“怎么实现”；Consumer 决定“谁来使用”。

---

# 05. Agent 核心：Agent、Session、Turn、Step

这是 DSH 的运行时核心。

## 5.1 Agent 是什么？

Agent 可以理解为一个拥有执行状态、消息入口、上下文和运行能力的智能体实例。

它不等于 LLM。

LLM 是 Agent 使用的模型能力；Agent 则负责围绕模型组织任务、上下文、工具调用和执行过程。

## 5.2 Session：会话与持久化记录

Session 是一次持续交互和执行所依附的会话。

它不只是聊天记录，还承载模型选择、用户输入、Assistant 输出、工具调用、工具结果、Turn 和 Step 等事件。

DSH 的 Session 使用追加式事件日志（Append-only Event Log）。

**追加式日志**：新事件追加到末尾，不通过随意改写旧记录来表达状态变化。

例如：

```text
user/message
assistant/message
tool/call
tool/result
turn/start
step/start
step/end
turn/end
```

Session Event 可以用于恢复历史、生成 UI 投影和追踪任务过程。

## 5.3 Turn：一轮任务

Turn 可以理解为 Agent 对一段输入所进行的一轮完整处理。

一个 Turn 不一定只调用模型一次。

它可以包含多个 Step。

## 5.4 Step：一次模型请求及其工具调用

官方架构文档的定义非常关键：

**一个 Step = 一次模型请求 + 该请求产生的工具调用。**

例如：

```text
Turn
 ├── Step 1
 │    ├── 请求模型
 │    └── 调用 read_file
 │
 ├── Step 2
 │    ├── 再次请求模型
 │    └── 调用 search_files
 │
 └── Step 3
      ├── 再次请求模型
      └── 输出最终答案
```

## 5.5 Turn 和 Step 的区别

| 概念 | 含义 |
|---|---|
| Session | 持续会话及其事件历史 |
| Turn | 一轮任务处理 |
| Step | 一次模型请求及其工具调用 |
| Tool Call | 模型提出的一次工具调用 |
| Tool Result | 工具执行结果 |

![[HydraLib/Archive Resource/Incremental Notes/DSH/Agent_turn_step_flow.jpg]]

## 5.6 为什么需要这种分层？

因为一个复杂任务往往不能一次完成。

例如：

> 分析项目并修复代码问题。

Agent 可能需要：

1. 读取项目结构；
2. 分析相关代码；
3. 搜索引用关系；
4. 修改文件；
5. 运行测试；
6. 根据测试结果继续修改；
7. 汇总结果。

如果把它们全部看成一次模型请求，就难以管理执行状态和历史记录。

Turn / Step 的划分使执行过程更清晰，也方便取消、重试、记录和恢复。

---

# 06. 模型接入：LLM Provider 与 Adapter

## 6.1 LLM 是什么？

LLM（Large Language Model）即大语言模型。

例如 DeepSeek、OpenAI 等模型服务。

它负责理解输入、生成回答、提出工具调用等。

## 6.2 Provider 与 Model 的区别

| 概念 | 含义 | 示例 |
|---|---|---|
| Provider | 模型服务提供方 / 路由 | DeepSeek |
| Model | 具体模型标识 | `deepseek-chat` |
| API Key | 认证凭据 | 用户自己的密钥 |
| Adapter | 将 DSH 统一请求转换成供应商 API 调用的适配器 | DeepSeek Adapter |

一个 Provider 可能提供多个 Model。

同一个 Model 名称也不一定能脱离 Provider 独立确定调用方式。

## 6.3 Adapter：适配器模式

**Adapter（适配器）** 是一种设计模式，用于把不同接口转换成统一接口。

不同模型厂商的 API 在请求格式、响应格式、流式输出和工具调用协议上可能不同。

DSH 需要一个统一的 LLM 抽象。

不同 Adapter 负责处理各家 API 的差异。

概念流程：

```text
Agent Loop
    ↓
统一的 LLM 请求
    ↓
ctx.llm
    ↓
选择 Provider 对应 Adapter
    ↓
供应商 API
    ↓
Adapter 转换响应
    ↓
统一的 Stream / Message
    ↓
Agent Loop
```

## 6.4 为什么需要 Adapter？

假设没有 Adapter：

```text
Agent Loop
  ├── DeepSeek 专用请求逻辑
  ├── OpenAI 专用请求逻辑
  ├── 其他厂商专用请求逻辑
  └── 每家不同的流式解析逻辑
```

模型厂商越多，Agent Loop 越复杂。

有 Adapter 后：

```text
Agent Loop
    ↓
统一接口
    ↓
Adapter A / Adapter B / Adapter C
```

这样增加模型服务时，通常不需要改动 Agent Loop 本身。

---

# 07. Tool 系统：模型如何获得可调用能力

## 7.1 Tool 是什么？

Tool（工具）是暴露给模型的一项可调用能力。

例如：

- `read_file`
- `write_file`
- `search_web`
- `run_command`
- `run_unity_tests`

Tool 不等于一个完整插件。

插件可以注册一个或多个 Tool。

## 7.2 Tool Definition：工具定义

一个工具通常包含：

- `name`：名称；
- `description`：用途描述；
- `parameters`：输入参数 Schema；
- `output`：输出约定；
- `execute`：实际执行函数；
- 执行超时、并发安全等宿主侧元数据；
- 可选的 UI 展示信息。

**Schema（模式 / 数据结构约定）**：用机器可理解的方式描述数据应该有哪些字段、字段类型和约束。

例如一个读取文件工具：

```typescript
{
  name: 'read_file',
  description: '读取工作区内指定文件的文本内容',

  parameters: {
    path: 'string'
  },

  execute: async (args) => {
    // 真正读取文件
  }
}
```

上面是概念示例，不是完整可直接编译的 DSH 定义。

## 7.3 Tool 如何进入模型请求？

大致过程：

1. 插件将 Tool 注册到 `ctx.tools`；
2. Tool Registry 保存定义；
3. Prompt / Request Assembly 获取当前 Step 允许使用的工具 Schema；
4. 将工具定义加入模型请求；
5. 模型据此决定是否发起 Tool Call。

关键点：

**模型看到的是 Tool Schema，而不是插件的完整源代码。**

模型知道工具叫什么、做什么、参数怎么填，但实际执行函数由 Harness 管理。

## 7.4 Tool Call 如何执行？

```text
模型返回 Tool Call
       ↓
Tool Registry 查找工具
       ↓
解析参数并进行校验
       ↓
tools/pre-execute
       ↓
执行守卫 / 权限 / 审批检查
       ↓
tools/execute
       ↓
工具实际执行
       ↓
tools/post-execute
       ↓
tool/result
       ↓
结果进入 Session
       ↓
模型在后续 Step 中读取结果
```

工具定义与工具执行是两个不同阶段。

## 7.5 Tool 与 Provider 的关系

例如：

```text
Tool: bash
    ↓
Consumer
    ↓
Shell Service
    ↓
Provider
    ↓
本地 Shell / 沙箱 Shell
```

模型只需要知道 `bash` Tool 的参数 Schema。

至于底层采用本地 Shell 还是沙箱 Shell，由 Service Provider 负责。

---

# 08. 任务调度：模型决策与 Harness 执行

这一章回答一个关键问题：

**DSH 如何知道应该使用哪个插件？**

## 8.1 不要把任务规划和工具执行调度混为一谈

二者有区别：

| 概念 | 负责什么 |
|---|---|
| Task Planning | 决定任务拆分、步骤和目标 |
| Tool Selection | 模型根据任务与工具定义选择工具 |
| Tool Dispatch | Harness 根据 Tool Name 找到对应实现 |
| Tool Scheduling | 控制工具的顺序、并发、取消和执行限制 |
| Permission / Approval | 判断操作是否允许，是否需要用户批准 |

## 8.2 谁决定调用哪个 Tool？

主要由 LLM 根据当前请求、上下文以及可用工具的 Schema 决定。

例如当前 Agent 可用工具：

```text
read_file
write_file
search_web
run_command
```

用户要求：

> 搜索 Unity 新版本的变化，并分析它对当前项目的影响。

模型可能决定：

```text
1. search_web
2. read_file
3. read_file
4. 分析搜索结果和项目代码
5. 输出报告
```

这不是简单的关键词映射。

不是 Harness 检测到“搜索”两个字就强制调用搜索插件。

而是模型结合任务和工具描述决定产生怎样的 Tool Call。

Harness 则负责执行它选定的调用。

## 8.3 工具描述为什么重要？

模型通常通过工具名称、描述和参数 Schema 判断工具是否适用。

不清晰的描述：

```text
搜索文件。
```

更清晰的描述：

```text
在当前工作区内根据文件名称或匹配条件查找文件。
该工具只负责定位文件，不读取或修改文件内容。
```

描述应该明确：

- 能做什么；
- 不能做什么；
- 适用什么场景；
- 参数如何填写；
- 是否具有副作用。

## 8.4 多个同类 Tool 同时存在会怎样？

例如：

```text
Plugin A: search_web
Plugin B: internet_search
Plugin C: web_search
```

如果三个工具名称不同，它们可以同时存在。

但模型可能面临：

- 功能重复；
- 描述冲突；
- 选择不稳定；
- 上下文中工具 Schema 增多；
- 多个工具执行结果不一致。

如果同一个有效注册位置中出现同名 Tool，则可能触发注册冲突。DSH 的作用域机制也会影响可见性和遮蔽行为。

不要假设后加载的插件一定覆盖先加载的插件。

## 8.5 多个同类 Provider 同时存在会怎样？

要看它们注册的 Service 和路由规则。

例如，多个不同的 Shell Provider 可以实现同一个 Service Definition，但同一个运行时服务位置最终需要有明确的实现选择。

LLM Adapter 也有 Provider 路由注册规则。同一路由重复注册可能导致错误，而不是简单地自动轮换。

因此：

> “多个实现可以存在”不等于“同一个服务位置可以无条件同时使用多个实现”。

如果需要多个后端，通常应该设计明确的选择策略、路由或独立作用域。

## 8.6 并发工具调用

**并发（Concurrency）**：多个任务在同一时间段内交错或同时推进。

例如读取两个互不相关的文件：

```text
read_file(A.cs) ─────┐
                     ├── 并发
read_file(B.cs) ─────┘
```

但以下操作有依赖：

```text
创建文件
   ↓
写入内容
   ↓
运行编译
```

不能随意并发。

DSH Tool Definition 支持 `isConcurrencySafe` 相关声明。

它用于判断某个工具调用能否安全地加入并行执行组。

要注意：

- 默认不要假定工具可以并发；
- 共享状态必须考虑竞态；
- 文件写入、数据库修改等副作用操作要谨慎；
- 工具应支持取消信号；
- 并发安全不能仅凭“看起来互不相关”判断。

## 8.7 权限和审批

模型提出 Tool Call，不代表 Harness 必须执行。

执行之前还可能经过：

- 参数校验；
- 权限检查；
- 沙箱限制；
- 用户审批；
- 超时控制；
- 取消检查。

例如删除文件：

```text
模型提出删除请求
       ↓
Harness 检查参数
       ↓
检查权限策略
       ↓
需要审批？
   ├── 是：请求用户批准
   └── 否：继续
       ↓
执行删除
```

**Sandbox（沙箱）**：受限制的执行环境，用于限制程序可以访问的资源。

**Approval（审批）**：在执行敏感操作前要求用户确认。

---

# 09. Event：事件驱动与执行拦截

## 9.1 Event 是什么？

Event（事件）是一种模块间通信方式。

一个模块发生某件事后发布事件，其他模块可以监听它。

例如：

- Agent 创建；
- 用户提交消息；
- Tool 即将执行；
- Tool 执行结束；
- Session 发生变化。

事件机制可以避免生产者直接依赖所有监听者。

## 9.2 为什么需要事件？

假设 Agent 每次执行工具时，都直接调用：

```typescript
permissionPlugin.check();
loggingPlugin.record();
monitorPlugin.update();
uiPlugin.refresh();
```

那么 Agent 就必须知道这些插件的存在。

插件越多，Agent 越复杂。

事件驱动后：

```typescript
ctx.emit('some-event', payload);
```

需要关注该事件的插件自行监听即可。

生产者不必知道监听者是谁。

这是一种 **低耦合通信（Loosely Coupled Communication）**。

## 9.3 DSH 的三类事件领域

官方架构主要区分三个事件域：

| 事件域 | 主要内容 | 用途 |
|---|---|---|
| Session Events | 持久化的会话事实 | 历史、恢复、UI 回放 |
| Agent Events | Agent 运行过程中的实时事件 | 观察、修改或拦截执行 |
| Capability Events | 某项能力边界的事件 | 工具、文件系统、遥测等扩展 |

### Session Event

持久化事实，例如：

```text
user/message
assistant/message
tool/call
tool/result
turn/start
turn/end
```

适合记录必须在重载后仍然存在的事实。

### Agent Event

用于观察或干预正在运行的 Agent。

例如：

```text
agent/pre-step
agent/request
agent/assistant-stream
agent/turn-stopping
```

### Capability Event

例如：

```text
tools/pre-execute
tools/execute
tools/post-execute
tools/result
```

用于在能力边界处添加策略或处理逻辑。

## 9.4 Event 的分发模式

| 模式 | 含义 | 常见用途 |
|---|---|---|
| `emit` | 通知监听者 | 状态通知、观测 |
| `serial` | 按顺序执行并等待 | 有序检查点 |
| `parallel` | 并行执行监听者并等待 | 多个独立持久化/检查任务 |
| `waterfall` | 监听者依次处理，可修改、拒绝或委托 | 拦截、策略、转换 |

**Waterfall（瀑布式事件）** 可以理解成一条中间件链。

例如：

```text
Tool Call
   ↓
权限检查插件
   ↓
安全策略插件
   ↓
日志 / 监控插件
   ↓
真正执行
```

监听者可以决定：

- 继续交给下一个监听者；
- 修改允许修改的内容；
- 返回拒绝结果；
- 包装后续执行。

在 DSH 的 Waterfall 中，监听者通常需要通过 `next()` 委托后续处理。

概念示例：

```typescript
ctx.on('tools/pre-execute', async (exec, next) => {
  if (!isAllowed(exec)) {
    return {
      kind: 'deny',
      reason: '操作不允许'
    };
  }

  return next();
});
```

这是说明 Waterfall 的概念示例，实际类型与返回结构应以对应事件定义为准。

## 9.5 Tool 执行相关事件

| 事件 | 主要作用 |
|---|---|
| `tools/pre-execute` | 执行前策略检查、允许或拒绝 |
| `tools/execute` | 包装执行过程，例如超时、指标 |
| `tools/post-execute` | 执行后结果处理 |
| `tools/result` | 观察最终结果 |

不要把所有逻辑都塞进 `tools/pre-execute`。

应根据实际目标选择扩展点。

## 9.6 Event 与 Session Event 的区别

| 比较 | 普通运行时事件 | Session Event |
|---|---|---|
| 主要用途 | 通信、拦截、实时状态 | 记录持久事实 |
| 是否持久化 | 不一定 | 是 |
| 是否用于恢复历史 | 通常不是 | 是 |
| 示例 | `tools/pre-execute` | `tool/call` |

---

# 10. Web Client 与 UI Slot

UI 扩展是 DSH 的另一条重要扩展路线。

它和 Tool 系统不同：

- Tool 让模型获得能力；
- UI Slot 让插件向界面贡献组件。

## 10.1 Web Client 的基本分层

DSH Web Client 是浏览器端的 Cordis 插件应用。

官方文档将它的基础组织方式概括为：

- Client Modules：加载插件图；
- API Gateway：浏览器与 Host 的类型化通信；
- Slots：组合 React UI；
- Conversation：将 Session 历史转换为对应视图。

## 10.2 Slot 是什么？

**Slot（插槽）** 是宿主 UI 预留的扩展位置。

例如聊天界面可以预留：

```text
conversation.input.actions
conversation.header
conversation.chat.node
```

插件向这些位置注册组件。

宿主 Renderer 根据 Slot 定义把组件放入界面。

这样插件不需要直接修改宿主的整个 React 页面。

## 10.3 Slot 的五种类型

| 类型 | 含义 | 使用场景 |
|---|---|---|
| `single` | 单个展示位置 | 单一主组件 |
| `list` | 多个有序组件 | 工具按钮、扩展操作 |
| `keyed` | 根据 Key 选择组件 | 不同类型消息的渲染 |
| `chain` | 按顺序选择第一个匹配者 | 可替换展示策略 |
| `hoc` | 层层包装宿主内容 | 装饰、增强已有组件 |

**HOC（Higher-Order Component）**：高阶组件。可以理解为“用一个组件包裹另一个组件，为它增加行为或外观”。

## 10.4 Slot 冲突怎么处理？

不能简单地认为多个 UI 插件一定会覆盖彼此。

要看 Slot 类型：

- `list`：通常使用不同 ID 追加条目；
- `single`：一个位置由优先级决定当前展示者；
- `keyed`：不同 Key 可以对应不同条目，同一个位置则涉及替换；
- `chain`：按优先级寻找第一个返回有效结果的条目；
- `hoc`：多个包装层可以嵌套。

Slot 还有 scope 等概念，决定组件在哪种 Session / 根上下文中渲染。

## 10.5 Event 与 Slot 的区别

![[HydraLib/Archive Resource/Incremental Notes/DSH/Events_and_slot.jpg]]

| 需求 | 应该考虑 |
|---|---|
| 监听工具即将执行 | Event |
| 拦截危险操作 | Waterfall / Guard |
| 记录 Agent 状态 | Event / Session Event |
| 在聊天界面添加按钮 | UI Slot |
| 自定义聊天消息节点 | Conversation Node + Renderer |
| 显示实时流式文本 | Agent Stream / Client UI |

不要用事件系统来替代 UI Slot，也不要用 Slot 来处理业务权限。

---

# 11. 插件开发：设计、实现与维护

## 11.1 开发前先确定扩展点

先明确要解决的问题，再选择机制。

| 目标 | 应考虑的机制 |
|---|---|
| 给模型增加可调用动作 | Tool |
| 接入模型服务 | LLM Adapter |
| 提供文件系统后端 | Filesystem Provider |
| 提供 Shell 后端 | Shell Service Provider |
| 拦截工具执行 | Tools Event / Guard |
| 监听 Agent 生命周期 | Agent Event |
| 添加 UI 控件 | UI Slot |
| 展示自定义聊天消息 | Conversation Node |
| 创建后台任务 | Jobs |
| 接入外部工具服务器 | MCP |
| 委派子 Agent | Subagent Provider / Tool |

## 11.2 一个插件应当具备什么？

概念上至少要考虑：

```text
my-plugin/
  ├── package.json
  ├── src/
  │    ├── index.ts
  │    ├── tools/
  │    ├── services/
  │    └── events/
  └── tests/
```

实际目录结构根据插件复杂度和官方包规范决定，不必为了形式而拆分目录。

## 11.3 工具描述要准确

模型主要依据工具的名称、描述和参数 Schema 选择工具。

因此：

- 名称应表达明确动作；
- 描述应清楚说明能力边界；
- 参数应尽量少且语义明确；
- 输出应稳定；
- 副作用必须说明；
- 不要把多个不相关功能塞进一个万能工具。

## 11.4 安全性

尤其是涉及文件、Shell、网络和凭据的插件。

需要考虑：

- 路径穿越；
- 工作区边界；
- 命令注入；
- SSRF；
- 凭据泄露；
- 超时；
- 取消；
- 沙箱；
- 权限审批；
- 日志中的敏感信息。

**路径穿越（Path Traversal）**：通过 `../` 等路径片段访问预期目录之外的文件。

**命令注入（Command Injection）**：把不可信输入拼进命令，导致执行了非预期命令。

**SSRF**：服务端请求伪造，攻击者诱导程序访问本不应访问的网络资源。

## 11.5 并发和取消

Tool 应认真声明是否并发安全。

对于长时间任务，应考虑 `AbortSignal` 一类取消机制，并将执行上下文提供的取消信号传递给底层任务。

不能只让 UI 显示“已取消”，而后台进程仍然继续运行。

## 11.6 生命周期和资源释放

插件卸载时要确保：

- 事件监听器解除；
- Tool / Service 注册撤销；
- 文件句柄关闭；
- 网络连接关闭；
- 后台任务停止；
- 定时器清理；
- 不留下重复监听器。

## 11.7 测试建议

至少覆盖：

| 测试 | 检查内容 |
|---|---|
| 注册测试 | 插件能否正确加载 |
| 依赖测试 | 依赖服务未就绪时能否正确等待 |
| 参数测试 | 错误参数是否被拒绝 |
| 正常执行测试 | 工具是否正确返回 |
| 权限测试 | 未授权操作是否被阻止 |
| 并发测试 | 并发时是否产生竞态 |
| 取消测试 | 取消后是否停止执行 |
| 卸载测试 | 资源是否正确清理 |
| 冲突测试 | 重复注册是否正确报错 |

---

# 12. 综合案例：Unity Project Assistant

假设我们要开发一个 Unity 项目助手插件。

目标：

- 分析 Unity 项目；
- 搜索脚本；
- 检查编译错误；
- 运行测试；
- 展示测试报告。

## 12.1 架构设计

```text
unity-project-assistant
│
├── Tools
│   ├── inspect_unity_project
│   ├── find_compile_errors
│   └── run_unity_tests
│
├── Services
│   ├── UnityProjectService
│   └── UnityTestService
│
├── Providers
│   ├── LocalUnityProjectProvider
│   └── UnityTestRunnerProvider
│
├── Events
│   └── 监听执行状态
│
└── UI
    ├── 项目状态面板
    └── 测试结果视图
```

以上是一个可能的逻辑拆分，不代表官方要求必须按此目录结构实现。

## 12.2 执行过程

用户：

> 帮我检查这个 Unity 项目有没有编译错误，并运行测试。

流程：

1. Agent 接收用户输入；
2. Agent Loop 开启 Turn；
3. Prompt Assembly 组装上下文与可用 Tool Schema；
4. LLM 选择 `inspect_unity_project`；
5. Harness 查找并执行 Tool；
6. Tool Consumer 使用 Unity Project Service；
7. Provider 读取项目；
8. 结果返回模型；
9. 模型选择 `find_compile_errors`；
10. Harness 执行检查；
11. 模型决定运行测试；
12. 测试结果写入 Session；
13. UI 读取事件并展示报告；
14. Agent 输出总结。

## 12.3 这个案例体现了什么？

| DSH 概念 | 案例中的对应物 |
|---|---|
| Plugin | Unity Project Assistant |
| Tool | inspect / find errors / run tests |
| Service Definition | UnityProjectService |
| Provider | 本地 Unity 项目访问实现 |
| Consumer | 向模型提供 Tool 的模块 |
| Agent Loop | 组织执行过程 |
| Session | 记录检查和测试历史 |
| Event | 监听执行状态 |
| UI Slot | 展示项目状态和测试报告 |

---

# 13. 常见误区与问题速查

## 13.1 Provider 就是模型厂商吗？

不完全是。

LLM Provider 是模型服务提供方，但 DSH 还有其他能力领域的 Provider。

## 13.2 Plugin 就是 Tool 吗？

不是。

Plugin 是扩展模块，Tool 是可以提供给模型调用的能力定义。

一个 Plugin 可以注册多个 Tool。

## 13.3 模型会直接执行工具吗？

不会。

模型产生 Tool Call，Harness 根据注册表查找实现，再执行权限、参数和调度逻辑。

## 13.4 安装了插件，模型就一定能使用它吗？

不一定。

插件需要进入当前运行时组合，并且它注册的 Tool 还要对当前 Agent 可见，相关 Schema 才可能进入模型请求。

## 13.5 同类插件能不能一起安装？

可以存在，但需要考虑注册冲突、作用域、Provider 选择、模型工具选择和 UI Slot 规则。

不能笼统地认为一定覆盖或一定冲突。

## 13.6 Event 和 Session Event 一样吗？

不一样。

普通运行时 Event 用于通信和执行扩展；Session Event 是持久化的会话事实。

## 13.7 UI Slot 是不是事件？

不是。

Slot 是 UI 组合位置；Event 是运行时通信机制。

## 13.8 Harness 是否负责规划所有任务？

不完全是。

模型参与任务理解和工具选择；Agent Loop 管理执行循环；Harness 管理工具注册、执行、权限和运行时状态。某些可选规划插件还可以提供更明确的任务计划机制。

---

# 14. 术语表

| 英文 | 中文 | 简要解释 |
|---|---|---|
| Harness | 智能体运行框架 | 组织 Agent 运行的基础设施 |
| Agent | 智能体 | 使用模型和工具完成任务的运行实体 |
| LLM | 大语言模型 | 理解输入并生成输出的模型 |
| Provider | 提供方 | 某项能力的具体实现者 |
| Adapter | 适配器 | 将不同 API 转换成统一接口 |
| Plugin | 插件 | 可加载和卸载的扩展模块 |
| Cordis | 插件框架 | DSH 的插件、服务、事件管理基础 |
| Context | 上下文 | 插件访问服务和进行注册的入口 |
| Inject | 依赖注入声明 | 声明插件需要哪些服务 |
| Service | 服务 | 通过 Context 提供的能力入口 |
| Consumer | 消费方 | 使用某项服务的模块 |
| Service Definition | 服务定义 | 定义能力契约和类型 |
| Service Provider | 服务提供实现 | 实现服务契约 |
| Capability Seam | 能力边界 | Definition、Provider、Consumer 的组合 |
| Tool | 工具 | 暴露给模型调用的能力 |
| Tool Schema | 工具模式 | 模型理解工具参数的结构 |
| Tool Call | 工具调用 | 模型提出的工具执行请求 |
| Tool Registry | 工具注册表 | 管理工具定义和查找 |
| Agent Loop | Agent 循环 | 组织模型请求和工具调用的执行驱动 |
| Session | 会话 | 交互与执行历史的载体 |
| Session Event | 会话事件 | 持久化的会话事实 |
| Turn | 轮次 | 一轮完整任务处理 |
| Step | 步骤 | 一次模型请求及其工具调用 |
| Scope | 作用域 | 限定注册或能力可见范围 |
| Event | 事件 | 模块之间的通信消息 |
| Waterfall | 瀑布式事件 | 允许监听者依次处理、委托或中断 |
| Slot | UI 插槽 | 宿主界面预留的扩展位置 |
| Renderer | 渲染器 | 将 UI 组件转换成实际界面 |
| Schema | 数据结构约定 | 描述数据字段和类型 |
| DI | 依赖注入 | 由外部提供模块所需依赖 |
| Sandbox | 沙箱 | 受限制的执行环境 |
| Approval | 审批 | 敏感操作执行前的用户确认 |
| HMR | 热模块替换 | 开发过程中重新加载模块或配置 |

---

# 15. 推荐学习顺序与官方资料

## 15.1 建议学习顺序

1. 先理解整体架构和 Profile / Bundle；
2. 学习 Cordis 的 Plugin、Context、Inject；
3. 理解 Service Definition / Provider / Consumer；
4. 理解 Session、Agent、Turn、Step；
5. 阅读 Tool Registry 和执行管线；
6. 理解 Event 的不同分发模式；
7. 最后学习 UI Slot 和实际插件开发。

## 15.2 官方文档

以下链接均指向 DeepSeek Harness 官方仓库。

### 架构基础

- [Architecture（英文）](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/architecture.md)
- [Architecture（中文）](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/architecture.zh.md)
- [Subsystems 索引](https://github.com/deepseek-ai/deepseek-harness/tree/master/docs/subsystems)
- [Core 子系统](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/core.md)

### 插件与能力

- [Cordis Primer](https://github.com/deepseek-ai/deepseek-harness)
- [插件开发实践：三角色能力设计](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/practice/index.zh.md)
- [Extension Cookbook](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cookbook/extension-cookbook.md)
- [Tool 子系统](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/tools.md)

### UI 与事件

- [Slots 子系统](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/slots.zh.md)
- [Web Client 架构](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/web-client.md)
- [事件生产者与消费者索引](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/event-producer-consumer.md)

## 15.3 学习时的核心问题

每阅读一个插件，都试着回答：

1. 它属于哪个 Profile / Bundle？
2. 它依赖哪些 Context Service？
3. 它注册了什么 Service、Tool 或 Event？
4. 它有没有 Provider / Consumer 的角色？
5. 它的功能如何进入 Agent 的运行流程？
6. 它是否会影响 Session 或 UI？
7. 卸载时如何清理资源？

如果你能回答这七个问题，就已经具备分析 DSH 插件架构的基本能力。

---

> [!success] 最终记忆框架
> - Profile / Bundle 决定插件如何组合。
> - Cordis 管理插件、Context、依赖和生命周期。
> - Service / Provider / Consumer 组织可替换能力。
> - Agent / Session / Turn / Step 组织任务执行。
> - LLM Adapter 接入不同模型。
> - Tool Registry 让模型获得可调用能力。
> - Agent Loop 组织模型请求和工具执行。
> - Event 提供运行时通信与拦截。
> - UI Slot 提供浏览器界面扩展。
>
> 先理解这些边界，再看具体插件代码，就不会被大量 API 和目录结构淹没。
