# 包概述与安装
`CommunityToolkit.Mvvm`(旧名Microsoft.Toolkit.Mvvm，简称MVVM Toolkit)是微软官方维护的MVVM库，.NET Store、Windows自带应用都在用。核心卖点：**源生成器(source generators)在编译期自动生成属性/命令样板代码**，运行时零反射、性能极佳
- 目标框架.NET Standard 2.0+，WPF/WinUI/MAUI/Avalonia全平台通用，API完全一致
- 四个命名空间：`CommunityToolkit.Mvvm.ComponentModel`(属性通知)、`CommunityToolkit.Mvvm.Input`(命令)、`CommunityToolkit.Mvvm.Messaging`(消息)、`CommunityToolkit.Mvvm.DependencyInjection`(Ioc)

### 安装
```C#
//Nuget: dotnet add package CommunityToolkit.Mvvm


using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using CommunityToolkit.Mvvm.Messaging;
```


# ObservableObject基类
所有ViewModel的推荐基类，实现INotifyPropertyChanged并给出全套手写辅助方法

### 手动写属性：SetProperty
```csharp
public class MainViewModel : ObservableObject
{
    private string _userName = "";
    public string UserName
    {
        get => _userName;
        set => SetProperty(ref _userName, value);   // 内部自动：判等→赋值→触发通知
    }
}
```
1. `SetProperty<T>(ref field, value, [string name])`：判等、赋值、通知一步到位，比手写event安全
2. `OnPropertyChanged(string)`/`OnPropertyChanging(string)`：手动发通知，如批量改字段后通知派生属性
3. `SetPropertyAndNotifyOnCompletion(ref field, value)`：专治异步属性——赋值Task并等它完成后自动再通知，进度条/加载态利器：
```csharp
private TaskNotifier? _loadTask;
public Task? LoadTask
{
    get => _loadTask;
    set => SetPropertyAndNotifyOnCompletion(ref _loadTask, value);
}
// 绑定IsVisible="{Binding LoadTask.IsCompleted}"等，任务完成瞬间UI自动刷新
```


# [ObservableProperty]特性
源生成器金招牌：在**字段**上标注，编译期自动生成同名PascalCase公开属性+完整通知代码
```csharp
public partial class MainViewModel : ObservableObject
{
    [ObservableProperty]
    private string _userName = "";      // 自动生成 public string UserName { get; set; }含通知
}
```
1. **类必须声明partial**，字段私有；命名规则：`_userName`/`userName`→属性`UserName`
2. 传统写法5行变1行，全项目属性统一风格
3. 8.3+新增**分部属性(partial property)写法**，需.NET 9/C# 13：
```csharp
[ObservableProperty]
public partial string UserName { get; set; } = "";   // 8.3+，字段都不用写了
```

### 配套联动特性(写在字段上)
|          特性          |            作用            |
| :--------------------: | :------------------------: |
| `[NotifyPropertyChangedFor(nameof(FullName))]` | 本属性变化时顺带通知其他属性(派生属性刷新) |
| `[NotifyCanExecuteChangedFor(nameof(SaveCommand))]` | 本属性变化时刷新指定命令的CanExecute |
| `[NotifyDataErrorInfo]` | 本属性参与验证(ObservableValidator配合) |
| `[NotifyPropertyChangedRecipients]` | 变化时向Messenger广播PropertyChangedMessage(需ObservableRecipient) |
| `[AlsoBroadcastChange]` | 同上，8.2新名 |

```csharp
[ObservableProperty]
[NotifyPropertyChangedFor(nameof(FullName))]
[NotifyCanExecuteChangedFor(nameof(SaveCommand))]
private string _firstName = "";

public string FullName => $"{FirstName} {LastName}";
// FirstName一变：FullName自动刷新、SaveCommand的CanExecute自动重估
```


# [RelayCommand]特性
在方法上标注，自动生成ICommand属性：`Save()`→`SaveCommand`
```csharp
public partial class MainViewModel : ObservableObject
{
    [RelayCommand]
    private void Save() { /* 执行逻辑 */ }

    // 带参数：方法签名带一个参数即可，XAML里CommandParameter传值
    [RelayCommand]
    private void Delete(User user) { /* user为CommandParameter */ }

    // CanExecute控制可用性：指定CanExecute方法，不满足时按钮自动置灰
    [RelayCommand(CanExecute = nameof(CanSave))]
    private void Save() { }
    private bool CanSave() => !string.IsNullOrWhiteSpace(Name);
}
```
CanExecute依赖的属性字段上加`[NotifyCanExecuteChangedFor(nameof(SaveCommand))]`，属性变化时命令自动重估：
```csharp
[ObservableProperty]
[NotifyCanExecuteChangedFor(nameof(SaveCommand))]   // Name变化→SaveCommand重估→按钮自动置灰
private string _name = "";
```

### [RelayCommand]特性参数
|         参数         |           作用           |
| :------------------: | :----------------------: |
| `CanExecute`         | 指定CanExecute方法名     |
| `IncludeCancelCommand = true` | 额外生成`XxxCancelCommand`取消命令(异步命令) |
| `AllowConcurrentExecutions = true` | 异步命令允许并发重入(默认执行中禁用) |
| `FlowExceptionsToTaskScheduler = true` | 异步异常不崩到默认上下文，进TaskScheduler |

1. 生成规则：方法`Save`→属性`SaveCommand`；`SaveAsync`→`SaveCommand`；`ExecuteSave`→`SaveCommand`(去掉Execute/Async前缀后缀)
2. 泛型命令：方法参数即CommandParameter类型，`private void Delete(User user)`生成`IRelayCommand<User> DeleteCommand`
3. XAML使用：`<Button Content="保存" Command="{Binding SaveCommand}"/>`，禁用状态全自动


# AsyncRelayCommand异步命令
异步方法标注`[RelayCommand]`自动生成AsyncRelayCommand，执行期间自动置灰按钮防重复提交
```csharp
[RelayCommand(IncludeCancelCommand = true)]
private async Task LoadAsync(CancellationToken token)
{
    var data = await _service.LoadAsync(token);
    Items.Clear();
    foreach (var i in data) Items.Add(i);
}
```
```xml
<Button Command="{Binding LoadCommand}"/>      <!-- 执行中自动IsEnabled=false -->
<Button Command="{Binding LoadCancelCommand}"/> <!-- IncludeCancelCommand生成，点击即取消 -->
```
1. `IAsyncRelayCommand`关键成员：`IsRunning`(执行中)、`ExecutionTask`、`CanBeCanceled`、`IsCancellationRequested`、`Cancel()`
2. 默认**执行中CanExecute=false**防重入；要允许并发加`AllowConcurrentExecutions = true`
3. 传递CancellationToken参数即支持取消，cancel命令一键生成
4. 手写等价物：`new AsyncRelayCommand(ExecuteAsync, CanExecute)`——不用特性时可直接用类


# Messenger消息机制
中介者模式：ViewModel间零耦合通信，双方只认识Messenger不认识彼此

### 基本用法
```csharp
// 1. 定义消息(继承ValueChangedMessage携带载荷)
public sealed class LoggedInMessage : ValueChangedMessage<User>
{
    public LoggedInMessage(User user) : base(user) { }
}

// 2. 发送方(任意位置)
WeakReferenceMessenger.Default.Send(new LoggedInMessage(user));

// 3. 接收方A：lambda注册
WeakReferenceMessenger.Default.Register<LoggedInMessage>(this, (r, m) =>
{
    var user = m.Value;   // 收到User
});

// 接收方B：实现IRecipient<T>接口(推荐，方法即处理)
public class ShellViewModel : ObservableRecipient, IRecipient<LoggedInMessage>
{
    protected override void OnActivated() => base.OnActivated();  // IsActive=true时自动RegisterAll
    public void Receive(LoggedInMessage m) { /* m.Value */ }
}
vm.IsActive = true;   // 开始接收；false暂停
```

### 消息类型
|       消息类型       |         用途         |
| :------------------: | :------------------: |
| `ValueChangedMessage<T>` | 携带新值的通用消息 |
| `PropertyChangedMessage<T>` | 属性变化广播，[NotifyPropertyChangedRecipients]自动发 |
| `RequestMessage<T>`  | 请求-应答：发送方要返回值，`m.Reply(value)`应答 |
| `AsyncRequestMessage<T>` | 异步版本，`ReplyAsync`/`await Send` |
| `CollectionRequestMessage<T>` | 多应答收集 |

### 请求-应答示例
```csharp
public sealed class AskSavePrompt : RequestMessage<bool> { }

// 发送方(需要决定时)
bool save = WeakReferenceMessenger.Default.Send(new AskSavePrompt());

// 接收方(知道业务的人)
WeakReferenceMessenger.Default.Register<AskSavePrompt>(this, (r, m) => m.Reply(true));
```

### 要点与坑
1. `WeakReferenceMessenger`弱引用接收者，不阻止GC回收(默认首选)；`StrongReferenceMessenger`强引用，需手动注销防泄漏
2. token参数`Register<TMessage,TToken>`/`Send<TMessage,TToken>`实现同消息多频道，token用`string`或实现`IEquatable<T>`
3. 消息处理默认在发送线程；跨线程UI更新由收方自己await/Dispatcher处理
4. **克制使用**：能依赖注入直接调用的模块不要走消息；消息链超过两层就该考虑重构


# ObservableRecipient
`ObservableObject`+消息收件人能力：内置`Messenger`属性、`IsActive`开关(激活时RegisterAll注册所有IRecipient接口、广播Started/Activation状态)、`Broadcast<T>(old,new,name)`广播属性变化
```csharp
public class MainViewModel : ObservableRecipient
{
    public MainViewModel()
    {
        IsActive = true;   // 开始接收消息
    }

    [ObservableProperty]
    [NotifyPropertyChangedRecipients]   // UserName变化时广播PropertyChangedMessage<string>
    private string _userName = "";
}
```
配合`[NotifyPropertyChangedRecipients]`，别的VM只需`IRecipient<PropertyChangedMessage<string>>`即可订阅该属性变化


# ObservableValidator数据验证
继承ObservableObject并实现INotifyDataErrorInfo，用**DataAnnotation特性**声明规则
```csharp
using System.ComponentModel.DataAnnotations;

public partial class UserViewModel : ObservableValidator
{
    [ObservableProperty]
    [Required(ErrorMessage = "姓名必填")]
    [MinLength(2, ErrorMessage = "至少2个字")]
    [NotifyDataErrorInfo]                    // 关键：让生成的setter走验证
    private string _name = "";

    [ObservableProperty]
    [Range(1, 120, ErrorMessage = "年龄1~120")]
    [NotifyDataErrorInfo]
    private int _age;

    public void Save() { ValidateAllProperties(); if (HasErrors) return; /* 提交 */ }
}
```
1. WPF绑定**默认自动监听INotifyDataErrorInfo**：出错的TextBox自动红框，无需额外XAML设置；错误信息在`Validation.Errors`
2. `HasErrors`判断整体有效性，`GetErrors("Name")`取指定属性错误，`ErrorsChanged`事件供自定义UI
3. 手动触发单属性验证用`ValidateProperty(value, "Name")`；自定义复杂规则继承`ValidationAttribute`或用`CustomValidation`
4. 表单页模式：提交前`ValidateAllProperties()`+检查`HasErrors`，属性页面上实时校验由[NotifyDataErrorInfo]保证


# Ioc与依赖注入
包内自带轻量容器`Ioc`(CommunityToolkit.Mvvm.DependencyInjection命名空间)：
```csharp
// App.OnStartup装配
var services = new ServiceCollection();
services.AddSingleton<ITodoService, TodoService>();
services.AddSingleton<MainViewModel>();
Ioc.Default.ConfigureServices(services.BuildServiceProvider());

// 任意位置取(常用于无构造注入条件的类)
var vm = Ioc.Default.GetRequiredService<MainViewModel>();
```
1. `Ioc.Default`本质是IServiceProvider包装；生产项目更推荐直接用Microsoft.Extensions.DependencyInjection+构造注入(见02篇)，只在无法注入的静态场景用Ioc兜底
2. ViewModel构造注入服务、View构造注入ViewModel，两条链都交给容器


# 常用速查表
|    需求    |              写法              |
| :--------: | :----------------------------: |
| 可通知属性 | `[ObservableProperty] private string _name = "";` |
| 派生属性联动 | `[NotifyPropertyChangedFor(nameof(B))]` |
| 命令 | `[RelayCommand] private void Save() { }` → `SaveCommand` |
| 带参命令 | 方法加参数，XAML给CommandParameter |
| 条件命令 | `CanExecute = nameof(X)`+字段上`[NotifyCanExecuteChangedFor]` |
| 异步命令 | `private async Task LoadAsync()` → 自动防重入 |
| 取消 | `[RelayCommand(IncludeCancelCommand = true)]`+CancellationToken参数 |
| 跨VM通信 | `WeakReferenceMessenger.Default.Send/Register` |
| 表单验证 | `ObservableValidator`+DataAnnotation+`[NotifyDataErrorInfo]` |
| 消息收件VM | 继承`ObservableRecipient`，实现`IRecipient<T>`，`IsActive=true` |


# 参考链接
- [MVVM Toolkit介绍 - Community Toolkits | Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/)
- [ObservableObject - Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/observableobject/)
- [ObservableProperty源生成器 - Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/generators/observableproperty)
- [RelayCommand特性 - Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/generators/relaycommand)
- [AsyncRelayCommand - Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/asyncrelaycommand)
- [Messenger - Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/messenger)
- [ObservableRecipient - Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/observablerecipient)
- [ObservableValidator - Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/observablevalidator)
- [Ioc - Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/ioc)
- [GitHub源码与示例 - CommunityToolkit/dotnet](https://github.com/CommunityToolkit/dotnet)
