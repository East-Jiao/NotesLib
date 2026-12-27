# NotesLib

[离线技能树](SkillTree.html) · [首页](HydraLib/首页.md) · [Structured Notes](HydraLib/Documents/Structured%20Notes) · [Incremental Notes](HydraLib/Documents/Incremental%20Notes) · [Project Notes](HydraLib/Documents/Project%20Notes)

## 学习入口

| 方向 | 课程 |
| --- | --- |
| 数学 | [格论](HydraLib/Documents/Structured%20Notes/01.数学/离散数学/05.格论.md) · [概率论与数理统计](HydraLib/Documents/Structured%20Notes/01.数学/概率论与数理统计) |
| 计算机基础 | [系统课程](HydraLib/Documents/Structured%20Notes/02.计算机基础) · [动态规划](HydraLib/Documents/Structured%20Notes/02.计算机基础/数据结构与算法/17.动态规划) |
| 语言与工具 | [C++](HydraLib/Documents/Structured%20Notes/03.编程语言/C%2B%2B) · [C#](HydraLib/Documents/Structured%20Notes/03.编程语言/CSharp) · [软件开发](HydraLib/Documents/Structured%20Notes/04.软件开发) |
| 计算机图形学 | [3D 数学](HydraLib/Documents/Structured%20Notes/05.计算机图形学/3D%20数学) · [图形学原理](HydraLib/Documents/Structured%20Notes/05.计算机图形学/图形学原理) · [高等计算机图形学](HydraLib/Documents/Structured%20Notes/05.计算机图形学/高等计算机图形学) · [图形 API](HydraLib/Documents/Structured%20Notes/05.计算机图形学/图形%20API) |
| 游戏开发 | [Unity](HydraLib/Documents/Structured%20Notes/06.游戏开发/Unity) · [引擎架构](HydraLib/Documents/Structured%20Notes/06.游戏开发/游戏引擎架构) · [游戏概率](HydraLib/Documents/Structured%20Notes/06.游戏开发/游戏设计与策划/游戏概率) · [技术美术](HydraLib/Documents/Structured%20Notes/06.游戏开发/技术美术) |
| 人工智能 | [计算机视觉](HydraLib/Documents/Structured%20Notes/07.人工智能/计算机视觉) · [OpenCV 与 C++](HydraLib/Documents/Structured%20Notes/07.人工智能/计算机视觉/OpenCV) |

## 参考书

| 学科 | 组织知识点时采用的读书线索 |
| --- | --- |
| 计算机系统与组成 | 《深入理解计算机系统》、唐朔飞《计算机组成原理》 |
| 操作系统与网络 | 汤小丹等《计算机操作系统》、谢希仁《计算机网络》、[OSTEP](https://pages.cs.wisc.edu/~remzi/OSTEP/)、[RFC 9293](https://www.rfc-editor.org/rfc/rfc9293.html) |
| 数据库系统 | 王珊、萨师煊《数据库系统概论》、[PostgreSQL](https://www.postgresql.org/docs/current/) |
| 编译原理与计算理论 | 陈火旺等《程序设计语言编译原理》、Sipser《计算理论导引》、[MIT 18.404J](https://ocw.mit.edu/courses/18-404j-theory-of-computation-fall-2020/) |
| 图形学 | 《Fundamentals of Computer Graphics》、[PBRT](https://www.pbr-book.org/4ed/contents)、[Vulkan Guide](https://docs.vulkan.org/guide/latest/) |

## 阅读与维护

完整下载后双击 SkillTree.html 可离线搜索、阅读和记录进度。也可用 Obsidian 打开 NotesLib，进入 HydraLib/首页.md。各级 `_目录.md` 只收录标题链接。GitHub 网页浏览可直接使用文件夹。

课程正文在 HydraLib/Documents 下。按所在课目使用两位章节号，已有的导论可从 00 开始。图片统一放在 [Archive Resource](HydraLib/Archive%20Resource)。移动图片和笔记时同步修改双链及技能树路径。

编辑现有正文后，在根目录运行 `python SkillTree/refresh.py --write` 重建离线原文并按上一次快照调整定位行号。大段重写后请复查定位。用 `python SkillTree/refresh.py` 单独检查。需要 Python 3.10 或以上版本，阅读无需 Python。新增章节还需更新所在目录和 SkillTree/catalog.js，保留已有章节及知识点的 id。脚本会把 HydraLib 下非隐藏的 Markdown 和 C++ 头文件收进离线缓存，公开发布前请检查收录范围。

技能树进度存储在浏览器中。换设备、浏览器或路径前先导出进度 JSON。
