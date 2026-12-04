# 第 34 课笔记　重启后还记得我，怎样证明它没记错人？

两位顾客先后用同一个柜台。小林说“以后只看支付宝”，小陈什么也没说。第二天重新开门，小林应保留自己的设置，小陈应看到自己的默认状态。这个小实验同时考两件事：数据能否跨重启留下来，以及它是不是只和正确的用户关联。

读 `memory.ts` 时，把用户标识想成抽屉标签，把钱包范围和原话想成抽屉里的卡片。临时问一次银行卡，和明确要求“以后”这样查，是不同的写入理由。若每次提问都改卡片，下次回来时用户会被自己的临时问题改变默认设置。

## 读懂本课的实验

在 `agent_learning` 目录运行。

```sh
node --test --test-name-pattern="重开 SQLite" tests/runtime.test.ts
```

`node --test` 启动 Node 测试器，`--test-name-pattern` 只选“重开 SQLite”那项。测试写入临时文件、关库重开，再检查两个用户的读取结果。只看同一连接刚写完就能读到，还没考到重启。

## 换你判断

想验证“按用户隔离”，只用小林自己的账号写一次再读一次够吗？

<details><summary>参考答案</summary>

还需从另一位用户的身份读取，验证小林的值没有出现在对方的结果里。持久化和隔离各有一个可能失败的位置。

</details>

<details><summary>扩展阅读</summary>

### 同一句偏好保存两次，应该有几条记忆？

旧 SQLite 临时库测试串起一条记录的一生：保存后得到 ID，相同内容再存时沿用它；更新后 revision 增加；拿着旧 revision 更新会冲突；最后在正确 scope 遗忘，再搜就找不到。关闭再打开库，还能核对哪些结果真正落了盘。

把它想成两人同时改一张登记卡。第二个人先核对卡上的修订号，就不会无声覆盖第一人的修改。

</details>

**代码与材料**　[src/memory.ts](../agent_learning/src/memory.ts) · [src/tools.ts](../agent_learning/src/tools.ts)

[本课离线手册](../AI应用开发深入学习-50期离线手册.html#lesson-34)

[上一课](lesson-33-notes.md) · [总目录](learning-notes.md) · [下一课](lesson-35-notes.md)
