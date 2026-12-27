# 组件模式与 ECS 演进

> 难度：★2 · 前置：无 · 关联：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/ECS与组件模式|ECS与组件模式]]

## 继承的困境

OOP 教科书让你写 `FlyingMonster extends Monster extends GameObject`——当需求变成「会飞的 Boss 能被冰冻又能发光」，继承树爆炸（钻石问题）。**组件模式**答案：对象不再是继承链节点，而是**行为容器**：

```text
GameObject = { Transform, Renderer, RigidBody, Health, AIController }
```

组合优于继承（GoF 原则）：行为可自由拼装、可运行时增删（捡盾牌=加 Shield 组件）、渲染器只遍历有 Renderer 的对象。

## Unity/Godot 的组件模型

- GameObject + Component（MonoBehaviour）：生命周期回调 Update/Awake/OnDestroy 就是组件接口
- 通信方式：同对象 GetComponent 直接调；跨对象用事件/消息（观察者，见[[HydraLib/Documents/Structured Notes/04.软件开发/软件工程/设计模式/观察者与事件驱动|观察者与事件驱动]]）——直接跨组件引用是耦合开始

## 数据导向的下一步：ECS

组件模式仍「以对象为中心」（对象拥有数据），ECS 反转成「以数据为中心」：

| 对比 | 组件模式 | ECS |
|---|---|---|
| 内存布局 | 对象散落堆上 | 同类组件连续（SoA） |
| 遍历 | 每对象虚调用 | 系统×组件数组线性扫（cache 友好） |
| 逻辑归属 | 组件自己 Update | 纯 System 函数批量处理 |
| 典型 | Unity GameObject | Unity DOTS / Bevy / EnTT |

百万粒子的性能差距可达 10-50 倍（缓存命中率主导）。什么时候不用 ECS：实体少（<1000）、强耦合状态机逻辑——组件模式更直观。UE 的 Actor-Component 是中间态：组件模式为主、Mass/Chaos 局部数据导向。

## 面试答法

「组件模式解决『复用行为』，ECS 解决『复用数据布局』；从前者到后者的迁移点在性能可测量性——当 profiler 显示 Update 遍历成为 cache miss 大头时，就该把热点系统数据导向化。」

## 相关

[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/ECS与组件模式|ECS与组件模式]] [[HydraLib/Documents/Structured Notes/04.软件开发/软件工程/设计模式/观察者与事件驱动|观察者与事件驱动]] [[HydraLib/Documents/Structured Notes/04.软件开发/软件工程/设计模式/学习导航|设计模式目录]]
