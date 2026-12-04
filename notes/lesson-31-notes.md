# 第 31 课笔记　为什么通讯记录里有的行带 id，有的行没有？

寄挂号信时，你拿单号对回单；只是通知对方“我已经准备好”，就不必等一封回信。MCP 客户端先用 `initialize` 协商版本和能力，接着用 `notifications/initialized` 通知准备完毕。随后列工具、调工具的请求各有自己的数字 `id`。顺着同一编号找回信，即使日志很多也不容易读串。

这里有两层“成功”。一封回信可以顺利到达、编号也配对，却在正文中写着 `isError: true`，表示工具拒绝了这张单。另一些回信是工具正常完成了搜索，正文说明该字段没收录。做完后，客户端关闭输入管道，并等子进程退出。

## 先猜结果

有效型号缺售价，与型号本身不合法，看起来都答不了价格。猜哪封回信里的 isError 会为 true。

在学习包根目录运行下面这行，进入练习项目。终端已经在 `agent_learning` 里时，可以直接运行下一条。

```sh
cd agent_learning
```

`npm run` 选择练习脚本，第一个 `--` 后面是交给练习的输入。

### 再跑命令 · 用有效型号查询缺项

```sh
npm run lab:mcp -- iphone-17 今日售价
```

先从 initialize 跟到 tools/call。协议回信和请求编号相同，工具正常结束，正文解释缺售价字段并给出 iPhone 17 的资料来源。

### 换个输入看变化 · 交一份型号无效的申请

```sh
npm run lab:mcp -- iphone-99 今日售价
```

把上一张单的型号改成清单外的值。观察服务仍然回了一封信，工具结果却标了 isError: true；客户端报告参数无效，并以退出码 1 结束。

### 换个输入看变化 · 改问已有的解锁方式

```sh
npm run lab:mcp -- iphone-17 解锁
```

改用有效的型号和已收录的字段。成功回信会写面容 ID 和 Apple 来源。再看最后的关闭提示，确认这次连接从建立到退出都走完了。

### 怎么读这组结果

并排看三次调用的最后几行。有效型号缺售价时读正文；无效型号时找 `isError` 和退出情况；改查“解锁”时找所用技术和来源。三次都有握手，决定你能否回答的是后面的调用回信。

## 换你判断

把初始化通知的下一行响应当成通知的回执，怎样发现配错了？

<details><summary>参考答案</summary>

查看数字 id。初始化通知本身没有 id，列工具请求有 id，对应响应应与列工具请求配对。

</details>

[参考练习：手写 MCP 服务](https://github.com/Ramakm/agentic-ai-from-scratch/blob/main/phases/07-model-context-protocol/03-build-an-mcp-server-from-scratch/docs/en.md) · [本实验采用的 MCP 生命周期规范](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)

<details><summary>扩展阅读</summary>

### 电话拨通后，怎样核对业务真的办完？

旧客户端启动子进程，发现工具，查文档，再用临时库保存和查询一条偏好，最后关闭客户端、清理临时库。先看 `isError`，再读实际返回的内容：成功连上服务，和搜回刚保存的偏好，分别由两张回执证明。

旧示例最后一次记忆搜索直接打印结果。回看时找一找那条偏好是否真的在列表里，别只看进程顺利退出。

</details>

**代码与材料**　[labs/mcp-client.ts](../agent_learning/labs/mcp-client.ts) · [labs/mcp-server.ts](../agent_learning/labs/mcp-server.ts)

[本课离线手册](../AI应用开发深入学习-50期离线手册.html#lesson-31)

[上一课](lesson-30-notes.md) · [总目录](learning-notes.md) · [下一课](lesson-32-notes.md)
