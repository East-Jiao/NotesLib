# MVVM三层职责
|  层  |      职责      |            典型内容            |
| :--: | :------------: | :----------------------------: |
| Model | 业务数据与领域逻辑 | 实体类、枚举、数据访问、校验规则 |
| ViewModel | 视图的状态与行为抽象 | 可通知属性、命令、子VM、服务调用 |
| View  | 纯展示 | XAML、样式模板、转换器、行为 |

依赖方向**View → ViewModel → Model**，反向绝不引用：
1. ViewModel不知道View存在(不using System.Windows，不碰控件)，只暴露属性与命令 → 可单元测试、可与任意View搭配
2. View通过`DataContext`绑定ViewModel，绑定失败静默，靠约定连接
3. Model不知道ViewModel存在，纯领域层

### ViewModel的标准形态(手写版)
```csharp
public class MainViewModel : INotifyPropertyChanged
{
    public event PropertyChangedEventHandler? PropertyChanged;

    private string _userName = "";
    public string UserName
    {
        get => _userName;
        set
        {
            if (_userName == value) return;      // 值未变不通知，省一次渲染
            _userName = value;
            PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(nameof(UserName)));
        }
    }
}
```
这段模板代码就是CommunityToolkit.Mvvm源生成器帮你生成的东西(见03篇)


# 标准项目结构
```
MyApp/
├─ App.xaml(.cs)          # 应用入口，DI容器装配、全局异常
├─ Models/                # 实体与领域逻辑
│  ├─ User.cs
│  └─ Order.cs
├─ Services/              # 无界面服务(接口+实现)
│  ├─ ITodoService.cs
│  ├─ TodoService.cs
│  └─ IDialogService.cs
├─ ViewModels/            # 每个页面/窗口一个VM
│  ├─ ViewModelBase.cs
│  ├─ MainViewModel.cs
│  └─ DetailViewModel.cs
├─ Views/                 # 窗口与页面
│  ├─ MainWindow.xaml
│  └─ DetailWindow.xaml
├─ Converters/            # IValueConverter实现
├─ Behaviors/             # 附加属性/行为
├─ Resources/             # 样式、模板、资源字典
└─ app.manifest
```
命名约定：`XxxViewModel`对应`XxxWindow`/`XxxView`，转换器`XxxConverter`，服务`I/XxxService`——约定先于配置，团队协作最重要


# 依赖注入(DI)
MVVM+DI是现代WPF标配：ViewModel通过构造函数声明依赖，容器负责创建与组装，替代全局单例和new硬编码

### 基础装配(.NET原生ServiceCollection)
NuGet安装`Microsoft.Extensions.DependencyInjection`，App.xaml**删除StartupUri**：
```csharp
public partial class App : Application
{
    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        var services = new ServiceCollection();
        // 服务层
        services.AddSingleton<ITodoService, TodoService>();
        services.AddSingleton<IDialogService, DialogService>();
        // ViewModel
        services.AddSingleton<MainViewModel>();
        services.AddTransient<DetailViewModel>();   // 每次打开详情都要新实例
        // 窗口
        services.AddSingleton<MainWindow>();

        var provider = services.BuildServiceProvider();
        provider.GetRequiredService<MainWindow>().Show();
    }
}
```
```csharp
// MainWindow构造注入ViewModel，窗口只做一行装配
public partial class MainWindow : Window
{
    public MainWindow(MainViewModel vm)
    {
        InitializeComponent();
        DataContext = vm;
    }
}
// MainViewModel构造注入服务
public MainViewModel(ITodoService todoService, IDialogService dialogService) { ... }
```

### 生命周期选择
|     注册方法      |       生命周期       |          适用          |
| :--------------: | :------------------: | :--------------------: |
| `AddSingleton`   | 全程序一个实例       | 主VM、数据服务、窗口   |
| `AddTransient`   | 每次解析都新建       | 对话框VM、临时编辑VM   |
| `AddScoped`      | 桌面程序意义不大     | (Web概念，少用)        |

### 解析方式
1. `provider.GetRequiredService<T>()`：启动时手动解析根对象(MainWindow/主VM)
2. 构造注入：容器自动递归装配依赖链，90%场景用这个
3. `Func<T>`或工厂接口注册：需要运行时按参数创建时`services.AddTransient<Func<DetailViewModel>>(sp => () => sp.GetRequiredService<DetailViewModel>())`
4. 大型项目用Generic Host：`Host.CreateApplicationBuilder`统一管理配置/日志/DI，桌面与后端技能互通


# 设计模式在WPF中的体现
WPF本身就是一个设计模式大展，认出它们才能读懂框架并正确扩展

|     模式     |        WPF/Toolkit中的实现        |              要点              |
| :----------: | :-------------------------------: | :----------------------------: |
| 观察者 Observer | INotifyPropertyChanged/CollectionChanged + 绑定引擎 | 属性变→UI自动跟，MVVM的地基 |
| 命令 Command | ICommand、RelayCommand/AsyncRelayCommand | 把"用户动作"封装为对象，UI与逻辑解耦，CanExecute驱动按钮置灰 |
| 中介者 Mediator | WeakReferenceMessenger(MVVM Toolkit)、Prism EventAggregator | 跨VM通信不互相持有引用，见04篇实战 |
| 工厂 Factory | DataTemplate+DataType自动选View、DataTemplateSelector | 按数据类型产出界面，导航页切换的基础 |
| 策略 Strategy | IValueConverter、ValidationRule、IComparer | 同一算法位可替换实现，绑定管道里最有用 |
| 装饰器 Decorator | Border、Viewbox、Adorner | 单Child包装加功能(边框/缩放/覆盖层) |
| 组合 Composite | Panel+Children、可视化树 | 树形统一处理，路由事件按树传播 |
| 单例 Singleton | Application.Current、DI单例服务 | 全局唯一状态，业务优先DI而非手写单例 |
| 模板方法 Template Method | OnStartup/OnClosing、OnRender重写 | 框架定流程骨架，子类填步骤 |
| 状态 State | VisualStateManager、WindowState | 按状态切换视觉/行为，模板动画用 |
| 仓储 Repository | ITodoService+TodoService | 数据访问隔离，VM只依赖接口 |

### 模式落地示例：DataTemplate自动选View(工厂+观察者)
```xml
<!-- App.Resources注册"数据类型→视图"映射 -->
<DataTemplate DataType="{x:Type vm:HomeViewModel}">
    <views:HomeView/>
</DataTemplate>
<DataTemplate DataType="{x:Type vm:SettingViewModel}">
    <views:SettingView/>
</DataTemplate>
```
```xml
<!-- 主窗口：绑定哪个VM就渲染哪个View，页面导航零代码 -->
<ContentControl Content="{Binding CurrentPage}"/>
```
切换页面=MainViewModel里`CurrentPage = new HomeViewModel()`，这就是最简NavigationService原理

### 模式落地示例：转换器(策略)
```csharp
public class CountToVisibilityConverter : IValueConverter
{
    public object Convert(object value, Type t, object p, CultureInfo c)
        => (int)value > 0 ? Visibility.Visible : Visibility.Collapsed;
    public object ConvertBack(object value, Type t, object p, CultureInfo c)
        => throw new NotSupportedException();
}
```


# 常用服务模式
把"有副作用但与界面无关"的能力抽成接口注入，ViewModel保持可测试

### IDialogService对话框服务
ViewModel不能new窗口(那是View职责)，把弹窗动作封装成服务：
```csharp
public interface IDialogService
{
    bool? ShowDialog<TViewModel>(TViewModel viewModel) where TViewModel : class;
    void Alert(string title, string message);
}

public class DialogService : IDialogService
{
    public bool? ShowDialog<TViewModel>(TViewModel viewModel) where TViewModel : class
    {
        // 约定：EditViewModel → Views/EditWindow
        var viewName = typeof(TViewModel).Name.Replace("ViewModel", "Window");
        var viewType = Type.GetType($"MyApp.Views.{viewName}, MyApp")!;
        var window = (Window)Activator.CreateInstance(viewType)!;
        window.DataContext = viewModel;
        window.Owner = Application.Current.MainWindow;
        return window.ShowDialog();
    }

    public void Alert(string title, string message)
        => MessageBox.Show(message, title, MessageBoxButton.OK, MessageBoxImage.Information);
}
```
单元测试时注入假的IDialogService，VM逻辑照测不误

### INavigationService导航服务
```csharp
public interface INavigationService
{
    ObservableObject Current { get; }
    void NavigateTo<T>() where T : ObservableObject;
}

public class NavigationService : ObservableObject, INavigationService
{
    private readonly IServiceProvider provider;
    private ObservableObject? current;
    public ObservableObject? Current
    {
        get => current;
        private set => SetProperty(ref current, value);   // ContentControl自动切换
    }

    public void NavigateTo<T>() where T : ObservableObject
        => Current = (ObservableObject)provider.GetRequiredService(typeof(T));
}
```
配合上面的DataTemplate映射即得完整路由系统；更省事的变体是各页VM单例常驻，导航只切引用


# ViewModel间通信
|       方式       |        优点        |        缺点        |         适用         |
| :--------------: | :----------------: | :----------------: | :------------------: |
| 父VM直接持有子VM引用 | 简单直观、编译期检查 | 强耦合 | 明确的父子关系 |
| 构造注入共享对象 | 类型安全 | 关系复杂时参数爆炸 | 共享状态(如登录用户) |
| Messenger消息 | 零耦合、跨树广播 | 链路隐式、难追踪 | 无直接关系的模块联动 |
| 单例状态服务 | 天然全局 | 注意线程安全 | 配置、会话 |

选型原则：**有依赖关系的用注入，没有依赖关系的才用Messenger**；消息满天飞的代码几乎必然难维护


# 可测试性实践
1. VM不using System.Windows、不new窗口、不MessageBox → 全部走服务接口
2. 服务接口化，测试注入内存假实现，不碰数据库/文件
3. 命令方法即普通方法，直接调用断言状态：
```csharp
[Fact]
public void Add_空标题_不新增()
{
    var vm = new MainViewModel(new FakeTodoService()) { NewTitle = "  " };
    vm.AddCommand.Execute(null);
    Assert.Empty(vm.Items);
}
```
4. UI线程依赖(如DispatcherTimer)通过接口注入`IUiDispatcher`抽象，测试用同步实现


# 参考链接
- [MVVM模式 - .NET MAUI架构 | Microsoft Learn](https://learn.microsoft.com/zh-cn/dotnet/architecture/maui/mvvm/)
- [依赖注入最佳实践 - Microsoft Learn](https://learn.microsoft.com/zh-cn/dotnet/core/extensions/dependency-injection-guidelines)
- [ServiceCollection - .NET API](https://learn.microsoft.com/zh-cn/dotnet/api/microsoft.extensions.dependencyinjection.servicecollection)
- [DataTemplate类 - .NET API](https://learn.microsoft.com/zh-cn/dotnet/api/system.windows.datatemplate)
- [IValueConverter - .NET API](https://learn.microsoft.com/zh-cn/dotnet/api/system.windows.data.ivalueconverter)
- [WPF应用程序开发概述 - Microsoft Learn](https://learn.microsoft.com/zh-cn/dotnet/desktop/wpf/overview/)
- [eShopOnContainers MVVM实践 - Microsoft架构指南](https://learn.microsoft.com/zh-cn/dotnet/architecture/modernize-desktop/migrate-modernize-applications)
