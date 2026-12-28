# 直播提词器

[← 全部工作台与工具](../../README.md) · [下载完整合集 ZIP](https://codeload.github.com/aihangzhoukele/livestream-showcase/zip/refs/heads/main)

**AI杭州可乐**

浏览器提词器，支持滚动、调速、字号、镜像、专注模式和跳段。

## 使用方法

1. 将 `index.html`、`script.js`、`screen.css` 和 `samples.js` 放在同一目录，用桌面浏览器打开 `index.html`。
2. 默认显示虚构的“纸桥小实验”。点击“新建”，填写标题，按换行分段，点击“本页暂存”。
3. 按空格开始或暂停。用滑杆调速度，用加减按钮调字号。上下方向键可跳段，`r` 回到开头，`m` 切换镜像，`f` 切换专注，Esc 退出专注。
4. 需要保留的文稿请另存到自己的编辑器。**刷新或关闭页面会失去临时编辑。**

## 依赖与限制

需要支持 `dialog`、`crypto.randomUUID()` 的现代浏览器，建议使用桌面 Chrome。无外部依赖，不包含原生应用、文稿库、云同步或磁盘保存功能。请使用有权处理的文稿。

## 测试

Chrome 离线检查已通过，覆盖七段示例、镜像、重置、专注模式快捷键、新建与暂存，以及重载后恢复示例。长稿连续滚动、移动端和原生系统集成未验证。

## 联系 AI杭州可乐

<img src="../../assets/wechat.png" width="356" alt="AI杭州可乐的微信加好友二维码">
