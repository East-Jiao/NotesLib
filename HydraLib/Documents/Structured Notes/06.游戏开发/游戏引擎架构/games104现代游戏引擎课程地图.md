# GAMES104 现代游戏引擎：课程地图与架构总纲

> 课程：GAMES104-现代游戏引擎：从入门到实践，主讲王希（Booming Tech 创始人，前育碧）。B站与 games-cn.org 全程免费。本篇把二十讲主题映射到本库引擎板块，并补一张「现代引擎全景分层图」式的架构总纲。
> 难度：★3 · 前置：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/引擎架构总览|引擎架构总览]] · 关联：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/学习导航|游戏引擎开发]] 板块全部

## 二十讲主题映射

| 讲次 | 主题 | 本库笔记 |
|---|---|---|
| L1-2 | 引擎导论与分层架构 | [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/引擎架构总览\|引擎架构总览]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/平台抽象层\|平台抽象层]] |
| L3 | 引擎工程管理（构建/版本/多分支） | [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/资源管线/打包与构建系统\|打包与构建系统]] |
| L4 | 资源管理（GUID/引用/资产管线） | [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/资源管线/资源引用与依赖\|资源引用与依赖]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/资源管线/资源加载与异步IO\|资源加载与异步IO]] |
| L5-6 | 渲染系统与实践 | [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/渲染架构与帧流程\|渲染架构与帧流程]] [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/多光源渲染\|多光源渲染]] |
| L7-8 | 动画系统（状态机/IK/物理动画） | [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/资源管线/动画资产管线\|动画资产管线]] [[HydraLib/Documents/Structured Notes/02.计算机基础/数据结构与算法/21.Engine/2.物理与动画\|动画与模拟]] |
| L9-10 | 物理系统（碰撞/求解器/布料） | [[HydraLib/Documents/Structured Notes/06.游戏开发/物理引擎/学习导航\|物理引擎]] 板块全套 |
| L11 | 游戏玩法系统（事件/组件/Script） | [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/事件系统与消息机制\|事件系统与消息机制]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/脚本系统与热更新\|脚本系统与热更新]] |
| L12-13 | 工具链与编辑器（反射/UI/预览） | [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/反射与序列化系统\|反射与序列化系统]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/资源管线/资源热重载与编辑器\|资源热重载与编辑器]] |
| L14 | 光照与渲染管线（前向/延迟/可见性） | [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/多光源渲染\|多光源渲染]] [[HydraLib/Documents/Structured Notes/05.计算机图形学/渲染管线/剔除与排序\|剔除与排序]] |
| L15 | GPU 高级特性（Compute/Bindless/Nanite 思想） | [[HydraLib/Documents/Structured Notes/05.计算机图形学/图形 API/现代 API 对照/学习导航\|图形API进阶]] 板块 |
| L16 | 网络（帧同步/状态同步） | [[HydraLib/Documents/Structured Notes/06.游戏开发/联网与同步/网络同步基础\|网络同步基础]] [[HydraLib/Documents/Structured Notes/06.游戏开发/联网与同步/帧同步实现要点\|帧同步实现要点]] |
| L17 | 高并发与 MMO 服务端 | [[HydraLib/Documents/Structured Notes/06.游戏开发/客户端工程/客户端网络与同步落地\|客户端网络与同步落地]] |
| L18 | 影子渲染（GI/软阴影方向） | [[HydraLib/Documents/Structured Notes/05.计算机图形学/图形 API/OpenGL/阴影映射\|阴影技术]] |
| L19-20 | Motion Matching / 面向数据的动画与 VectorVM | [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/多线程与Job系统\|多线程与Job系统]] |

## 现代引擎分层总纲（GAMES104 视角浓缩）

```text
┌─────────────── 工具层（编辑器/Profiler/Pipeline）───────────────┐
├─────────────── 功能层：渲染│动画│物理│玩法│网络│音频│AI ─────────┤
├─────────────── 资源层（资产管线：导入→加工→引用→加载→热重载）──┤
├─────────────── 核心层（容器/内存/数学/并发 Job）─────────────────┤
├─────────────── 平台层（图形API/文件系统/输入/平台SDK）──────────┤
└─────────────── 第三方库（物理引擎/音频中间件/脚本VM）───────────┘
```

GAMES104 反复强调的三条架构公理：
1. **引擎是分层解耦的**：上层只依赖下层接口，渲染换 API 不动玩法层
2. **资源是一切的核心**：现代引擎复杂度集中在资产管线（GUID、依赖闭包、异步流送）
3. **所有系统都要考虑多核与流送**：Job 化不是优化而是前提

## 学习路线建议

1. 配合本库「游戏引擎开发」15 篇逐讲消化（每讲后刷对应分类题）
2. 作业（PilotX 引擎框架）重点跑 L4 资源管理与 L6 渲染实践两个
3. L16-17 网络两讲配合 [[HydraLib/Documents/Structured Notes/06.游戏开发/联网与同步/帧同步实现要点|帧同步实现要点]] 与题库「计算机网络」分类
4. 全程同步刷「引擎进阶 / Unity与UE5」分类的 38 题

## 相关

[[HydraLib/Documents/Structured Notes/05.计算机图形学/图形学原理/10.GAMES101 与虎书的实验路线|GAMES101课程地图与学习路线]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/引擎架构总览|引擎架构总览]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/学习导航|游戏引擎开发]]
