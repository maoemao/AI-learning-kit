# 第 47 课笔记　过一个月再问「怎么解锁」，怎样证明据的是同一份资料？

准备两张资料卡，一张抄“iPhone 8，触控 ID，传感器在主屏幕按钮”，一张抄“iPhone 17，面容 ID”。各自贴上 Apple 来源。只抄“可以解锁”，以后既看不出两款机器的差异，也查不出抄错了哪一张。**可追溯**要求能从答案找到那一条原文；**可重建**要求别人拿同一批输入还能重新做出这些卡。

一条稳定的证据编号适合指路。要知道几个月后那一页是否已经改过，还应保留所用快照或版本，必要时比较内容指纹。来源网址可以让人追查出处，本身无法冻结网页昨天的内容。

## 读懂本课的实验

在 `agent_learning` 目录运行。

```sh
npm run specs
```

这条命令列出本地两份规格卡。挑“解锁”一项，抄下两条证据编号和各自来源，互换型号再读一遍，看看会造成怎样的错误归属。它读的是随仓库交付的资料，运行时没有去抓取 Apple 页面。

## 换你判断

两张卡片写着同一个字段名“解锁”，可以只交付一条不带型号的引用吗？

<details><summary>参考答案</summary>

不能据此辨认对应哪部手机。保留型号、字段、原文与相应来源，接手的人才能分别核对。

</details>

<details><summary>扩展阅读</summary>

### 四份文件，怎么交付出 66 个片段？

旧清单逐个核对 `button.md`、`dialog.md`、`input.md`、`select.md`。历史输出四行末尾都是「匹配」，说明四个源文件的内容指纹和交付清单一致。建库报告另记 66 个片段：一份原文按章节拆成多张卡，所以两个数可以同时成立。

接手的人可以先对指纹，再数片段，最后抽一个 ID 回到原文。这样出了差异，就知道要从源文件、切块还是引用开始找。

</details>

**代码与材料**　[src/specs.ts](../agent_learning/src/specs.ts) · [materials/iphone-8.json](../agent_learning/materials/iphone-8.json) · [materials/iphone-17.json](../agent_learning/materials/iphone-17.json)

[本课离线手册](../AI应用开发深入学习-50期离线手册.html#lesson-47)

[上一课](lesson-46-notes.md) · [总目录](learning-notes.md) · [下一课](lesson-48-notes.md)
