# 瓷源

[← 全部工作台与工具](../../README.md) · [下载完整合集 ZIP](https://codeload.github.com/aihangzhoukele/livestream-showcase/zip/refs/heads/main)

**AI杭州可乐**

按陶瓷图录文字提示可能需要复核的款识、修复、仿制或来源线索。它不查看图片，不能判断真伪。

## 运行示例

需要支持 ES 模块和内置测试器的 Node.js，已用 Node.js 22 验证。进入本目录运行下面的示例。

```sh
node --input-type=module -e "import {screen} from './src/screen.mjs'; console.log(screen({title:'青花碗', description:'口沿曾修复'}).level)"
```

示例应输出“建议复核”。在代码中调用 `screen(lot)` 可读取 `level`、`signals`、`source` 和 `checklist`。传入的照片字段只用于判断是否缺少图片，不会请求图片。

## 测试与缺失内容

```sh
node --test tests/screen.test.mjs
```

9 项文字规则测试通过，覆盖否定表达、款识、修复、资料缺失、参考来源和批量处理等情况。无第三方运行依赖。没有图录数据库、拍卖图片、采集接口、估价、图像比对或图形界面。

## 参考来源

原有来源名称和链接保留在模块中。仅供读者自行查阅，测试不访问这些页面。

- 故宫博物院《宣德青花牵牛花纹瓶》《龙泉窑双鱼纹洗》《定窑白釉板沿单柄洗》
- 佳士得《中国陶瓷收藏指南》

## 联系 AI杭州可乐

<img src="../../assets/wechat.png" width="356" alt="AI杭州可乐的微信加好友二维码">
