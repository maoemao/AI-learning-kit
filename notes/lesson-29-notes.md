# 第 29 课笔记　服务菜单上写着「查芯片」，菜单里就有 A19 吗？

想象你在餐厅点单。你面对的点餐应用负责听你要什么、决定能开放哪些操作，这是 **Host**。应用里的联络员按约定向厨房送单、核对回单，这是 **Client**。真正保存菜谱并能查出配料的厨房是 **Server**。在本项目里，规格服务是单独的子进程，和教程网页可以分别启动。

先问“你提供什么服务”，就会得到工具名和参数格式；再填“哪款手机、哪个字段”，才有规格原文。模型即使能说出“我想查芯片”，也还差客户端送单和服务端交回证据这两步。

## 先猜结果

假如只要求打印服务菜单，能从哪一行知道要填字段，又能从哪一行知道芯片的值？先给后者留空。

在学习包根目录运行下面这行，进入练习项目。终端已经在 `agent_learning` 里时，可以直接运行下一条。

```sh
cd agent_learning
```

`npm run` 选择练习脚本，第一个 `--` 后面是交给练习的输入。

### 再跑命令 · 只取工具清单

```sh
npm run lab:mcp -- --list
```

输入 --list 后，客户端启动规格服务子进程，经标准输入输出协商连接并请求工具清单。找 read_iphone_spec 的参数说明和关闭记录。这里还没有发查某款手机的调用。

### 换个输入看变化 · 填一张查芯片的单

```sh
npm run lab:mcp -- iphone-17 芯片
```

两个参数分别填进型号与字段。跟着 tools/call 的数字 id 找对应回信；在里面圈出 [iphone-17/芯片]、A19 和来源地址。这次才实际读取了卡片。

### 怎么读这组结果

用笔把记录分成两份：在 `tools/list` 的回信圈出 `model` 和 `field`，在 `tools/call` 的回信圈出实际型号、芯片和来源。可以据此向别人解释，从哪一行起你才有资格写“A19”。

## 换你判断

客户端已经拿到工具清单，此时断开连接。能据此写出 iPhone 17 的芯片吗？

<details><summary>参考答案</summary>

手里只有工具说明。要取得本次查询的依据，还要完成一次调用，拿到型号匹配的回执。

</details>

[参考练习：手写 MCP 服务](https://github.com/Ramakm/agentic-ai-from-scratch/blob/main/phases/07-model-context-protocol/03-build-an-mcp-server-from-scratch/docs/en.md) · [本实验采用的 MCP 生命周期规范](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)

<details><summary>扩展阅读</summary>

### 同一个服务窗口能列出三项业务

旧 MCP 联调里，客户端发现 `search_docs`、`memory_save`、`memory_search` 三个工具。文档查询回执给的是片段编号；记忆查询回执来自临时 SQLite 库。画一张「前台 → 代办员 → 服务窗口」的路线图，分别在回执旁标出数据来源。

拿到菜单只能证明客户端发现了这些能力。要核对某项业务真的办过，还要找到对应调用及返回结果。

</details>

**代码与材料**　[labs/mcp-client.ts](../agent_learning/labs/mcp-client.ts) · [labs/mcp-server.ts](../agent_learning/labs/mcp-server.ts)

[本课离线手册](../AI应用开发深入学习-50期离线手册.html#lesson-29)

[上一课](lesson-28-notes.md) · [总目录](learning-notes.md) · [下一课](lesson-30-notes.md)
