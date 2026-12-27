# OpenAI接口的API 调用
DeepSeek API 是 DeepSeek 官方提供的模型调用接口，使用与OpenAI完全兼容的 HTTP API 格式。凡是支持 OpenAI 接口的 SDK 和软件，只需修改 `base_url` 和 `model` 两个配置，就能零改动切换

调用前先明确几个核心概念：

|    概念    |                                               说明                                                |
| :------: | :---------------------------------------------------------------------------------------------: |
| API Key  |                      访问凭证，在开放平台创建，请求时放在请求头 `Authorization: Bearer <key>` 中                      |
| base_url | 接口基础地址，`https://api.deepseek.com`（旧文档中的 `https://api.deepseek.com/v1` 同样兼容，`v1` 只是接口路径，与模型版本无关） |
|  model   |                        模型名称，当前为 `deepseek-v4-flash` / `deepseek-v4-pro`                         |
|  token   |                  模型处理文本的最小单位，也是计费单元。约 1 个中文字符 ≈ 0.6 token，1 个英文字符 ≈ 0.3 token                   |
| messages |                                   对话消息列表，由 role + content 组成                                    |

### 模型
| 模型名 | 特点 | 上下文长度 | 输出上限 | 并发限制 |
| :--: | :--: | :--: | :--: | :--: |
| `deepseek-v4-flash` | 轻量版，速度快、价格低 | 1M | 384K | 2500 |
| `deepseek-v4-pro` | 旗舰版，推理与 Agent 能力强 | 1M | 384K | 500 |

两个模型都同时支持思考模式与非思考模式，通过 `thinking` 参数切换

>模型命名沿革：旧模型名 `deepseek-chat`（非思考）与 `deepseek-reasoner`（思考）已于 2026-07-24 停止使用。过渡期内二者分别映射到 `deepseek-v4-flash` 的非思考/思考模式


# 环境准备

### 获取 API Key
1. 登录 DeepSeek 开放平台（platform.deepseek.com）
2. 进入 "API keys" 页面，创建密钥（可自定义名称）
3. 新账号需要充值（或使用赠送余额）后才能调用

### 安装 SDK
官方推荐直接使用 OpenAI 官方 SDK，无需安装 DeepSeek 专用包：
```bash
pip install openai
```

### 设置环境变量
不要将API Key硬编码在代码里，否则提交到Git仓库会直接泄露密钥。推荐存进环境变量：
```powershell
# Windows PowerShell
$env:DEEPSEEK_API_KEY="sk-xxxxxxxx"
```

```bash
# Linux / macOS
export DEEPSEEK_API_KEY="sk-xxxxxxxx"
```

Python 中用 `os.environ.get()` 安全读取，变量不存在时返回 `None` 而不报错：
```python
import os
api_key = os.environ.get("DEEPSEEK_API_KEY")
```
多个环境的密钥管理可以配合 `.env` 文件 + `python-dotenv` 使用。


# 方式一：requests 直接调用（了解原理）
DeepSeek API 本质就是一个 HTTP 接口，不用任何 SDK 也能调用。理解这一步，才能明白 SDK 到底替你做了什么：
```python
import os
import requests

resp = requests.post(
    "https://api.deepseek.com/chat/completions",   # 完整接口路径 = base_url + /chat/completions
    headers={
        "Authorization": f"Bearer {os.environ['DEEPSEEK_API_KEY']}",
        "Content-Type": "application/json",
    },
    json={
        "model": "deepseek-v4-flash",
        "messages": [
            {"role": "system", "content": "You are a helpful assistant."},
            {"role": "user", "content": "用一句话介绍 Python"},
        ],
        "thinking": {"type": "disabled"},   # 关闭思考模式，更快更便宜
        "stream": False,
    },
    timeout=60,
)

data = resp.json()
print(data["choices"][0]["message"]["content"])
```
**底层机制**
- 请求是标准 HTTP POST，请求体是 JSON，认证方式是请求头 `Authorization: Bearer <API Key>`
- 响应也是 JSON，最核心的字段是 `choices[0].message.content`，即模型生成的文本
- **API 是无状态的**：服务器不保存任何对话历史，每次请求必须携带完整的 `messages`，模型才能"记得"之前说了什么。这也解释了为什么上下文长度（1M）会限制对话轮数——历史越长，占用的 token 越多，费用越高
- 每次调用都要自己处理状态码、JSON 解析、流式解析、超时重试，代码越来越啰嗦，这就是引入 SDK 的原因


# 方式二：OpenAI SDK 调用（推荐）
SDK 替你封装了 HTTP 请求、JSON 序列化/反序列化、流式迭代、超时重试，并且返回类型化对象，有 IDE 自动补全和类型检查：
```python
import os
from openai import OpenAI

client = OpenAI(
    api_key=os.environ.get("DEEPSEEK_API_KEY"),
    base_url="https://api.deepseek.com",
)

response = client.chat.completions.create(
    model="deepseek-v4-flash",
    messages=[
        {"role": "system", "content": "You are a helpful assistant."},
        {"role": "user", "content": "Hello!"},
    ],
    stream=False,
)

print(response.choices[0].message.content)
```

### 响应对象结构
`response` 是一个 Pydantic 模型对象，主要字段：

| 字段 | 说明 |
| :--: | :--: |
| `response.id` | 本次对话的唯一标识 |
| `response.model` | 实际使用的模型名 |
| `response.created` | Unix 时间戳（秒） |
| `response.choices` | 生成结果列表（通常只有 1 个） |
| `response.choices[0].message.content` | 模型生成的文本内容 |
| `response.choices[0].message.reasoning_content` | 思考模式下的思维链内容 |
| `response.choices[0].finish_reason` | 停止原因，见下表 |
| `response.usage` | token 用量统计，见"限速与计费" |

`finish_reason` 是排错的第一参考：

| 取值 | 含义 |
| :--: | :--: |
| `stop` | 模型自然停止（正常结束） |
| `length` | 输出达到 `max_tokens` 或上下文上限，内容被截断 |
| `content_filter` | 输出触发内容过滤策略 |
| `tool_calls` | 模型请求调用工具 |
| `insufficient_system_resource` | 后端推理资源不足，生成被打断 |

### messages 消息结构
对话消息列表是请求的核心，每种角色职责不同：

| role | 含义 | 典型用法 |
| :--: | :--: | :--: |
| `system` | 系统指令 | 设定人设、规则、输出格式，优先级最高 |
| `user` | 用户输入 | 用户的问题或指令 |
| `assistant` | 模型回复 | 多轮对话时把历史回复拼接回来 |
| `tool` | 工具返回结果 | 配合工具调用使用，必须带 `tool_call_id` |

```python
messages = [
    {"role": "system", "content": "你是一位严谨的 Python 老师"},
    {"role": "user", "content": "什么是生成器？"},
    {"role": "assistant", "content": "生成器是..."}
]
```

**多轮对话的拼接**：由于 API 无状态，多轮对话的本质就是不断把"用户问题 + 模型回复"追加进 `messages` 再发出去：
```python
messages = [{"role": "system", "content": "你是一位严谨的 Python 老师"}]

messages.append({"role": "user", "content": "什么是生成器？"})
response = client.chat.completions.create(model="deepseek-v4-flash", messages=messages)

messages.append(response.choices[0].message)   # 直接把 message 对象追加回历史（自动带 role="assistant"）
messages.append({"role": "user", "content": "举个例子"})
response = client.chat.completions.create(model="deepseek-v4-flash", messages=messages)
```
`response.choices[0].message` 可以直接追加进 `messages`，SDK 会自动序列化，无需手动构造字典


# 常用参数
|         参数         |              类型/范围               |   默认值   |            作用             |
| :----------------: | :------------------------------: | :-----: | :-----------------------: |
|      `model`       |               字符串                |   必填    |            模型名            |
|     `messages`     |                列表                |   必填    |           对话消息            |
|   `temperature`    |              0 ~ 2               |   1.0   |        采样温度，越大越随机         |
|      `top_p`       |              0 ~ 1               |   1.0   | 核采样，与 temperature 建议二选一调整 |
|    `max_tokens`    |                整数                |  模型默认   |      限制输出最大 token 数       |
|       `stop`       |            字符串/字符串列表             |    无    |     遇到这些词停止生成，最多 16 个     |
|      `stream`      |                布尔                |  False  |          是否流式输出           |
|     `thinking`     | `{"type": "enabled"/"disabled"}` | enabled |          思考模式开关           |
| `reasoning_effort` |         low / high / max         |  high   |           思考强度            |
| `response_format`  |    `{"type": "json_object"}`     |  text   |        强制 JSON 输出         |
|      `tools`       |                列表                |    无    |       工具定义，最多 128 个       |
|     `user_id`      |               字符串                |    无    |     业务侧用户标识（用于隔离与限速）      |

`frequency_penalty` 和 `presence_penalty` 已废弃，传入不会有任何效果。

### temperature
temperature 控制的是**采样的随机性**：值越低，概率分布越"尖锐"，输出越确定；值越高，越容易选中低概率词，输出越发散。官方建议按场景设置：

| 场景 | temperature |
| :--: | :--: |
| 代码生成 / 数学解题 | 0.0 |
| 数据抽取 / 分析 | 1.0 |
| 通用对话 | 1.3 |
| 翻译 | 1.3 |
| 创意类写作 / 诗歌 | 1.5 |

### stop 停止序列
模型生成到 `stop` 中任意一个字符串时立即停止（结果中不含该字符串）。例如让模型写代码时设置 `stop=["```"]`，可以保证只输出代码块内容而不包含结尾符号。


# 流式输出
### 为什么用流式
非流式请求要等模型**全部生成完**才返回，长回答可能要等几十秒，体验很差。流式模式下服务器每生成一小段就立刻推给客户端，用户能边看边等，首字延迟大幅降低

### 底层机制：SSE
流式输出基于 **SSE（Server-Sent Events）** 协议，响应头是 `Content-Type: text/event-stream`。服务器按行推送数据，每行格式为 `data: <JSON>`，全部生成完毕后以 `data: [DONE]` 结尾。SDK 已处理这些细节，直接用 `for chunk in response` 迭代即可

### 非思考模式流式调用
```python
response = client.chat.completions.create(
    model="deepseek-v4-flash",
    messages=[{"role": "user", "content": "写一首关于秋天的短诗"}],
    stream=True,
    extra_body={"thinking": {"type": "disabled"}},
)

for chunk in response:
    delta = chunk.choices[0].delta
    if delta.content:
        print(delta.content, end="", flush=True)
```
**关键点**
- 流式响应没有 `message`，而是 `delta`（增量），每个 chunk 只带一小段新增内容
- 第一个 chunk 通常只有 `role`、内容为空，必须判空再拼接
- `finish_reason` 在最后一个 chunk 才会是 `stop`，之前都是 `None`
- 设置 `stream_options={"include_usage": True}` 后，`[DONE]` 之前会多一个带 `usage` 统计的 chunk（该 chunk 的 `choices` 为空数组）

### 思考模式流式调用
思考模式下，思维链和正式回答分两个字段推送，要分别收集：
```python
response = client.chat.completions.create(
    model="deepseek-v4-flash",
    messages=[{"role": "user", "content": "9.11 和 9.8 哪个大？"}],
    stream=True,
    reasoning_effort="high",
    extra_body={"thinking": {"type": "enabled"}},
)

reasoning_content = ""
content = ""
for chunk in response:
    delta = chunk.choices[0].delta
    if delta.reasoning_content:
        reasoning_content += delta.reasoning_content   # 思维链，思考阶段推送
    if delta.content:
        content += delta.content                        # 正式回答
```


# 思考模式

### 原理
思考模式是 DeepSeek 的思维链(Chain-of-Thought)实现：模型在给出最终答案前，先输出一段内部推理过程再作答，能显著提升数学、逻辑等复杂任务的准确率。代价是更长的等待时间，且思维链同样计入输出 token 计费（可在 `usage.completion_tokens_details.reasoning_tokens` 中看到）。

### 开关与强度
| 参数 | 取值 | 说明 |
| :--: | :--: | :--: |
| `thinking.type` | `enabled` / `disabled` | 思考模式开关，**默认开启** |
| `reasoning_effort` | `low` / `high` / `max` | 思考强度，默认 `high` |

`thinking` 是 DeepSeek 的扩展参数，OpenAI SDK 不认识它，必须放进 `extra_body` 里透传；`reasoning_effort` 是 SDK 原生支持参数：
```python
response = client.chat.completions.create(
    model="deepseek-v4-pro",
    messages=messages,
    reasoning_effort="max",                            # SDK 原生参数
    extra_body={"thinking": {"type": "enabled"}},      # DeepSeek 扩展参数，必须放 extra_body
)
```
`reasoning_effort` 实际映射：`low→low`，`medium→high`，`high→high`，`xhigh→high`，`max→max`（`medium`、`xhigh` 仅为兼容旧软件保留）。

### 思考模式下的限制
- **不支持** `temperature`、`top_p` 等采样参数——传入不报错但不会生效
- 思维链通过 `reasoning_content` 字段返回，与 `content` 同级

### 多轮对话的拼接规则
- **无工具调用**：之前的 `reasoning_content` 不需要回传（传了也会被 API 忽略），只拼接 `content` 即可
- **有工具调用**：必须把 `reasoning_content` 一并回传，否则返回 **400 错误**
原因：工具调用场景下，模型需要在多轮"思考 → 调用 → 再思考"中保持推理连贯，思维链是推理状态的一部分。


# JSON 结构化输出
让模型输出能被 `json.loads()` 直接解析的合法 JSON，便于程序化处理。
### 使用要点
1. 请求参数设置 `response_format={"type": "json_object"}`
2. **prompt 中必须出现 "json" 字样**，并给出期望输出格式的样例，否则模型可能无限生成空白字符，表现为"卡住"
3. 合理设置 `max_tokens`，防止 JSON 被截断成非法格式
4. 若 `finish_reason == "length"`，说明生成被截断，JSON 可能不完整，需增大 `max_tokens` 或精简 prompt 后重试
5. 官方提示：JSON 模式有小概率返回空 `content`，代码需对空结果做容错
```python
import json
from openai import OpenAI

client = OpenAI(api_key="<your api key>", base_url="https://api.deepseek.com")

system_prompt = """The user will provide some exam text. Please parse the "question" and "answer" and output them in JSON format.
EXAMPLE INPUT: Which is the highest mountain in the world? Mount Everest.
EXAMPLE JSON OUTPUT:
{"question": "Which is the highest mountain in the world?", "answer": "Mount Everest"}"""

messages = [
    {"role": "system", "content": system_prompt},
    {"role": "user", "content": "Which is the longest river in the world? The Nile River."},
]

response = client.chat.completions.create(
    model="deepseek-v4-pro",
    messages=messages,
    response_format={"type": "json_object"},
)

result = json.loads(response.choices[0].message.content)
print(result["question"], result["answer"])
```


# 工具调用 Function Calling

### 原理
工具调用让模型能"请求调用外部函数"来增强能力。**模型本身不执行任何函数**——它只输出一个结构化的调用意图（函数名 + JSON 参数），真正的执行由你的代码完成，执行结果以 `tool` 消息回传，模型再基于结果继续回答。这个"模型思考 → 调用工具 → 回传结果 → 再思考"的循环，就是 Agent 的基本工作方式。

### 调用流程
1. 定义 `tools`（函数名 + 描述 + JSON Schema 参数）
2. 请求时传入 `tools`，模型可能返回 `tool_calls`
3. 代码执行对应函数，把结果作为 `role="tool"` 消息（带 `tool_call_id`）追加进历史
4. 再次调用 API，循环直到模型不再请求工具（`tool_calls` 为空）为止

### 完整示例
```python
import json
from openai import OpenAI

client = OpenAI(api_key="<your api key>", base_url="https://api.deepseek.com")

tools = [
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get weather of a location",
            "parameters": {
                "type": "object",
                "properties": {
                    "location": {"type": "string", "description": "The city name"}
                },
                "required": ["location"],
            },
        },
    }
]

def get_weather(location):
    return "24℃"   # 实际场景应调用真实天气 API

messages = [{"role": "user", "content": "杭州天气怎么样？"}]

# 第一轮：模型返回调用意图，而不是直接回答
response = client.chat.completions.create(
    model="deepseek-v4-flash",
    messages=messages,
    tools=tools,
    extra_body={"thinking": {"type": "disabled"}},
)
message = response.choices[0].message
messages.append(message)                       # assistant 消息（含 tool_calls）拼回历史

tool = message.tool_calls[0]                   # 取出第一个工具调用
result = get_weather(**json.loads(tool.function.arguments))   # 执行函数，注意先解析参数

messages.append({
    "role": "tool",
    "tool_call_id": tool.id,                   # 必须回传工具调用 ID，用于关联
    "content": result,
})

# 第二轮：模型基于工具结果给出最终回答
response = client.chat.completions.create(
    model="deepseek-v4-flash",
    messages=messages,
    tools=tools,
    extra_body={"thinking": {"type": "disabled"}},
)
print(response.choices[0].message.content)
```
**注意**：模型生成的 `arguments` 不保证是合法 JSON，也可能臆造出未定义的参数，调用函数前必须 `json.loads` 并做校验

### tool_choice
控制模型调用工具的行为：

| 取值 | 行为 |
| :--: | :--: |
| `auto`（默认） | 模型自行决定是否调用工具 |
| `none` | 禁止调用工具，只生成文本 |
| `required` | 必须调用至少一个工具 |
| `{"type": "function", "function": {"name": "xxx"}}` | 强制调用指定工具 |

### strict 模式
开启后模型输出的参数**严格符合**你定义的 JSON Schema（否则可能多出未定义字段、格式不合法）。使用条件：
1. `base_url` 改为 `https://api.deepseek.com/beta`
2. 所有 function 设置 `"strict": true`
3. 遵循 Schema 约束：所有属性必须 `required`，`additionalProperties` 必须为 `false`
4. 支持类型：`object`、`string`、`number`、`integer`、`boolean`、`array`、`enum`、`anyOf`、`$ref`/`$def`

### 思考模式 + 工具调用
模型可以先思考、再调用工具、再思考，循环多轮直到给出最终答案。此时每一轮 assistant 消息的 `reasoning_content` 都必须回传，否则返回 400。可直接用 `messages.append(response.choices[0].message)` 一行完成回传（该对象已包含 content、reasoning_content、tool_calls 全部字段）


# 错误处理

### 错误码
| 状态码 | 含义 | 处理方法 |
| :--: | :--: | :--: |
| 400 | 请求体格式错误 | 按错误信息修改请求（常见于工具调用时漏回传 reasoning_content） |
| 401 | 认证失败，API Key 错误 | 检查 API Key 是否正确 |
| 402 | 余额不足 | 前往平台充值 |
| 422 | 请求体参数错误 | 按错误信息修改参数 |
| 429 | 请求速率/并发达到上限 | 降低并发，稍后重试 |
| 500 | 服务器内部故障 | 等待后重试 |
| 503 | 服务器负载过高 | 稍后重试 |

### SDK 异常捕获
openai SDK 把 HTTP 状态码映射成了 Python 异常，可以分类捕获：
```python
from openai import OpenAI, APIError, AuthenticationError, RateLimitError, APITimeoutError

try:
    response = client.chat.completions.create(model="deepseek-v4-flash", messages=messages)
except AuthenticationError:
    print("API Key 无效，请检查 DEEPSEEK_API_KEY")
except RateLimitError:
    print("触发限速，建议退避重试")
except APITimeoutError:
    print("请求超时")
except APIError as e:
    print(f"其他 API 错误: {e}")
```

### 重试与超时
初始化客户端时可配置 `timeout`（单次请求超时秒数）与 `max_retries`（自动重试次数）：
```python
client = OpenAI(
    api_key=os.environ.get("DEEPSEEK_API_KEY"),
    base_url="https://api.deepseek.com",
    timeout=60.0,
    max_retries=2,
)
```


# 限速与计费

### 并发限制
| 模型 | 并发上限 |
| :--: | :--: |
| `deepseek-v4-pro` | 500 |
| `deepseek-v4-flash` | 2500 |

- 限制以**账号**为单位（同一账号下所有 API Key 合并计算），超过即返回 429
- 一个"并发"指从请求发出到响应完成的整个过程
- 有更高并发需求可提交扩容工单，不额外收费

### user_id 隔离
给每个业务用户传一个 `user_id`，便于平台做内容安全隔离、KVCache 隔离和调度隔离。`user_id` 需匹配 `[a-zA-Z0-9\-_]+`，最长 512 字符，不要包含用户隐私信息。SDK 中同样放在 `extra_body`：
```python
response = client.chat.completions.create(
    model="deepseek-v4-flash",
    messages=messages,
    extra_body={"user_id": "user_10001"},
)
```

### Token 用量统计

每次响应都带 `usage` 字段，是计费与对账的依据：
```python
usage = response.usage
print(usage.prompt_tokens)                    # 输入 token 数 = 命中缓存 + 未命中缓存
print(usage.prompt_cache_hit_tokens)          # 命中上下文缓存的输入 token
print(usage.prompt_cache_miss_tokens)         # 未命中缓存的输入 token
print(usage.completion_tokens)                # 输出 token 数
print(usage.total_tokens)                     # 总 token 数
print(usage.completion_tokens_details.reasoning_tokens)   # 其中思维链消耗的 token 数
```

### 上下文缓存（硬盘缓存）
DeepSeek 自动为**重复的 prompt 前缀**做缓存：同一账号对相同前缀的请求，命中部分按超低价格计费（约为未命中价格的 1/50）。缓存对用户透明、无需配置，是否命中可通过 `usage.prompt_cache_hit_tokens` 观察

**优化思路**：把系统提示词、长文档等不变内容放在 `messages` 最前面，并保持多次请求的前缀一致，命中率越高越省钱

### 价格
单位：元 / 百万 tokens：

| 模型 | 输入（缓存命中） | 输入（缓存未命中） | 输出 |
| :--: | :--: | :--: | :--: |
| `deepseek-v4-flash` | 0.02 | 1 | 2 |
| `deepseek-v4-pro` | 0.025 | 3 | 6 |

2026-08-17 起改为峰谷定价：高峰时段（北京时间 9:00-12:00、14:00-18:00）之外的空闲时段价格为高峰的一半。

### 查询余额
```python
import os
import requests

resp = requests.get(
    "https://api.deepseek.com/user/balance",
    headers={"Authorization": f"Bearer {os.environ['DEEPSEEK_API_KEY']}"},
)
print(resp.json())
```


# 实战：封装一个多轮聊天助手
综合以上知识，写一个带历史记忆、流式输出、错误处理的最小聊天助手：
```python
import os
from openai import OpenAI, RateLimitError, AuthenticationError

class ChatSession:
    """基于 DeepSeek 的多轮对话封装：维护历史 + 流式输出 + 异常处理"""

    def __init__(self, model="deepseek-v4-flash", system="你是一个乐于助人的助手"):
        self.client = OpenAI(
            api_key=os.environ.get("DEEPSEEK_API_KEY"),
            base_url="https://api.deepseek.com",
            timeout=60.0,
            max_retries=2,
        )
        self.model = model
        self.messages = [{"role": "system", "content": system}]

    def chat(self, text):
        """发送消息并流式打印回复，返回完整回答"""
        self.messages.append({"role": "user", "content": text})
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=self.messages,
                stream=True,
                extra_body={"thinking": {"type": "disabled"}},
            )
            answer = ""
            for chunk in response:
                delta = chunk.choices[0].delta
                if delta.content:
                    print(delta.content, end="", flush=True)
                    answer += delta.content
            print()
            self.messages.append({"role": "assistant", "content": answer})
            return answer
        except RateLimitError:
            print("触发限速，请稍后再试")
        except AuthenticationError:
            print("API Key 无效")
        except Exception as e:
            print(f"调用失败: {e}")

if __name__ == "__main__":
    bot = ChatSession()
    while True:
        text = input("你> ")
        if text in ("exit", "quit"):
            break
        bot.chat(text)
```
**注意**：`messages` 会不断增长，长对话将占用大量 token，甚至超出 1M 上下文。生产环境通常需要**上下文裁剪**：只保留最近 N 轮、对历史做摘要压缩、或拆分长文档单独处理


# 安全与最佳实践
1. **API Key 保密**：只存环境变量或密钥管理服务，绝不硬编码、绝不提交进 Git；怀疑泄露可随时在平台吊销重建
2. **`user_id` 不含隐私信息**：它会被用于内容安全审核与缓存隔离，避免传手机号、身份证号等
3. **校验工具调用参数**：模型生成的 `arguments` 不保证是合法 JSON，调用前必须解析并校验
4. **对模型输出保持警惕**：JSON 模式有概率返回空内容，思维链可能被截断，代码要有容错
5. **按场景调参**：`temperature`、`max_tokens`、`reasoning_effort` 按场景设置，既保证质量又控制成本
6. **排查先看 `finish_reason`**：`length` 表示截断，`content_filter` 表示内容被过滤，先看它再改代码
