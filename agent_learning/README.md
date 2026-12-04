# 苹果手机购物实验室

面向前端开发的 TypeScript 后端练习。用支付宝和银行卡练习余额查询、记忆与工具调用，再对照购买同一部苹果手机时后端怎样按预算、余额生成购物预览卡。

本项目是后续 Agent 学习与改进的基准。用本地的查账、记偏好和购机预览演示新概念，再用实际工具记录和评测判断效果。下方有[与 GitHub 课程的对照](#和-github-课程对照)。

## 第一次运行

学习包的资料课配有 [iPhone 8](materials/iphone-8.json) 和 [iPhone 17](materials/iphone-17.json) 两份标准机型介绍。进入本项目运行 `npm run specs` 可离线看完整对照；运行 `npm run specs -- 屏幕` 只看该字段和两条 Apple 来源。用 `npm run specs -- 今日售价` 可以练习如何记录资料缺口。购机页面中的 10,000 元是虚构商品的教学售价，两款机型的规格材料独立于这份模拟账本。

需要 Node.js 22.18 或以上。在项目目录执行：

```sh
npm run dev
```

打开 http://127.0.0.1:4317 。项目使用 Node 自带的 HTTP、SQLite 和 TypeScript 类型擦除能力，没有 npm 依赖。首次运行会创建 `data/memory.sqlite`。看到 SQLite 实验特性提示也可以继续。使用 Ctrl+C 停止服务。

默认运行**离线脚本模型**。它按示例问题返回标准的工具调用消息，方便反复观察相同路径。后端会实际执行工具、计算、写 SQLite、校验回复。选择真实模型后仍走这些代码。两种模式都使用同一份模拟账本。支付宝有 5,000 元，银行卡有 45,000 元。手机的模拟售价是 10,000 元。

### 先做三次操作

| 在页面发送 | 应看到的结果 | 右侧展开哪里 |
| --- | --- | --- |
| 我的余额有多少 | 全部钱包合计 50000.00 元 | 第一次模型决策的 `output.tool_calls`；紧接着的 `tools → get_balances` |
| 以后只看支付宝 | 保存默认查询范围 | `tools → remember_scope` 的 `quote` 和 `scope`；左下方显示已保存的原话 |
| 我的余额有多少 | 支付宝 5000.00 元 | `memory` 读到了什么；第一次模型决策是否传了 `scope: "alipay"` |

刷新页面或重启服务，再问第三句，结果仍是 5,000 元。网页中的聊天记录只保存在当前页面。后台会为每次提问新建消息数组，所以这个实验能验证偏好确实来自数据库。发送「以后默认看全部钱包」就能恢复初始查询范围。也可以问「我的银行卡余额有多少」，观察本次显式指定的钱包如何覆盖默认值；查询结束后，持久偏好仍在。

### 第 35 课：通知改了，记忆跟着改哪一条？

学校通知记着集合时间，你自己记着要带水壶。在本目录依次运行下面三条命令，比较「更新前」「更新后」和最后给同学的回答。每次都从相同的两条记录开始，使用临时的内存数据库，无需启动网页或模型。

```sh
npm run lab:memory -- 改期
npm run lab:memory -- 撤下
npm run lab:memory -- 读取失败
```

### 演练一次银行卡超时

点击页面的 **演练：银行卡超时**。按钮会问「我的全部钱包一共有多少钱？」，只给这次查询注入模拟超时。之前的默认钱包偏好继续生效于普通提问。

| 展开执行记录 | 看什么 |
| --- | --- |
| 第一次模型决策 | 客户明确问全部钱包，调用 `get_balances({scope:"all"})`。 |
| 工具 `get_balances` | `rows` 只有支付宝的 5000.00 元；`missing` 指出 `bank`（银行卡）超时；两者都在 `f1` 内。 |
| 第二次模型决策 | 看到缺口，直接提交 `{"replyTo":"f1","view":"incomplete"}`。 |
| 发布校验 | 依据 `f1` 分别说明已知金额、超时钱包和总额未知。即使模型强行请求求和，工具也会拒绝生成总额引用。 |

回到普通查询可以手动问「我的全部钱包一共有多少钱？」对照完整结果。接口调用方可以选传 `scenario: "bank_timeout"`，省略时读正常账本。

### 对照购买苹果手机的执行记录

在页面依次点击三条购物示例。每次只买一部相同的 iPhone，模拟售价都是 10,000 元。先看前两轮的预算差异，再对比后两轮的钱包差异。右侧「查看哪一轮」可以切换记录。

| 本轮钱包和预算 | 工具结论 | 页面结果 |
| --- | --- | --- |
| 银行卡，预算 5,000 元 | `over_budget`，手机售价超过预算 | 显示售价和预算，`card: null` |
| 银行卡，预算 20,000 元 | `ready`，预算和该钱包余额都能覆盖售价 | 显示购物预览卡，预填一部、10,000 元、银行卡 |
| 支付宝，预算 20,000 元 | `insufficient_balance`，支付宝只有 5,000 元 | 显示余额不足，`card: null` |

1. 展开第 2 步 `model`，看 `tool_calls` 中的 `check_phone_purchase`。模型从本轮问题取商品、钱包、预算。你也可以输入「用银行卡买一部苹果手机」，这时 `budget` 为 `null`。
2. 展开第 3 步 `tools`。后端从商品目录取售价，通过与余额查询共用的[账本](src/wallets.ts)读取本轮点名的钱包，在[购物工具](src/phone.ts)中算出 `decision`。预算是最多愿意花多少，卡片金额取商品售价。
3. 展开第 4 步 `model`。工具结果以 `role: "tool"` 回到模型。模型提交的 `{"replyTo":"f1"}` 引用本轮结果。
4. 展开第 5 步 `publish`。后端根据 `decision` 发布说明和 `card`。[前端](web/app.js)收到 `phone_purchase_preview` 才渲染卡片。展开「查看预填参数」可看到商品、数量、价格、币种和钱包。

本地预览只读模拟数据。SQLite 单独保存这组钱包的查询偏好。旧版偏好保存在原表，两个场景各自读取自己的数据。

## 把五个概念放回同一段代码

| 概念 | 在这个练习里具体指什么 | 代码入口 |
| --- | --- | --- |
| Agent | 把客户的话、记忆、工具说明交给模型。模型每一步可决定请求工具或提交结果 | [提示词](src/prompt.ts)、[模型接口](src/types.ts)、[真实模型适配器](src/models/live.ts) |
| Tool calling | 模型返回函数名和 JSON 参数。服务端校验并执行，将结果作为角色为 `tool` 的消息回传 | [工具注册与实现](src/tools.ts)、[returnToolResults](src/harness.ts) |
| Harness（运行框架） | 包住模型的一层后端代码，负责准备上下文、运行工具、限制步数、校验回复、记录经过 | [运行入口](src/graph.ts)、[执行与发布规则](src/harness.ts) |
| Loop（循环） | 同一条客户请求里可以调用模型多次。每轮模型都能看到追加的工具结果 | [runTurn 的 while 循环](src/graph.ts) |
| Graph（流程图） | 描述有哪些状态、各状态可以走向哪里。代码里的 `node` 类似前端 reducer 的状态；switch 实际驱动这些跳转 | [节点和跳转](src/graph.ts) |
| 记忆 | `messages` 和 `facts` 只属于本轮；默认钱包按用户写进 SQLite，跨请求、跨服务重启可用 | [本轮上下文](src/graph.ts)、[持久偏好](src/memory.ts) |

```mermaid
flowchart LR
  M[读取记忆] --> A[模型决策]
  A -->|tool_calls| T[后端执行工具]
  T -->|role=tool| A
  A -->|提交回复引用| P[发布校验]
  P -->|校验通过| D[返回客户]
  P -->|第一次被拒| A
  P -->|再次被拒| S[停止并记录原因]
  A -->|超过步数或模型异常| S
```

**Loop 和 Graph 怎么区分？** 图上 `model → tools → model` 是允许回到原点的一条路径。执行时，`while` 让程序沿着这条路径继续跑。没有工具调用时，它走另一条边去发布。你可以直接打开 [graph.ts](src/graph.ts)，从 `let node = 'memory'` 往下读。

## 沿「我的余额有多少」走一次

1. **从熟悉的前端开始。** [web/app.js](web/app.js) 用 `fetch('/api/turn')` POST 一个 `{question}`。[server.ts](server.ts) 验证请求，从服务端取固定教学用户 `local-learner`，调用 `runTurn({ model, memory }, userId, question)`。钱包工具在主进程内传对象，规格工具通过 stdio 调用独立 MCP 服务。选真实模型时另向模型服务发 HTTP 请求。
2. **组装模型实际看到的消息。** [graph.ts](src/graph.ts) 的 `memory` 节点查 SQLite，[prompt.ts](src/prompt.ts) 拼出行为说明、默认钱包、本轮客户原话。`model` 节点还传入 [toolSpecs](src/tools.ts)，也就是工具名、用途和参数结构。右侧展开「第 1 次模型决策」可以看到完整的 `input` 和 `output`。
3. **第一次模型调用，请求查账。** 离线模型输出的核心是 `tool_calls[0].function.name = "get_balances"` 和 `arguments = "{\"scope\":\"all\"}"`。协议里的 arguments 是 JSON **字符串**，这时查账尚未发生。[harness.ts](src/harness.ts) 负责派发，[tools.ts](src/tools.ts) 解码和校验参数，再从模拟账本取出两行。返回结果包含 `ref: "f1"`、钱包明细、来源和快照时间。
4. **把查询结果还给模型。** [harness.ts](src/harness.ts) 向消息数组追加 `{role: "tool", tool_call_id: "call_read", content: ...}`，然后回到 `model` 节点。这里有两个容易混淆的 ID：`call_read` 让模型知道“这是对哪次调用的回应”；`f1` 是后端本轮证据的编号，让下一项工具可以使用确切的查询结果。调用 ID 由模型提供，本轮证据编号由后端产生。
5. **第二次模型调用，请求求和。** 模型读到两行明细后，请求 `sum_balances({ref: "f1"})`。后端从本轮 `facts` 找回明细，按分用 `bigint` 求和并转回 2 位小数字符串，产生总额证据 `f2`。模型既不用算数，也不能传一个自称正确的金额给求和工具。
6. **第三次模型调用，提交结果。** 模型回复 `{"replyTo":"f2"}`。[publish](src/harness.ts) 确认引用指向本轮可发布结果，从同一条事实取钱包范围与金额，拼出「全部钱包的余额为 50000.00 元。」。引用无效时允许改写一次，最多调用模型 6 次。[server.ts](server.ts) 一次性返回 `{answer, card, status, steps, trace, memory}`，浏览器用它画客户回答与执行记录。

**观察点。** 点开第二次、第三次模型决策的 `input.messages`，找出相比上一步新加的两条消息：一条是模型请求调用工具的 `assistant` 消息，一条是后端回填的 `tool` 消息。这一对消息就是这次练习最值得动手看的部分。

## 让记忆失效一次，再定位原因

在项目目录另开终端，服务可以继续运行：

```sh
npm run eval:broken
npm run eval
npm test
```

第一条故意让离线模型忽略已读出的偏好，预期进程返回失败。七个场景中有六个通过，「记住偏好后再次查询」失败。第二条运行正常策略，预期 7/7。每个评测场景用独立的内存 SQLite，页面里的偏好不受影响。

从 [eval/run.ts](eval/run.ts) 看失败原因：期望传 `alipay`，实际传了 `all`。继续看 [demo.ts](src/models/demo.ts) 的 `ignoreMemory` 分支：偏好已经保存并读进上下文，选工具参数时却丢掉了它。这个例子说明即使工具正确求出 50,000 元，仍可能答错客户的问题。正常策略先取记忆中的 scope，再用本轮明确点名的钱包覆盖它。评测同时核对工具顺序、查询范围、持久偏好和最终金额。

`npm test` 检查运行框架，包括工具消息的调用 ID、双用户隔离、SQLite 关闭重开、引用拒绝、改写和循环预算。

### 用同一道题读懂正常和失败的经过

在项目目录逐条运行。两条命令都使用离线模型和独立的内存数据库，终端会显示准备偏好的那一轮以及正式提问的那一轮。

```sh
npm run eval -- --trace
npm run eval:broken -- --trace
```

`--` 把后面的参数传给评测程序，`--trace` 展开每道题已有的执行记录。找到「记住偏好后再次查询」，看同一句「我的余额有多少」。

| 观察顺序 | 正常策略 | 故意忽略偏好的策略 |
| --- | --- | --- |
| ① 记忆读到了什么 | 默认钱包 `alipay` | 同样是 `alipay` |
| ② 实际执行的第一次查询 | `get_balances` 收到 `{"scope":"alipay"}` | 收到 `{"scope":"all"}` |
| ③ 工具与发布 | 查账生成 `f1`，求和读取 `f1` 生成 `f2`，回复引用 `f2` | 两个引用也能正确衔接 |
| ④ 客户看到的回答 | 支付宝 5000.00 元 | 全部钱包 50000.00 元 |

两边的计算都对。第一处差异在第 ② 行，模型选择钱包时丢了已经读出的偏好。这也解释了为什么把“偏好是否已保存”和“工具实际查了谁”设为两项评测。每次新提问都会重新从 `f1` 编号。

## 接真实模型，练习提示词

1. 在项目根目录复制 `.env.example` 为 `.env.local`。选择支持 **Chat Completions 原生 function tools** 的服务，填入 `MODEL_MODE=live`、`MODEL_BASE_URL`（含 API 版本路径）、`MODEL_NAME`、`MODEL_API_KEY`。只需后端读取这些变量。
2. 重启 `npm run dev`。页顶会显示「真实模型 · 模拟账本」。[live.ts](src/models/live.ts) 将同样的 messages 和 tools 发给模型服务，接回 `tool_calls`；页面、工具、循环、数据库和发布校验都复用。
3. 运行 `npm run eval:live`，对配置的模型执行相同的七个场景，会产生模型请求。试着改 [prompt.ts](src/prompt.ts) 关于「当次指定钱包优先」的一句指令，再跑同一组场景看差异。真实模型的选择可能波动。`npm run eval` 固定使用离线模型，适合练运行流程；脚本模型的决策规则在 [demo.ts](src/models/demo.ts)，修改提示词不会教会它新行为。

## 和 GitHub 课程对照

[Agentic AI from Scratch](https://github.com/Ramakm/agentic-ai-from-scratch) 用 Python 把概念拆成单课。本 demo 用 TypeScript 把多个概念串进同一次用户操作。可以沿下面的顺序在两边对照。

| 想弄明白什么 | GitHub 对应课程 | 在本 demo 里怎么观察 |
| --- | --- | --- |
| 模型怎样使用工具 | [03.01 · Agent 循环](https://github.com/Ramakm/agentic-ai-from-scratch/blob/main/phases/03-the-agent-loop/01-the-agent-loop-in-120-lines/docs/en.md) | 问「我的余额有多少」。顺着 `get_balances → sum_balances → 发布` 看，找出每次工具结果进入下一次模型调用的位置。 |
| 旧偏好怎样影响下一次决策 | [04 阶段 · 记忆与上下文](https://github.com/Ramakm/agentic-ai-from-scratch/tree/main/phases/04-memory-and-context) | 先说「以后只看支付宝」，再明确问银行卡余额。对照读出的偏好和本次实际查询范围。 |
| 两个金额都算对了，为什么还有一道题失败 | [11.03 · 执行轨迹评测](https://github.com/Ramakm/agentic-ai-from-scratch/blob/main/phases/11-evaluation-and-observability/03-trajectory-evaluation/docs/en.md) | 运行上面的两条 `--trace` 命令，找出正常与失败两轮中最先分岔的步骤。 |
| 哪些操作应该停下来 | [03.03 · 停止条件](https://github.com/Ramakm/agentic-ai-from-scratch/blob/main/phases/03-the-agent-loop/03-stop-conditions-max-steps/docs/en.md) | 在 [运行测试](tests/runtime.test.ts) 中看模型一直要求查账、或一直提交无效引用时，分别由哪条规则结束本轮。 |

### 三个终端练习

在本目录逐条运行，无需启动购物网页。`npm run` 选择练习，脚本名后面的第一个 `--` 将余下的参数交给脚本。每次先写下预测，再读输出，最后只换一个输入。

| 练习 | 先猜什么 | 第一次运行 | 换个输入看哪里 |
| --- | --- | --- | --- |
| iPhone 检索（第 9～10 课） | 换一种说法还能找到芯片吗？ | `npm run lab:search -- 芯片` 对照字段与字频排名。 | `npm run lab:search -- 处理器` 只换词。保持这个词再运行 `npm run lab:search -- --ollama 处理器`，从本机嵌入模型取向量，核对第一条原文。 |
| MCP 规格服务（第 29～31 课） | 拿到工具菜单时，能看到芯片型号吗？ | `npm run lab:mcp -- --list` 启动客户端和子进程，列出工具后关闭。 | `npm run lab:mcp -- iphone-17 芯片` 增加一次工具调用。再把型号换成 iphone-8，看同名字段对应的原文与来源。 |
| 钱包故障定位（第 43 课） | 两版都读到支付宝偏好，首次不同会在哪一步？ | `npm run lab:trace -- 我的余额有多少` 用两份临时记忆重做同一题，分别评分。 | `npm run lab:trace -- 我的银行卡余额有多少` 明确指定钱包，观察两版的工具参数能否重新一致。 |

Ollama 练习默认读取本机服务和已下载的 nomic-embed-text。字频、MCP 与钱包对照都可以离线完成。规格服务只读取附带的两份材料，网页中的钱包工具仍由主应用直接调用。

## 三个架构练习

按表中的顺序做。每次先写下预测，把命令的实际输出留在本期笔记中，最后只改变一个条件。下面的命令从本目录运行。

| 顺序 | 第一次怎么跑 | 怎样改变输入，观察什么 |
| --- | --- | --- |
| 1 · 网页通过 MCP 查规格 | 在终端 A 执行 `MODEL_MODE=demo npm run dev`，打开打印的网址，点击「iPhone 17 用什么芯片？」。在右侧展开工具，寻找 tools/call 和实际回信。 | 点击「iPhone 17 今日售价是多少？」。同一个工具会说明资料缺项。也可以在同目录的终端 B 运行 `npm run lab:ask -- "iPhone 17 用什么芯片？"`，把引号内的问题换成售价再跑一次。这条命令与网页走同一接口。 |
| 2 · 比较三层失败 | `npm run lab:retry -- 429` 模拟限流后成功。先预测请求数，再数终端实际打印的发送记录。 | 将参数分别换成 `401`、`持续429`、`改写`、`银行卡超时`。前两项看 HTTP 请求，后两项看模型决策、工具与发布记录。 |
| 3 · 书包压缩后找回原文 | `npm run lab:backpack -- 1200 iphone-17/屏幕` 把两款手机的八条规格装进字符预算，打印交给离线回答脚本的输入。 | 保持编号，把 1200 改为 320，再找 6.27 英寸出现在哪次输入。改成 280，验证回读后空间不足时会停止。 |

网页规格查询使用服务实际公布的工具说明，把服务回执保存为本轮证据后发布。工具清单在本进程首次发现后复用，每次查资料都新开并关闭一条 stdio 连接。钱包偏好只在主应用内读取。重试和书包实验都可以单独在终端完成。架构练习借鉴了 [Learn Agent Architecture](https://github.com/hardness1020/learn-agent-architecture) 的错误恢复、上下文管理与 MCP 集成章节。

## 对照原项目

以下路径相对于 `ambre-agent` 仓库根目录。先掌握小项目再回看原实现：

| 想看什么 | 教学项目 | Ambre Agent |
| --- | --- | --- |
| 接收前端问题 | `server.ts` | `apps/server/http/routes/chat.ts` |
| Agent 工具循环与结果回填 | `src/graph.ts`、`src/harness.ts` | `modules/brain/dialogue/responder.ts` 的 `runAgent` |
| 查持仓、按引用计算 | `src/tools.ts` | `modules/brain/dialogue/tools/run.ts` 的 `getHoldings` 分支、`modules/brain/dialogue/agent/index.ts` 的 `runCompute` |
| 每轮加载记忆 | `src/memory.ts`、`src/prompt.ts` | `modules/brain/dialogue/responder.ts` 中的 `activeBeliefs`、`residentSummary` |
| 发布前校验 | `src/harness.ts` 的 `publish` | `modules/brain/dialogue/publish/index.ts` 的 `composeAgent` |

教学版用固定账本、单个本地用户、SQLite、普通 JSON 响应和结构化回复引用，方便单步阅读。原项目有业务适配器、网关身份、正式记忆提交、流式对话协议及自由文本数字校验；本实验没有连接这些服务。

**第一个动手练习。** 给客户增加「哪个钱包余额更多」这一问。复用 `get_balances` 的两行明细，设计一个接收 `ref` 的只读工具，再在评测中断言它选中银行卡。先写出期望的工具消息，再改工具、模型指令和发布逻辑。这样可以从头走一遍添加 tool calling 能力需要触及的各层。
