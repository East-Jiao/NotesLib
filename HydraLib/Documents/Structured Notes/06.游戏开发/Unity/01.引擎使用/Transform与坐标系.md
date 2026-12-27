# Transform与坐标系
Transform 是每个 GameObject 必有的组件，保存对象的位置（Position）、旋转（Rotation）、缩放（Scale），并负责父子层级关系。没有 Transform 就没有位置概念

## Unity 坐标系
- **左手坐标系**：X 向右，Y 向上，Z 指向屏幕内（垂直于 2D 平面）
- 2D 游戏中，XY 平面就是游戏世界平面，Z 轴用于前后分层（越小越靠后）
- 角度单位：**度（degree）**；旋转正方向为逆时针（Z 轴正方向看）
- 与数学课常用的右手坐标系不同（数学中 Y 向上、Z 向外），注意区分

### 世界坐标 vs 本地坐标
| 概念 | 说明 |
| :--: | :--: |
| 世界坐标（World） | 相对场景原点 (0,0,0) 的位置，全局唯一 |
| 本地坐标（Local） | 相对**父对象**的位置/旋转/缩放 |

- 没有父对象的对象，两者完全相同
- 有父对象时：`position` 是世界坐标，`localPosition` 是本地坐标
- 2D 分层：子对象的 `localScale` 会叠加父对象的缩放，缩放父对象会导致子对象变形，注意区分

## Transform 常用属性
```csharp
public class TransformDemo : MonoBehaviour
{
    void Demo()
    {
        // 位置
        Vector3 p = transform.position;            // 世界坐标
        transform.position = new Vector3(1, 2, 0);
        transform.localPosition = Vector3.zero;    // 本地坐标
        transform.position += Vector3.right * 2f;  // 沿 X 轴移动 2 个单位

        // 旋转
        transform.rotation = Quaternion.Euler(0, 0, 45);  // 绕 Z 轴转 45°
        transform.eulerAngles = new Vector3(0, 0, 90);

        // 缩放
        transform.localScale = new Vector3(2, 2, 1);      // 放大 2 倍

        // 方向（2D 常用）
        transform.up;      // 本地上方向，2D 中角色"面朝上"
        transform.right;   // 本地方向右

        // 父子关系
        transform.parent;               // 父对象
        transform.SetParent(null);      // 脱离父对象
        int childCount = transform.childCount;
    }
}
```

## 常用方法
```csharp
void Demo2()
{
    // 移动：默认每帧调用，需要乘 deltaTime 保证速度不随帧率变化
    transform.Translate(Vector2.right * 5f * Time.deltaTime);

    // 旋转
    transform.Rotate(0, 0, 90 * Time.deltaTime);

    // 2D 常用：让物体转向目标（如炮口对准敌人）
    Vector2 dir = target.position - transform.position;
    float angle = Mathf.Atan2(dir.y, dir.x) * Mathf.Rad2Deg;
    transform.rotation = Quaternion.Euler(0, 0, angle);

    // 朝向某点（3D 用，2D 一般用上面的公式）
    transform.LookAt(target);

    // 坐标系转换
    Vector3 worldPos = transform.TransformPoint(localOffset);  // 本地->世界
    Vector3 localPos = transform.InverseTransformPoint(worldPoint); // 世界->本地
    Vector2 localDir = transform.InverseTransformDirection(Vector2.up);
}
```

## Quaternion（四元数）
- Unity 内部用四元数表示旋转，不要直接修改 x/y/z/w
- 用 `Quaternion.Euler()` 创建角度旋转，用 `Quaternion.LookRotation()` 计算朝向
- 旋转叠加用乘法：`transform.rotation = rotA * rotB;`
- 插值：`Quaternion.Lerp(a, b, t)` 或 `Quaternion.Slerp`（球面插值，旋转更自然）

## 注意点总结
- 运动代码不要直接改 `transform.position` 配合刚体：有 Rigidbody2D 的对象要用物理 API（`MovePosition`、`AddForce`），否则会与物理引擎冲突（穿透、抖动）
- 每帧移动必须乘 `Time.deltaTime`，否则帧率高的电脑上角色飞得特别快
- 2D 分层：`position.z` 越小越靠前/靠后，统一约定（如背景 z=10，角色 z=0，UI 单独 Canvas）
- 缩放父对象会连带影响子对象大小，需要独立大小的子对象不要挂在这种父对象下
- `transform.position` 与 `localPosition` 混用是新手常见 bug 来源，先想清楚参考系
- 每帧在 Update 里 `Find` + 改位置是最常见的性能杀手，缓存引用（`private Transform target;` 在 Awake 赋值）
