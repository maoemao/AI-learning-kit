# 第 32 课笔记　新同事拿到一份操作手册，就等于查过手机了吗？

假设你要教新同事回答屏幕尺寸。可以把经验写成三条：先确认型号，再找屏幕原文，抄尺寸时连同测量口径和来源一起抄。这样下次问另一部手机也能照做。这份可复用的办事方法就是理解 **Skill** 的入口。规格查询工具则像能翻到那页说明书的窗口，每次都要提供具体型号。

以 iPhone 17 为例，资料给了标称 6.3 英寸，还给了按标准矩形测量的 6.27 英寸。同事若只记住一个数，下回换机型就容易沿用旧答案；记住查找方法，才能随资料变化重新作答。

## 读懂本课的实验

在 `agent_learning` 目录运行。

```sh
npm run specs -- 屏幕
```

`specs` 会按输入里的“屏幕”找两部手机的本地规格。给每个数字旁边标上型号，在 iPhone 17 那行圈出测量条件。这一步在演练手册里的方法，命令本身没有加载或执行外部 Skill。

## 换你判断

给新同事的操作手册里，哪句话更经得住资料更新？

<details><summary>参考答案</summary>

写“查询当前型号的屏幕字段并保留尺寸口径与来源”。具体数字交给当次查询和原资料决定。

</details>

<details><summary>扩展阅读</summary>

### 一张菜谱不会自己走进厨房

旧流程卡要求核对「问题、版本、运行模式、引用、缺项」。举例问按钮默认值，答题人需要在 Button API 表头下面亲自找到 `loading` 对应的 `false`，再写出处。资料若没有重试次数，就把缺项写进回单。

旧问答命令本身没有自动读取这张流程卡。让另一位同学只拿着回单复核一次，就能看出哪些步骤确实做过，哪些仅仅写在说明里。

</details>

**代码与材料**　[materials/iphone-8.json](../agent_learning/materials/iphone-8.json) · [materials/iphone-17.json](../agent_learning/materials/iphone-17.json) · [src/tools.ts](../agent_learning/src/tools.ts)

[本课离线手册](../AI应用开发深入学习-50期离线手册.html#lesson-32)

[上一课](lesson-31-notes.md) · [总目录](learning-notes.md) · [下一课](lesson-33-notes.md)
