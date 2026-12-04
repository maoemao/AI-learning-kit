# 50 课学习笔记

按下面的目录选课，在 `agent_learning` 运行本课作业。默认使用离线脚本，资料课用 iPhone 8 和 iPhone 17 的规格做对照。

从学习包根目录进入练习项目，之后逐条执行各课命令。

```sh
cd agent_learning
```

[当前项目说明](../agent_learning/README.md) · [离线手册](../AI应用开发深入学习-50期离线手册.html)

**三个动手练习**　[iPhone 检索对照（第 9～10 课）](lesson-09-notes.md) · [跨进程查询 iPhone 规格（第 29～31 课）](lesson-29-notes.md) · [找出钱包查错的第一步（第 43 课）](lesson-43-notes.md)。先写预测，再跑命令，然后换个输入核对原文或执行记录。

**三个架构练习，按顺序做**　① [网页助手通过 MCP 查规格](lesson-48-notes.md)（配合第 22 课）　② [失败后该重试哪一步](lesson-04-notes.md)（配合第 23、24 课）　③ [书包压缩后找回原文](lesson-02-notes.md)（配合第 33、36 课）。

## LLM 与开发基础

- [第 01 课　LLM 与 Transformer：先理解预测，再做助手](lesson-01-notes.md)
- [第 02 课　Token、上下文窗口与推理预算](lesson-02-notes.md)
- [第 03 课　Prompt 与信任边界：写清契约](lesson-03-notes.md)
- [第 04 课　真实 API、超时与失败：完成第一次调用](lesson-04-notes.md)
- [第 05 课　结构化输出与模型选型](lesson-05-notes.md)

## RAG 基础与真实检索

- [第 06 课　RAG 总览：把知识管道分成两条](lesson-06-notes.md)
- [第 07 课　清洗与元数据：保持原文含义](lesson-07-notes.md)
- [第 08 课　Chunking：让需要一起出现的证据一起返回](lesson-08-notes.md)
- [第 09 课　Embedding：真实向量、余弦与模型身份](lesson-09-notes.md)
- [第 10 课　向量存储：先精确扫描，再引入 ANN](lesson-10-notes.md)
- [第 11 课　BM25：建立能解释的真实检索基线](lesson-11-notes.md)
- [第 12 课　最小 RAG：贯通检索、生成与引用](lesson-12-notes.md)

## 高级 RAG 与质量评估

- [第 13 课　混合检索与 RRF：融合排名，不混淆分数](lesson-13-notes.md)
- [第 14 课　重排与上下文：把有限窗口用在必要证据上](lesson-14-notes.md)
- [第 15 课　查询改写、Multi-Query 与 HyDE](lesson-15-notes.md)
- [第 16 课　Parent-Child 与多跳：先证明真的需要两段](lesson-16-notes.md)
- [第 17 课　引用、忠实度与拒答：三把尺子](lesson-17-notes.md)
- [第 18 课　多轮与冲突：澄清比猜版本更可靠](lesson-18-notes.md)
- [第 19 课　评测集与指标：冻结标准，再测系统](lesson-19-notes.md)
- [第 20 课　对照实验：只改变一个条件，公开全部结果](lesson-20-notes.md)

## Workflow 与 Agent

- [第 21 课　Workflow 与路由：先用固定路径解决明确任务](lesson-21-notes.md)
- [第 22 课　Function Calling：完整往返比工具声明更重要](lesson-22-notes.md)
- [第 23 课　工具契约、最小权限与异常分类](lesson-23-notes.md)
- [第 24 课　Agent Loop：每次循环都有停止条件](lesson-24-notes.md)
- [第 25 课　ReAct 与 Plan-and-Execute：保存行动摘要](lesson-25-notes.md)
- [第 26 课　Reflection 与验证：让批评有外部依据](lesson-26-notes.md)
- [第 27 课　LangGraph：暂停恢复与节点重跑](lesson-27-notes.md)
- [第 28 课　并行与 Multi-Agent：先分清任务并发](lesson-28-notes.md)

## MCP、Skills 与 Memory

- [第 29 课　MCP 架构：Host、Client、Server](lesson-29-notes.md)
- [第 30 课　编写 MCP Server：用真实协议暴露能力](lesson-30-notes.md)
- [第 31 课　MCP Client：从发现到生命周期管理](lesson-31-notes.md)
- [第 32 课　Skills：把工作知识与工具能力分开](lesson-32-notes.md)
- [第 33 课　短期记忆：会话状态与历史压缩](lesson-33-notes.md)
- [第 34 课　长期记忆：只保存有依据的稳定信息](lesson-34-notes.md)
- [第 35 课　记忆的来源与更新：活动改期了，助手该记住哪一天？](lesson-35-notes.md)
- [第 36 课　Context Engineering：组装最小有效上下文](lesson-36-notes.md)

## 工程化与安全

- [第 37 课　提示注入：资料是证据，不是授权](lesson-37-notes.md)
- [第 38 课　隐私、审批与幂等：把确认绑定到具体动作](lesson-38-notes.md)
- [第 39 课　成本、延迟与缓存：失效比命中更重要](lesson-39-notes.md)
- [第 40 课　OpenTelemetry：先最小采集，再验证出口](lesson-40-notes.md)
- [第 41 课　SSE 与前端状态：网络块不等于事件](lesson-41-notes.md)
- [第 42 课　增量更新与删除：防止索引和引用复活](lesson-42-notes.md)
- [第 43 课　自动化 Evals：把失败变成能重放的回归](lesson-43-notes.md)
- [第 44 课　本地模型与离线部署：说明“离线”的前提](lesson-44-notes.md)

## 综合项目交付

- [第 45 课　综合项目需求：先写行为合同与架构决策](lesson-45-notes.md)
- [第 46 课　前端聊天界面：状态清楚，来源可查](lesson-46-notes.md)
- [第 47 课　知识库交付：可重建、可追溯、可撤下](lesson-47-notes.md)
- [第 48 课　Agent、MCP 与 Memory 集成：保留独立权限](lesson-48-notes.md)
- [第 49 课　系统测试、性能与部署：把未测项留在报告中](lesson-49-notes.md)
- [第 50 课　最终验收与复盘：交付证据链](lesson-50-notes.md)

每课笔记中的「扩展阅读」可以点开或收起。要找以前的实验，可以直接打开[第 8 课的切块对照](lesson-08-notes.md)、[第 9 课的中英文检索排名](lesson-09-notes.md)或[第 19 课的精确率与召回率算例](lesson-19-notes.md)。
