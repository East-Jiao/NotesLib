# 一、基础操作
1. 查看当前目录文件
```cmd
dir /p 分页显示
    /b 裸格式，仅输出名字
    /s 递归列出所有子文件夹内文件
    /a 显示带属性文件
	    /a:d 只看文件夹
	    /a:-d 只看文件
	    /a:h 显示隐藏文件
	    /a:r 只读文件
	    /a:s 系统文件
	/o 排序
		/o:n 按名称升序
		/o:-n 按名称降序
		/o:s 按文件大小升序
		/o:d 按修改时间新旧
::输出重定向搭配
dir /s /b > list.txt 把全部文件路径导出到list.txt中
```
2. 进入目录、返回上一级
```cmd
cd 文件夹名
cd ..
```
3. 创建目录
```cmd
md 目录名
```
4. 删除目录
```cmd
rd 空目录名
rd /s 删除目录和内部所有文件、子文件夹
rd /q 静默删除
```
5. 查看文件内容
```cmd
type 文件名.后缀
```
6. 复制文件
```cmd
copy a.txt b.txt
```
7. 移动文件
```cmd
move 文件名.后缀 目标位置
```
8. 删除文件
```cmd
del 文件名.后缀
```
9. 重命名
```cmd
ren 旧文件名.后缀 新文件名.后缀
```
10. 查看系统信息
```cmd
systeminfo
```
11. 查看主机名、当前用户
```cmd
hostname
whoami
```
12. 查看、结束进程
```cmd
tasklist

taskkill /f 强制终止
		 /t 连子进程也终止
		 /im 按进程名杀
		 /pid 按PID进程号杀
		 /fi "条件" 过滤进程杀掉 
		 ::常用 "username 用户名 指定进程"  "memusage gt 100000"(单位kb)
```


# 二、计算机网络
1. 查看ip配置
```cmd
ipconfig
```
2. 测试网络连通性
```cmd
ping 域名或地址
```
3. 查看数据包经过哪些路由器
```cmd
tracert 域名或地址
```
4. 查看网络连接、端口
```cmd
netstat
netstat -ano
```
5. DNS查询
```cmd
nslookup 域名或地址
```
6. 查看ARP缓存
```cmd
arp -a
```
7. 查看路由表
```cmd
route print
```


# 三、开发技能
1. 查看环境变量
```cmd
set
```
2. 查看PATH
```cmd
echo %PATH%
```
3. 打开程序
```cmd
notepad  记事本
mspaint  画图
calc     计算器
explorer 文件资源管理器
taskmgr  任务管理器
control  控制面板
regedit  注册表
msconfig 系统配置
eventvwr 事件查看器
osk      屏幕键盘
snippingtool 截图工具
services.msc 服务管理
```
4. start命令
```cmd
start 文件/文件夹/网址
```