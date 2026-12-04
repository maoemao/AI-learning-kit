# 第 48 课笔记　助手知道我的默认钱包，查芯片时该把什么递给资料员？

你在柜台前问“iPhone 17 用什么芯片”。即使柜台知道你习惯用支付宝，资料员也只需要一张写着“iPhone 17、芯片”的查询单。**集成**在这里是几个人能配合完成一件事：记忆模块读偏好，模型选工具，客户端送规格单，服务端给出处，发布器再把该回执交给用户。每个人拿到自己工作所需的部分。

把问题改成“今日售价”，资料员仍能接单，只是规格卡没有这个字段。此时最值得核对的是发布器有没有把“未收录”如实转交，有没有拿模拟商店里的固定价格替代资料证据。

## 先猜结果

如果删掉问题里的“芯片”改问“今日售价”，预测哪几个协议步骤仍然会走，哪一句最终答复需要改变。

在学习包根目录运行下面这行，进入练习项目。终端已经在 `agent_learning` 里时，可以直接运行下一条。

```sh
cd agent_learning
```

`npm run` 选择练习脚本，第一个 `--` 后面是交给练习的输入。

### 再跑命令 · 在终端 A 打开练习室

```sh
MODEL_MODE=demo npm run dev
```

在终端 A 启动独立练习室，并为本次启动选择固定的离线脚本。让这个终端保持运行，打开它打印的地址（默认 127.0.0.1:4317）。下面的 lab:ask 在终端 B 的 agent_learning 目录执行，两边用同一个 PORT。也可以直接从教程进入练习室，用网页发送相同问题。

### 再跑命令 · 在终端 B 提交网页上同一道题

```sh
npm run lab:ask -- "iPhone 17 用什么芯片？"
```

引号内是一整条用户提问。lab:ask 把它发给练习室的 /api/turn。顺着记录找到模型选的 read_iphone_spec、客户端发的 tools/call 和相同协议编号的回信，然后重读末行的 [iphone-17/芯片]、A19 及 Apple 来源。

### 换个输入看变化 · 检查缺失信息怎样到达页面

```sh
npm run lab:ask -- "iPhone 17 今日售价是多少？"
```

仍然从相同入口提交。去工具回信里找“未收录”，再读网页最终回答，检查资料缺口有没有被保留下来。若回答出现一个价钱，就得去追问那串数字来自什么证据。

### 回到本课作业

```sh
npm run eval -- --trace
```

在网页那轮记录先找模型提出的 `read_iphone_spec`，再展开工具节点看 `tools/call` 的两项参数和服务回信，最后对照 `publish`。顺着这三处可以分别看到模型提议、协议执行和真正交给用户的文字。

## 换你判断

后台已经读过钱包偏好，规格服务是不是也收到了那条客户原话？

<details><summary>参考答案</summary>

展开该轮协议调用确认。规格工具收到型号和字段；载入了偏好的宿主应用和接收规格参数的子进程各有自己的输入边界。

</details>

[src/spec-client.ts](../agent_learning/src/spec-client.ts) · [src/harness.ts](../agent_learning/src/harness.ts) · [labs/ask.ts](../agent_learning/labs/ask.ts) · [原仓库对应章节](https://github.com/hardness1020/learn-agent-architecture/tree/main/sections/19-mcp-plugins-channels)

<details><summary>扩展阅读</summary>

### 看清哪些往返是真的，哪些决定预先写好了

旧联调实测有两段：`search_docs → isError: false`，`memory_search → isError: false`，最后 `stop: final`。它确实通过 MCP 查了本地文档和临时 SQLite，回答开头同时保留了 `SCRIPTED FIXTURE`。

读这张收据时可以划两条线：子进程、协议往返、数据读取有执行证据；选哪项工具来自预写的练习决策。这样就不会把这次记录误填进「真实模型自主选择」一栏。

</details>

**代码与材料**　[src/graph.ts](../agent_learning/src/graph.ts) · [src/harness.ts](../agent_learning/src/harness.ts) · [src/memory.ts](../agent_learning/src/memory.ts)

[本课离线手册](../AI应用开发深入学习-50期离线手册.html#lesson-48)

[上一课](lesson-47-notes.md) · [总目录](learning-notes.md) · [下一课](lesson-49-notes.md)
