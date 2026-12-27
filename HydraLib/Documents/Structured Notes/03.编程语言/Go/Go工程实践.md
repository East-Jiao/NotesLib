# Go 工程实践

## Modules 深入

```bash
go mod init <module-path>            # 模块路径：习惯用仓库地址
go get pkg@v1.2.3 / @latest / @none  # 增、升级、移除依赖
go mod tidy                          # 按源码同步依赖
go mod graph / go mod why <pkg>      # 依赖关系排查
```

- go.mod 的 `go` 指令声明语言版本：既决定可用的语言特性，也决定行为变更（如 1.22 的循环变量语义）是否对该模块启用
- **版本选择（MVS）**：取每个依赖“被要求的最低版本中的最高者”，构建可复现，因此不需要 lock 文件（go.sum 只做哈希校验）
- `replace` 指令做本地替换；多模块联调用 workspace：`go work init ./a ./b`（go.work 不进版本库）
- 1.24+ 的 `tool` 指令把开发期工具作为依赖登记：`go get -tool golang.org/x/tools/cmd/stringer`，`go tool stringer` 运行
- 私有仓库：`GOPRIVATE=corp.example.com/*` 跳过公共代理与校验

## 项目结构

```text
myserver/
├── cmd/
│   ├── gameserver/main.go      # 每个可执行程序一个 main 包
│   └── tool/main.go
├── internal/                   # 私有包：只能被其父目录树内的代码导入（编译器强制）
│   ├── room/
│   ├── network/
│   └── db/
├── pkg/                        # 对外公开的库（可选；不确定时先放 internal）
├── api/                        # 协议定义
├── configs/
└── go.mod / go.sum
```

包组织原则：

- 一个目录一个包，包名与目录名一致（全小写、无下划线）
- 包按**提供什么能力**组织（room、network），不按“层”堆放（避免 utils、common 大杂烩）
- `internal` 是编译器强制的访问控制：外部模块 import 直接报错
- 不允许循环导入：拆出更小的公共包，或反转依赖（把接口定义在使用方一侧）

## 构建

```bash
go build -o server ./cmd/gameserver
GOOS=linux GOARCH=amd64 go build -o server    # 交叉编译；组合见 go tool dist list
go build -ldflags "-s -w" -o server           # 去符号表与调试信息，减小体积
go build -ldflags "-X main.Version=1.0.0"     # 编译期注入变量
go build -tags "production"                   # 构建标签控制参与编译的文件
```

- 产物是静态链接的单文件（纯 Go 依赖时），无运行时库依赖——部署即拷贝文件
- 构建标签在源文件头部声明：`//go:build production`
- `go:embed` 把静态资源编译进二进制：

```go
//go:embed configs/schema.json
var schema []byte
```

## 代码质量

| 工具 | 作用 |
|---|---|
| `gofmt` / `goimports` | 格式化（官方唯一风格）；goimports 同时管理 import 顺序 |
| `go vet ./...` | 静态检查：printf 格式、锁拷贝（copylocks）、context 忘 cancel（lostcancel）等 |
| `golangci-lint run` | 聚合数十个 linter（errcheck 检查未处理的错误、staticcheck 等），配置化、CI 常用 |
| `govulncheck ./...` | 扫描依赖中的已知漏洞 |

## 依赖与供应链

- go.sum 提供哈希校验：内容不符时构建失败——把 go.sum 提交进仓库，评审其变更
- 模块代理（GOPROXY）+ 校验和数据库（sum.golang.org）保证可复现与防篡改
- 升级节奏：定期 `go get -u ./...` + 全量测试；关注 govulncheck 报告

## 优雅退出骨架（各类服务通用）

```go
ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
defer stop()

// ... 启动 server / 后台 goroutine ...

<-ctx.Done()                     // 收到终止信号
shutCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
defer cancel()
srv.Shutdown(shutCtx)            // 停止接收新请求，等待存量请求完成
```

HTTP 服务的完整实现见[[HydraLib/Documents/Structured Notes/04.软件开发/后端开发/Gin/04.工程实践|04.工程实践]]。

## 相关

[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go测试与性能分析|Go测试与性能分析]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/1.Go入门与环境|Go入门与环境]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go游戏服务器|Go游戏服务器]]
