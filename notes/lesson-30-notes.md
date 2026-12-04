# 第 30 课笔记　一本说明书没写售价，柜员该怎么回？

把服务端想成查卡片的柜员。订单有两格：型号和字段。填“iPhone 8、芯片”，能找到 A11 仿生；填“iPhone 8、今日售价”，手机档案确实在，但这页没有售价；填未收录的型号，连该翻哪份档案都无法确定。这三种情况给客户的信息各不相同。

**输入模式（inputSchema）**是空白订单上的填写说明。这里型号从清单里选，字段可以是非空文字，所以“今日售价”可以合法地问。传参合规只代表柜员能受理，答案仍受那张资料卡上实际写了什么限制。

## 先猜结果

写三栏：换型号、只换成未收录的字段、换成已收录的字段。猜哪一项会改变来源页，哪一项只改变原文。

在学习包根目录运行下面这行，进入练习项目。终端已经在 `agent_learning` 里时，可以直接运行下一条。

```sh
cd agent_learning
```

`npm run` 选择练习脚本，第一个 `--` 后面是交给练习的输入。

### 再跑命令 · 填一张查芯片的单

```sh
npm run lab:mcp -- iphone-17 芯片
```

两个参数分别填进型号与字段。跟着 tools/call 的数字 id 找对应回信；在里面圈出 [iphone-17/芯片]、A19 和来源地址。这次才实际读取了卡片。

### 换个输入看变化 · 换一本说明书

```sh
npm run lab:mcp -- iphone-8 芯片
```

用 iPhone 8 的档案重复同一次查询。对照上一封回信，把 A11 仿生和 iPhone 8 的来源写在同一行，避免把两个编号交叉配错。

### 换个输入看变化 · 填一个未收录的字段

```sh
npm run lab:mcp -- iphone-8 今日售价
```

型号仍然有效，服务能读到对应文件。检查 isError 为 false，再看正文具体说什么：它列出可查字段和 iPhone 8 的出处，却没有足够材料报今天的价格。

### 怎么读这组结果

保持字段为“芯片”，先只换型号，核对芯片和 Apple 来源是否一起变化。随后锁定 iPhone 8，只换成“今日售价”。看回信中的“未收录”和同一款手机的出处，不要拿练习室里的模拟商品价来填空。

## 换你判断

为什么没收录的字段也值得保留一条可读回信？

<details><summary>参考答案</summary>

用户可以确定服务确实查了指定型号，同时知道这份资料答不到哪里。这样能把资料缺口和请求失败区别开来。

</details>

[参考练习：手写 MCP 服务](https://github.com/Ramakm/agentic-ai-from-scratch/blob/main/phases/07-model-context-protocol/03-build-an-mcp-server-from-scratch/docs/en.md) · [本实验采用的 MCP 生命周期规范](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)

<details><summary>扩展阅读</summary>

### 服务窗口的广播也要走对线路

旧服务通过标准输入输出（stdio）交换 MCP 消息。日常日志走 `stderr`，协议回执走 `stdout`。设想把「窗口开门了」混进回执线路：接收方会试图把这句话也当协议消息读。旧练习提出过这个对照，具体客户端会显示什么错误要以实际运行记录为准。

同一套接口还接受 `confirmed=true` 这样的字段。字段只是这次调用递交的值，授权仍要来自可信的用户交互。

</details>

**代码与材料**　[labs/mcp-server.ts](../agent_learning/labs/mcp-server.ts) · [src/spec-materials.ts](../agent_learning/src/spec-materials.ts)

[本课离线手册](../AI应用开发深入学习-50期离线手册.html#lesson-30)

[上一课](lesson-29-notes.md) · [总目录](learning-notes.md) · [下一课](lesson-31-notes.md)
