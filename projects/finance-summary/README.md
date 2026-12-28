# 衡见财务

[← 全部工作台与工具](../../README.md) · [下载完整合集 ZIP](https://codeload.github.com/aihangzhoukele/livestream-showcase/zip/refs/heads/main)

**AI杭州可乐**

收支汇总模块。在内存中计算有效笔数、收入、支出和净额，可以按日期或部门筛选。仅含计算函数与虚构测试。

## 运行示例

使用 Node.js 22，在此目录运行以下命令。

```sh
node -e "const {summarize}=require('./summary.cjs'); console.log(summarize([{date:'2026-01-01',type:'income',amount:20},{date:'2026-01-02',type:'expense',amount:8}]).net)"
```

示例输出 `12`。将 `income` 用于收入、`expense` 用于支出。金额用同一货币单位的正数，最多两位小数。日期按 `YYYY-MM-DD` 输入。

`summarize(rows, {start, end, department})` 可按起止日期和部门筛选，包含边界日期。返回值有 `count`、`income`、`expense`、`net` 四项。无效日期、未知类型与非正金额的记录不会计入。

## 依赖与测试

实现只依赖 Node.js 内置功能，无需安装表格库。在本目录运行以下检查。

```sh
node check.cjs
```

虚构收支、空数组、无效数值、日期和部门过滤断言均已通过。这里没有财务数据、Excel 导入、报表、图形界面、比较期或外部系统连接。

## 联系 AI杭州可乐

<img src="../../assets/wechat.png" width="356" alt="AI杭州可乐的微信加好友二维码">
