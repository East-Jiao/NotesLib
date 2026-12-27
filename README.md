# NotesLib

这里仅收录课程、题解、项目实验与学习资料。完整下载仓库后，双击 [SkillTree.html](SkillTree.html) 可离线阅读、搜索和记录进度。也可以用 Obsidian 将整个 **NotesLib** 文件夹打开为仓库，进入 [首页](HydraLib/首页.md)。请保留 HydraLib 和 SkillTree 的相对位置。

## 三种入口

| 入口 | 用法 |
| --- | --- |
| [Structured Notes](HydraLib/Documents/Structured%20Notes) | 课程、推导、案例和习题。每层的 `学习导航.md` 给出顺序和关联主题 |
| [Incremental Notes](HydraLib/Documents/Incremental%20Notes) | 查题解、短版复习、技术文档、工程摘记、论文和科普 |
| [Project Notes](HydraLib/Documents/Project%20Notes) | TinyRenderer 的验证场景、NEMU 实验、小型标准库实现 |

## 从问题进入

- **画出稳定的三角形**　[线性代数](HydraLib/Documents/Structured%20Notes/01.数学/线性代数) → [图形学原理](HydraLib/Documents/Structured%20Notes/05.计算机图形学/图形学原理) → [软件光栅器](HydraLib/Documents/Project%20Notes/TinyRenderer) → [OpenGL 与 Vulkan](HydraLib/Documents/Structured%20Notes/05.计算机图形学/图形%20API)。
- **在多线程下加载资源**　[C++](HydraLib/Documents/Structured%20Notes/03.编程语言/C%2B%2B) → [计算机基础](HydraLib/Documents/Structured%20Notes/02.计算机基础) → [引擎架构](HydraLib/Documents/Structured%20Notes/06.游戏开发/游戏引擎架构)。记录句柄最后一次使用、任务依赖与释放时间。
- **把动作做成可玩的原型**　[C#](HydraLib/Documents/Structured%20Notes/03.编程语言/CSharp) → [Unity](HydraLib/Documents/Structured%20Notes/06.游戏开发/Unity) → [技术美术](HydraLib/Documents/Structured%20Notes/06.游戏开发/技术美术) → [游戏设计与策划](HydraLib/Documents/Structured%20Notes/06.游戏开发/游戏设计与策划)。
- **练习状态建模**　[动态规划](HydraLib/Documents/Structured%20Notes/02.计算机基础/数据结构与算法/17.动态规划) 从背包和序列到树、集合、轮廓线、数位、概率、博弈与优化。第 12–24 篇可单独复制完整程序，用 `g++ -std=c++17 example.cpp -o example` 编译，运行以检查断言。
- **开发工具应用**　[软件开发](HydraLib/Documents/Structured%20Notes/04.软件开发) 以资产浏览器串起前端、后端和桌面。另有[人工智能](HydraLib/Documents/Structured%20Notes/07.人工智能)、[语言与写作](HydraLib/Documents/Structured%20Notes/08.自然语言与写作)。

## 参考书与例程

| 学科 | 组织知识点时采用的读书线索 |
| --- | --- |
| 计算机系统与组成 | 《深入理解计算机系统》、唐朔飞《计算机组成原理》 |
| 操作系统与网络 | 汤小丹等《计算机操作系统》、谢希仁《计算机网络》、[OSTEP](https://pages.cs.wisc.edu/~remzi/OSTEP/)、[RFC 9293](https://www.rfc-editor.org/rfc/rfc9293.html) |
| 数据库系统 | 王珊、萨师煊《数据库系统概论》、[PostgreSQL](https://www.postgresql.org/docs/current/) |
| 编译原理与计算理论 | 陈火旺等《程序设计语言编译原理》、Sipser《计算理论导引》、[MIT 18.404J](https://ocw.mit.edu/courses/18-404j-theory-of-computation-fall-2020/) |
| 图形学 | 《Fundamentals of Computer Graphics》、[PBRT](https://www.pbr-book.org/4ed/contents)、[Vulkan Guide](https://docs.vulkan.org/guide/latest/) |

课程按主题重新组织，使用示例和复习笔记，阅读时可回到教材查阅完整证明和章末练习。算法示例用 C++。Unity、着色器、数据库和服务框架保留相应平台接口。OpenCV、LibTorch 等代码依赖外部库和输入，部分为函数片段。历史实验记录反映当时的环境和版本。

## 维护和进度

1. 以 HydraLib 中的 Markdown 为正文来源。离线网页载入的是原文快照，`Ctrl+K` 可以搜正文。浏览器进度以章节 ID 和知识点 ID 标识。换浏览器、路径或设备前导出进度 JSON，新环境再导入。进度与本地配置不提交。
2. 修改现有正文后，用 Python 3.10+ 在仓库根目录运行 `python tools/refresh.py --write`，再运行 `python tools/refresh.py` 检查导航、路径、锚点、编号和缓存。脚本会读取 HydraLib 下非隐藏的 md 和 hpp 文件，请将私人草稿留在公开资料之外。
3. 新增课程先在父级导航中添加双链，再登记 `SkillTree/catalog.js` 的路线、章节、原文和知识点。改路径时保留旧 id，line 从零计。新图片要列入 assets，使用仓库内的本地路径。检查工具不会自动为新课程选路线，也不会自动判断正文事实。
4. GitHub 网页不解析全部 Obsidian 语法。在网页上可按目录浏览，双链、公式和本地图示建议在离线阅读器或 Obsidian 中查看。

## 复测 C++ 实验

用 Python 3.10+ 和支持 C++17 的 g++，在 NotesLib 目录运行下列命令。实验直接从笔记里取代码，保留断言，单独编译和运行。运行前请先检查源码，尤其是从其他分支合并的改动。

```shell
python tools/check_cpp.py --list
python tools/check_cpp.py 动态规划
python tools/check_cpp.py 图形学原理
python tools/check_cpp.py
```

清单包含 47 个可独立运行的实验。涵盖动态规划 13 个、其他算法 5 个、数值分析 9 个、图形学原理 9 个、操作系统 3 个、计算理论 3 个、编译原理 2 个、网络 1 个和机器学习 2 个。其他函数片段、刷题平台专用接口和依赖 SDK 的示例不在自动测试范围内。

[清单](tools/cpp_examples.json)按文件路径和代码内容定位。修改示例后，检查实际代码，再按 UTF-8、LF 换行、首尾去空白后追加一个换行的规则计算 SHA-256 并更新清单。用 `--list` 可只核对内容，用 `--compiler clang++` 可换编译器。
