# 第 22 课笔记　为什么查一次账户，会冒出两个编号？

把 `call_read` 想成柜台的取件号，意思是“这张回复该交给哪次请求”。`f1` 更像柜员归档的本轮凭条，意思是“稍后计算时该用哪份明细”。它们可能同时出现在一串日志里，解决的却是两个配对问题。

**Function Calling** 可以拆成三个动作：模型填工具名和参数，应用检查并真正执行，工具把结果连同请求号交回来。第二次决策能读到这个结果，才有机会说“请拿 f1 去求和”。如果只把工具菜单告诉模型，却没执行也没交回凭条，就没有查到任何余额。

## 先猜结果

把“模型提交的查芯片申请”和“资料员交回的芯片原句”各画一个方框，预测中间要出现哪条服务调用。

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

### 换个输入看变化 · 追踪另一款机型的回信

```sh
npm run lab:ask -- "iPhone 8 用什么芯片？"
```

在终端 B 只改手机型号，再对上一次 tools/call。field 仍是芯片，model 和来源页随之变化。检查 A11 仿生旁边的证据编号是否也指向 iPhone 8。

### 回到本课作业

```sh
npm run eval -- --trace
```

钱包的轨迹能看到 `sum_balances` 的参数引用前一步的 `f1`。规格实验里再看两层配对：助手工具消息用 `tool_call_id` 对上提议，子进程协议自己用请求 `id` 对上回信。两层能分别核对。

## 换你判断

两个请求都叫同一个工具，一个查 iPhone 8，一个查 17。仅凭工具名能判断哪条回信属于哪次请求吗？

<details><summary>参考答案</summary>

要核对请求编号。工具名相同，参数和回信可以不同；本轮事实编号则用于后续引用那份结果。

</details>

[src/spec-client.ts](../agent_learning/src/spec-client.ts) · [src/harness.ts](../agent_learning/src/harness.ts) · [labs/ask.ts](../agent_learning/labs/ask.ts) · [原仓库对应章节](https://github.com/hardness1020/learn-agent-architecture/tree/main/sections/19-mcp-plugins-channels)

<details><summary>扩展阅读</summary>

### 点菜单、收取餐号和真正拿到菜

旧测试让脚本先决定调用 `search_docs`。程序执行查询，把回执加进历史记录，再调用决策函数。核对第二次输入里有没有刚取回的资料，才能确认这次工具调用走完了往返。

这条轨迹标的是固定决策。若改由真实模型选择工具，它也可能直接回答或超时，记录时应另起一栏。工具执行成功只能证明厨房接过这张单。

</details>

**代码与材料**　[src/graph.ts](../agent_learning/src/graph.ts) · [src/harness.ts](../agent_learning/src/harness.ts) · [src/tools.ts](../agent_learning/src/tools.ts)

[本课离线手册](../AI应用开发深入学习-50期离线手册.html#lesson-22)

[上一课](lesson-21-notes.md) · [总目录](learning-notes.md) · [下一课](lesson-23-notes.md)
