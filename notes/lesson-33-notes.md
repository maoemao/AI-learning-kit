# 第 33 课笔记　压缩过的聊天，还能凭编号找回哪句话？

记食堂菜谱，你可以把整页抄在便签上，也可以写“午餐簿第 17 页”。后一种省地方，但真要回答“用了几克盐”，还得翻回那一页。对话里近期直接携带的消息就像手边的便签，证据编号则像页码。摘要能帮你回忆话题，精确作答常要重新读原句。

本项目里还有另一种保存方式：SQLite 记下用户明确选择的钱包。新的提问会重新建立消息与事实表；偏好可以跨轮读取。分辨这两件事的小窍门是问：关掉本次对话之后，我凭什么能再找回它？

## 先猜结果

把号码牌和原文分开。猜若包里只剩号码牌，屏幕和今日售价这两道题能找回的内容有什么不同。

在学习包根目录运行下面这行，进入练习项目。终端已经在 `agent_learning` 里时，可以直接运行下一条。

```sh
cd agent_learning
```

`npm run` 选择练习脚本，第一个 `--` 后面是交给练习的输入。

### 再跑命令 · 给八张卡留足空间

```sh
npm run lab:backpack -- 1200 iphone-17/屏幕
```

先看 1200 的单位。它给这一轮 1200 个字符的容量。八条编号、正文和出处合计随规则与问题占 665 个字符。在第一次打印的输入里就能圈出 6.27，因此回读次数为 0。

### 换个输入看变化 · 缩小书包，沿编号取回原句

```sh
npm run lab:backpack -- 320 iphone-17/屏幕
```

这次先找到占 283 个字符的第一包。屏幕编号后没有正文，脚本便打开对应的本地资料，优先把它放回第二包。第二包占 281 个字符，里面同时出现 6.27、矩形测量条件和来源。两次装的是不同组合，长度可以变小。

### 换个输入看变化 · 试一张从未入库的卡

```sh
npm run lab:backpack -- 320 iphone-17/今日售价
```

把追问指向另一字段。检查第一包的编号列表：两部手机共八条规格，没有一个售价编号可以用来回读。此时就算书包还有空位，也只能报告资料无法确认。

### 回到本课作业

```sh
npm run eval -- --trace
```

书包输出中先圈出“随包原文”或编号，再找有没有另一次读取。最后从查账轨迹的 `memory` 节点看本轮开头装入了什么。这样可以分别指认本轮证据和跨轮偏好。

## 换你判断

有人把“上次讨论过 iPhone 的价格”压成一句摘要，却没留下带价格的来源。还能依据这句话报今日售价吗？

<details><summary>参考答案</summary>

只能说明讨论过这个主题。要报价格得找回记录了相应型号、时间和价格的可靠原文，当前规格库没有这项数据。

</details>

[labs/backpack.ts](../agent_learning/labs/backpack.ts) · [src/spec-materials.ts](../agent_learning/src/spec-materials.ts) · [materials/iphone-17.json](../agent_learning/materials/iphone-17.json) · [原仓库对应章节](https://github.com/hardness1020/learn-agent-architecture/tree/main/sections/08-context-management)

<details><summary>扩展阅读</summary>

### 交班时，别把「待确认」压缩成「已确认」

用旧图恢复练习写两张交班卡。暂停前填「读者问 loading 默认值；版本待确认；证据编号为空」。恢复后改成「版本已确认 2.11.8；默认值待查；证据编号仍为空」。

如果摘要自己填上一个片段编号，就等于替下一班伪造了一次查询。历史练习里的短摘要是人手写的；暂停恢复由程序执行，两者可以分别检查。

</details>

**代码与材料**　[src/graph.ts](../agent_learning/src/graph.ts) · [src/prompt.ts](../agent_learning/src/prompt.ts) · [src/memory.ts](../agent_learning/src/memory.ts)

[本课离线手册](../AI应用开发深入学习-50期离线手册.html#lesson-33)

[上一课](lesson-32-notes.md) · [总目录](learning-notes.md) · [下一课](lesson-34-notes.md)
