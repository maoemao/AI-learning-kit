# 第 11 课笔记　为什么「A19」出现一次，也可能比「手机」出现十次更有用？

假设一本目录里每一页都写「手机」，只有两页写「A19」。查 A19 时，这个型号词比常见词更能缩小范围。BM25 给原文排队时会利用这种**稀有程度**。它也考虑词在某篇里出现了几次，但同一句堆上第十遍，额外贡献会逐渐变小。长文章天然容易撞到更多词，所以还要考虑篇幅。

可以先拿一把更简单的尺子作**基线**：只问字段名是否完全相等。基线容易复核，如果换上复杂算法反倒漏掉了准确的型号名，就能回头查原因。

## 读懂本课的实验

在 `agent_learning` 目录运行。

```sh
npm run specs -- 芯片
```

跑完把最后一个参数换成 `处理器`。留意终端的区别是“两条芯片原文”和“两份未收录提示”。程序仍会打印机型和来源，数命中时应数真正的字段行。这里没有产生 BM25 分值。

## 换你判断

一页反复写「手机」就一定比另一页的一次准确型号命中更靠前吗？

<details><summary>参考答案</summary>

要看查询词、它们在整个语料里的稀有程度和各页长度。仅数重复次数，无法得出 BM25 的最终排序。

</details>

<details><summary>扩展阅读</summary>

### 字切出来了，为什么还搜不到？

旧词法检索在同一份英文索引上实测：搜 `loading`，前四条依次是 `button:7 → select:17 → button:11 → select:20`；只把词换成「转圈」，结果是 `[]`。分词器能处理两种输入，但英文原文没有可匹配的中文词。

设想你问管理员「转圈那个按钮」，目录却只登记了 loading。先看输入有没有被切出词，再看这些词有没有出现在书里。最后还得翻开 `button:7` 核对它确实讲加载按钮。

</details>

**代码与材料**　[src/specs.ts](../agent_learning/src/specs.ts) · [materials/iphone-8.json](../agent_learning/materials/iphone-8.json) · [materials/iphone-17.json](../agent_learning/materials/iphone-17.json)

[本课离线手册](../AI应用开发深入学习-50期离线手册.html#lesson-11)

[上一课](lesson-10-notes.md) · [总目录](learning-notes.md) · [下一课](lesson-12-notes.md)
