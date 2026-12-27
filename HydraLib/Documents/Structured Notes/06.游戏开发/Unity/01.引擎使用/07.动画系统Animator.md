# 动画系统Animator

Unity 动画系统（Mecanim）核心是 **Animator 组件 + 动画状态机（Animator Controller）**。2D 游戏常用**帧动画**（一张张精灵切换）和 **Animator 状态机**控制。

## 核心概念

| 概念 | 说明 |
| :--: | :--: |
| **Animation Clip（动画剪辑）** | 一段动画数据：精灵帧序列 / 属性变化曲线 |
| **Animator Controller（控制器）** | 状态机资产，管理多个动画状态及切换规则 |
| **Animator 组件** | 挂在对象上，引用控制器，运行时驱动播放 |
| **State（状态）** | 一个动画剪辑的播放状态（Idle、Run、Jump...） |
| **Transition（过渡）** | 状态之间的切换，由参数条件触发 |
| **Parameter（参数）** | 控制过渡的变量（Bool/Int/Float/Trigger） |

## 2D 帧动画制作流程

1. 准备精灵表（Sprite Sheet，Sprite Mode = Multiple 并切好帧）
2. 全选帧精灵，拖入场景（或直接拖到对象上）→ Unity 自动生成 Animation Clip + Animator Controller
3. 或手动创建：`Window > Animation`，Add Property > SpriteRenderer > Sprite，逐帧添加关键帧
4. 设置播放速度（`Samples`，如 12 帧/秒）

## Animator 状态机

默认状态机至少有两个状态：**Any State**（任意状态）和 **Entry**（入口），入口指向初始状态。

### 建立状态与过渡

- 状态：`右键 > Create State > Empty`，Motion 拖入动画剪辑
- 过渡：右键状态 > Make Transition，指向目标状态
- 选中过渡线，Inspector 中配置：

| 过渡设置 | 作用 |
| :--: | :--: |
| **Conditions（条件）** | 参数满足时触发切换（如 `Speed > 0.1`） |
| **Has Exit Time** | 是否等待当前动画播完（勾选 = 播完才切，循环动画建议关） |
| **Transition Duration** | 切换混合时间，帧动画建议 0 |

### 参数类型

| 参数 | 用途 |
| :--: | :--: |
| `Bool` | 是/否状态（isRunning、isDead） |
| `Int` | 数值比较（动画 ID） |
| `Float` | 连续值比较（speed、blend） |
| `Trigger` | 一次性触发（攻击、跳跃瞬间），触发后自动复位 |

## 代码控制动画

```csharp
public class AnimatorDemo : MonoBehaviour
{
    private Animator animator;
    private float moveX;

    void Awake() => animator = GetComponent<Animator>();

    void Update()
    {
        moveX = Input.GetAxisRaw("Horizontal");

        // 设置参数
        animator.SetBool("isRunning", moveX != 0);
        animator.SetFloat("speed", Mathf.Abs(moveX));
        animator.SetInteger("state", 1);

        // 触发一次性动画（攻击），配合状态机 Trigger 条件
        if (Input.GetKeyDown(KeyCode.J))
            animator.SetTrigger("attack");

        // 方向翻转（左右走的朝向）
        GetComponent<SpriteRenderer>().flipX = moveX < 0;
    }

    public void Die()
    {
        animator.SetTrigger("die");
        animator.SetBool("isDead", true);
    }

    // 直接播放/切换（绕过条件，跨状态快速切）
    void Demo()
    {
        animator.Play("Run");
        animator.CrossFade("Run", 0.1f);   // 带过渡混合
    }

    // 获取当前状态信息
    AnimatorStateInfo info = animator.GetCurrentAnimatorStateInfo(0);
    bool isIdle = info.IsName("Idle");
}
```

## 动画事件（Animation Event）

在动画的某一帧触发脚本方法（如脚步声、挥剑音效）：

1. 打开 Animation 窗口，选中要加事件的帧
2. 点击事件标记（菱形），输入方法名（如 `PlayFootstep`）
3. 脚本中实现同名方法（可带参数 int/float/string/object）：

```csharp
public void PlayFootstep()
{
    AudioSource.PlayClipAtPoint(footstepClip, transform.position);
}
```

## 状态机行为（StateMachineBehaviour）

- 附加到状态的脚本组件，可监听状态生命周期：`OnStateEnter`、`OnStateExit`、`OnStateUpdate`
- 适合：进入跑步状态时播放音效、退出死亡状态时调用游戏结束

```csharp
public class FootstepBehaviour : StateMachineBehaviour
{
    public override void OnStateEnter(Animator animator, AnimatorStateInfo stateInfo, int layerIndex)
    {
        Debug.Log("进入跑步状态");
    }
}
```

## 注意点总结

- **参数名要拼对**：`SetBool("isRunning", ...)` 与控制器中的参数名不一致时静默无效（控制台可能有警告），统一命名规范
- 循环动画（Idle/Run）过渡要**取消 Has Exit Time**，否则切换有延迟感
- 帧动画过渡时间设 0，避免两帧之间"混合"出现鬼影
- 角色动画常见搭配：`flipX` 控制朝向（不要旋转对象）；动画里包含位移时勾选 `Apply Root Motion` 才生效，2D 通常**关闭** Root Motion，用代码控制位置
- Trigger 不会自动保持：同一帧多次 SetTrigger 只触发一次过渡，用后即复位；需要精确控制用 Bool 或 `animator.Play`
- 动画播放速度：Animator 面板 Speed 或 `animator.speed = 0.5f`（暂停用 0）
- 动画未播放先检查：Animator 组件是否引用控制器、对象是否失活、参数类型是否匹配
