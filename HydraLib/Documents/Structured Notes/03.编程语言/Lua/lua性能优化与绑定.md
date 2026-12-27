# Lua 性能优化与绑定

> 难度：★3 · 前置：[[HydraLib/Documents/Structured Notes/03.编程语言/Lua/lua核心与c api|Lua核心与C API]]

## 常见性能陷阱（面试可考）

1. **`#` 运算符与 table.remove**：`#t` 对中间有 nil 的数组是 O(n) 未定义边界；循环删除应倒序遍历
2. **字符串拼接**：`s = s .. x` 每次生成新串 O(n²)；用 `table.concat` 攒批
3. **全局变量慢**：`_G` 哈希查找，热点逻辑 local 化（`local floor = math.floor`）
4. **跨 C 边界高频调用**：每帧 1000 次 `GetTransform` 比一次批量快照慢一个量级

## 测量先行

`luatrace`/自研 hook（debug.sethook）统计函数耗时；Unity 下 xLua 自带 profiler 可按 Lua 函数聚合。先测再改——脚本优化经常「感觉」错方向。

## 绑定层设计（xLua/slua/tolua 对比要点）

| 方案 | 机制 | 权衡 |
|---|---|---|
| tolua# | 静态包装代码生成 | 启动快，类型安全，扩展要重新生成 |
| sLua | 反射+wrap | 简单但慢 |
| xLua | 生成+反射混合，热补丁 | 功能全，Unity 热更主流 |

通用优化：**接口面收敛**——暴露给脚本的 API 越少越好；把「属性 get/set」改成「脏标记批量同步」；值类型（Vector3）在绑定层走轻量 struct 复制，避免 GC。

## 帧同步脚本化的注意点

Lua 的浮点与 table 遍历顺序（pairs 无序！）会破坏确定性——帧同步项目要么用 ipairs+固定排序，要么逻辑层禁用浮点（定点数库），见[[HydraLib/Documents/Structured Notes/06.游戏开发/联网与同步/帧同步实现要点|帧同步实现要点]]。

## 相关

[[HydraLib/Documents/Structured Notes/03.编程语言/Lua/lua核心与c api|Lua核心与C API]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/脚本系统与热更新|脚本系统与热更新]] [[HydraLib/Documents/Structured Notes/03.编程语言/Lua/学习导航|Lua目录]]
