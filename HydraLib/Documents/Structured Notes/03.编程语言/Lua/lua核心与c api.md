# Lua 核心与 C API

> 难度：★2 · 前置：无 · 参考：Lua 5.4 官方手册（lua.org/manual）、Programming in Lua（PiL）

## 语言核心速览

Lua 是轻量脚本语言（整库 ~300KB），游戏脚本层事实标准。核心特征：

| 特性 | 说明 | 引擎意义 |
|---|---|---|
| 动态类型 | 8 种基本类型，nil/boolean/number/string/table/function | 策划配置零编译 |
| Table 即一切 | 数组+字典+对象全靠一张 hash 表 | 配置表、组件数据、事件路由 |
| 协程 coroutine | 语言级协作式多任务 | 技能时序、剧情脚本 |
| GC 分代回收 | 增量标记清除 | 卡顿来源之一，见下 |

```lua
-- 典型的技能配置表
local skill = {
    id = 1001, name = "烈焰斩",
    cd = 8.0, cost = 30,
    hit = { {t=0.2, dmg=1.0}, {t=0.5, dmg=1.5} },  -- 多段伤害时间轴
    can_cast = function(self, unit) return unit.mp >= self.cost end,
}
```

## C API 双栈模型

Lua 与 C 交互通过**虚拟栈**：`lua_pushnumber` 压栈 → `lua_setglobal` 弹给全局；C 函数注册用 `lua_pushcfunction`。要点：

- **栈索引约定**：正数从栈底数、负数从栈顶数，`lua_upvalueindex(1)` 取闭包捕获
- ** userdata**：C 对象（如 Transform 指针）包成 userdata 给脚本持有，metatable 挂方法
- **性能铁律**：跨边界调用有开销，批量数据用「一次性压数组」而不是逐字段 get/set；热路径逻辑（每帧每单位）留在 C++，脚本只做编排

## 嵌入模式

1. **配置驱动**：策划表 Lua 文件热加载（dofile/require 覆盖）
2. **行为编排**：C++ 注册 API（SpawnEffect/PlayAnim/Wait），脚本组合时序——coroutine.yield 让 `Wait(0.5)` 写起来像同步代码
3. **热更方案**：xLua/slua（Unity）把整个玩法层搬进 Lua，配合 ab 包实现真正的脚本热更

## GC 卡顿治理

Lua 增量 GC 步进不可控时会抖动。常用手段：战斗关键期 `collectgarbage("stop")` 并预分配、table 池化复用、字符串 interning 减少临时串。

## 相关

[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/脚本系统与热更新|脚本系统与热更新]] [[HydraLib/Documents/Structured Notes/03.编程语言/Lua/lua性能优化与绑定|Lua性能优化与绑定]] [[HydraLib/Documents/Structured Notes/03.编程语言/Lua/学习导航|Lua目录]]
