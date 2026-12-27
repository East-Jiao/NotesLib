# UI系统(UGUI)
UGUI（Unity UI）是 Unity 内置 UI 系统，基于 **Canvas（画布）+ RectTransform（矩形变换）** 架构。核心目标：在不同分辨率/屏幕比例下正确布局和缩放 UI

## 核心组件
### Canvas（画布）
所有 UI 元素必须是 Canvas 的**子对象**。渲染模式三种：

| 模式 | 说明 | 用途 |
| :--: | :--: | :--: |
| **Screen Space - Overlay** | UI 直接覆盖在屏幕上，永远在最上层 | 最常见，无需相机 |
| **Screen Space - Camera** | UI 由指定相机渲染，可做特效/层级 | 需要 UI 相机 |
| **World Space** | UI 作为 3D/2D 世界中的物体 | 血条跟随、VR |

> 场景中没有 Canvas 时，创建任意 UI 控件（`GameObject > UI > Button`）会自动生成 Canvas + **EventSystem**。

### Canvas Scaler（画布缩放器）——屏幕适配核心
| 模式 | 说明 |
| :--: | :--: |
| **Constant Pixel Size** | UI 恒定像素大小，不同分辨率下大小不一致（默认） |
| **Scale With Screen Size** | 按参考分辨率等比缩放，**游戏标配** |
| Constant Physical Size | 按物理尺寸（打印/大屏） |

Scale With Screen Size 关键设置：
- **Reference Resolution**：设计分辨率（如 1920×1080 或 1280×720），UI 按此尺寸摆放
- **Screen Match Mode**：
  - `Match Width or Height`：按宽/高（或中间值 0.5）匹配，最常用
  - `Expand`：取较小缩放比（保证完整显示，两边可能留黑边）
  - `Shrink`：取较大缩放比（可能裁切边缘）

```csharp
// 代码访问（需 using UnityEngine.UI）
CanvasScaler scaler = canvas.GetComponent<CanvasScaler>();
scaler.referenceResolution = new Vector2(1920, 1080);
```

### RectTransform
UI 元素特有的变换组件，在 Transform 基础上增加 **Anchor（锚点）**、**Pivot（中心点）**、**Offset（偏移）**。
- **Anchors（锚点）**：自身相对于**父对象**的位置（Min/Max 为 0~1 的归一化坐标），决定"贴住父对象的哪个位置"
  - 锚点右上角 → 无论屏幕多大都贴在右上角
  - 四角锚点分离（拉伸）→ 元素随父对象缩放（全屏背景图）
- **Pivot**：自身旋转/缩放的基准点
- 锚点 0.5,0.5 = 居中；锚点控制**位置**适配，CanvasScaler 控制**大小**适配

## 常用控件
| 控件 | 用途 |
| :--: | :--: |
| `Text / TextMeshPro` | 文字（新项目用 **TextMeshPro**，清晰且免费） |
| `Image` | 图片（可换 Sprite、调颜色透明度） |
| `Button` | 按钮（Image + Button 组件 + 文字子对象） |
| `Slider` | 滑条（音量设置） |
| `Toggle` | 开关（设置选项） |
| `InputField / TMP_InputField` | 文本输入（改名、搜索） |
| `ScrollRect` | 滚动列表（背包） |
| `Panel` | 纯色容器（半透明遮罩、弹窗底） |

## 按钮点击事件（三种绑定）
```csharp
using UnityEngine.UI;

public class ButtonDemo : MonoBehaviour
{
    public Button startBtn;      // Inspector 拖入
    public TMP_Text scoreText;   // TMP 文字

    void Start()
    {
        // 方式一：代码添加监听（最灵活，推荐）
        startBtn.onClick.AddListener(OnStartClick);
        startBtn.onClick.AddListener(() => Debug.Log("匿名函数也可以"));
    }

    void OnStartClick()
    {
        SceneManager.LoadScene("Game");
    }
}

// 方式二：Inspector 拖拽绑定
// 选中 Button，On Click 列表 + 号，拖入对象，选择方法名
// 方式三：实现接口（用于拖拽、滑动等交互）
```

## 动态创建 UI
```csharp
using UnityEngine.UI;

// 在 Canvas 下代码创建文字
GameObject go = new GameObject("ScoreText", typeof(RectTransform), typeof(Text));
go.transform.SetParent(canvas.transform, false);   // worldPositionStays = false

Text text = go.GetComponent<Text>();
text.text = "分数: 100";
text.fontSize = 36;
text.color = Color.white;
text.alignment = TextAnchor.MiddleCenter;

// 设置 RectTransform
RectTransform rt = text.rectTransform;
rt.anchorMin = new Vector2(0.5f, 1f);    // 顶部居中
rt.anchorMax = new Vector2(0.5f, 1f);
rt.pivot = new Vector2(0.5f, 1f);
rt.anchoredPosition = new Vector2(0, -50);
```

## EventSystem
- 场景中自动存在，负责把输入（鼠标/触屏）分发到 UI
- 没有 EventSystem 时**按钮点击无反应**（鼠标射线无人处理）
- 触屏设备需要 EventSystem + `Standalone Input Module`

## 图集与性能
- UI 图片尽量用 **Sprite Atlas** 打包（大量 UI 图片未打包 = 大量 Draw Call）
- 动态创建的 UI 用完要销毁，否则堆积
- 频繁变动的文字用 `TextMeshPro` 的缓存优化选项

## 注意点总结
- 新项目 UI 文字优先用 **TextMeshPro**（不模糊、支持中文字体、效果丰富），旧 Text 已过时
- 布局优先用**锚点 + 父子结构**解决，不要写死绝对坐标
- UI 元素只在 Canvas 下有效：直接把 Sprite 拖到 Canvas 外不会显示为 UI
- `Screen.width/height` 是像素值；UI 坐标是"画布空间"值（受 CanvasScaler 影响），换算用 `Canvas` 的 scaleFactor
- 按钮点击无效排查顺序：EventSystem 是否存在 → Button 组件 → 是否被其他 UI 遮挡（层级越靠后越在上层）→ Canvas 的 Raycast Target
- Image 上勾选 `Raycast Target` 会拦截点击，透明装饰图记得取消勾选
- 中文字体需导入字体文件（.ttf）并设置 `Font Asset`，否则中文显示为方块
