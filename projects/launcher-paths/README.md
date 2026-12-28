# 直播展示

[← 全部工作台与工具](../../README.md) · [下载完整合集 ZIP](https://codeload.github.com/aihangzhoukele/livestream-showcase/zip/refs/heads/main)

**AI杭州可乐**

独立的 Swift 路径计算示例。给出启动器位置与一个模拟桌面目录，计算应用可能存在的路径。不会读取桌面、搜索、启动或关闭程序。

## 运行方法

在装有 Swift 编译器和 Foundation 的 macOS 上，进入本目录运行以下命令。编译产生的 `layout-check` 只用于本地测试。

```sh
swiftc HubLayout.swift main.swift -o layout-check
./layout-check
```

预期显示虚构路径 `/example/desk/直播展示/Demo.app`。修改 `main.swift` 中的示例位置后可再次编译。应用名不能有路径分隔符，标识参数须非空。

## 依赖与测试

已在 macOS 编译并通过主目录、备用路径、空标识和无效名称的断言。仅依赖系统 Foundation。模块不验证应用签名或标识归属，不含应用目录清单、图标、宿主、窗口和快捷键功能。

## 联系 AI杭州可乐

<img src="../../assets/wechat.png" width="356" alt="AI杭州可乐的微信加好友二维码">
