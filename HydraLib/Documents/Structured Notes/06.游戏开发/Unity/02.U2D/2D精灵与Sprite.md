精灵（Sprite）是 2D 游戏的基础图形单位，本质是一张纹理（Texture）加上导入设置。2D 对象通过 SpriteRenderer 组件渲染精灵。

## 导入设置（Import Settings）
选中图片资源后，Inspector 中最重要的设置：

| 设置 | 说明 |
| :--: | :--: |
| **Texture Type** | 必须设为 **Sprite (2D and UI)**，否则无法直接用作 2D 精灵 |
| **Sprite Mode** | Single（整图一个精灵）/ Multiple（一张图多个精灵，如精灵表） |
| **Pixels Per Unit (PPU)** | 多少像素 = 1 个 Unity 单位，默认 **100**，直接影响精灵在场景中的大小 |
| **Pivot** | 精灵的中心点（Center / Bottom / 自定义），影响位置和旋转的基准 |
| **Filter Mode** | Point（像素风，保持锐利）/ Bilinear（默认平滑） |
| **Compression** | 压缩格式，影响内存和画质 |

### PPU 的理解
- PPU = 100 时，256×256 像素的图在场景中占 2.56×2.56 个单位
- **像素风游戏**常用 16/32 PPU；高清资源用 100 即可
- 物理引擎中 1 单位 ≈ 1 米，PPU 过小会导致刚体尺寸异常（如 32 像素角色变 32 米高）
- 一个项目应统一 PPU，否则不同精灵大小比例混乱

## SpriteRenderer 组件
| 属性 | 作用 |
| :--: | :--: |
| **Sprite** | 当前显示的精灵（可代码更换） |
| **Color** | 整体染色/透明度（如受伤闪红、渐隐） |
| **Sorting Layer** | 分层，同层内用 Order 排序，越大越靠前渲染 |
| **Order in Layer** | 同层内的渲染顺序，越大越靠前 |
| **Flip X / Flip Y** | 左右/上下翻转（角色转向常用） |

```csharp
public class SpriteDemo : MonoBehaviour
{
    public Sprite newSprite;              // Inspector 中拖入

    void Demo()
    {
        SpriteRenderer sr = GetComponent<SpriteRenderer>();
        sr.sprite = newSprite;            // 换图（如状态切换）
        sr.flipX = true;                  // 水平翻转（向左走）
        sr.color = new Color(1, 1, 1, 0.5f); // 半透明
        sr.sortingOrder = 10;             // 覆盖到其他精灵上面
    }
}
```

### 渲染顺序（2D 分层三要素）
1. **Sorting Layer**：全局分层，从上到下渲染（默认 Default 层）
2. **Order in Layer**：同层内数值越大越靠前
3. **Z 坐标**：同层同 Order 时，Z 越小越靠前
规则：UI 永远最高层；玩家角色层 > 地面层；特效层 > 角色层。

## Sprite Mode
一张图包含多帧（精灵表 Sprite Sheet）时：
1. Texture Type 设为 Sprite，Sprite Mode 选 **Multiple**
2. 点击 **Sprite Editor**，用 Slice 工具按格子切分（Grid by Cell Size）
3. 每个切出的部分命名后成为独立 Sprite 资源
切分后即可做**帧动画**或代码切换：
```csharp
Sprite[] frames;   // 在 Inspector 拖入多个切好的精灵
sr.sprite = frames[frameIndex];  // 手动切帧
```

## 9-Slice（九宫格）
用于 UI 边框/对话框等需要拉伸不变形的图片：图片被切分为 9 块，四角不变形，四边拉伸，中心平铺。设置方式：Sprite Editor 中调整 **Border**（L/R/T/B）。

## Sprite Atlas（图集）
- 把多张小图**打包成一张大图**，减少 Draw Call（渲染批次），大幅提升性能
- 创建：`Assets > Create > 2D > Sprite Atlas`，把精灵拖入 Objects for Packing
- 图集内的精灵在运行时已合批，UI 图集尤其重要
- 注意：图集内精灵不能跨图集换 Sprite，动态换图要保证来源同图集

## 注意点总结
- 图片导入后是"灰色方框"，先检查 Texture Type 是否 Sprite、PPU 是否合理
- **运行时换图要引用 Sprite 资源本身**，不是贴图；public 字段拖入的是 Sprite
- 像素风画面发虚：Filter Mode 改 **Point**，且 PPU 与美术像素对齐
- 角色转向用 `flipX` 而不是负缩放（负缩放会引发碰撞体、光线异常）
- 大量相同小图运行时生成（如掉落物），先考虑图集 + 对象池
- Sorting Layer 名称可在 `Project Settings > Tags and Layers` 中自定义，从上到下 = 从后到前
