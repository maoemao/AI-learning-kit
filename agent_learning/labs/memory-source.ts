import { DatabaseSync } from 'node:sqlite';

// 每次从同样的两条记忆开始。:memory: 只在本次进程内保存数据，便于比较不同输入。
function rehearse(event: string) {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('CREATE TABLE notes (source TEXT, topic TEXT, content TEXT, PRIMARY KEY (source, topic))');
    const save = db.prepare('INSERT INTO notes VALUES (?, ?, ?) ON CONFLICT(source, topic) DO UPDATE SET content = excluded.content');
    const list = db.prepare('SELECT source, topic, content FROM notes ORDER BY source, topic');
    const schedule = db.prepare("SELECT content FROM notes WHERE source = '学校通知' AND topic = '集合时间'");
    function showNotes(label: string) {
      console.log(label);
      for (const row of list.all()) console.log(`  [${row.source}] ${row.topic}：${row.content}`);
    }

    save.run('学校通知', '集合时间', '周六上午九点');
    save.run('自己填写', '出门提醒', '带水壶');
    showNotes('更新前');
    console.log('收到的情况：' + event);

    if (event === '改期') save.run('学校通知', '集合时间', '周日上午九点');
    if (event === '撤下') db.prepare('DELETE FROM notes WHERE source = ? AND topic = ?').run('学校通知', '集合时间');
    // 读取失败只表示这次无法核实；没有收到改期或撤下的证据。
    showNotes('更新后');
    const time = schedule.get()?.content;
    if (event === '读取失败') console.log(`集合时间待核实。上次通知写的是${time}。`);
    else if (time) console.log(`根据学校通知，集合时间是${time}。`);
    else console.log('学校已撤下这条通知，目前没有可确认的集合时间。');
  } finally {
    db.close();
  }
}

const [event = '改期', ...extra] = process.argv.slice(2);
if (extra.length || !['改期', '撤下', '读取失败'].includes(event)) {
  console.error('用法：npm run lab:memory -- 改期（也可选 撤下 或 读取失败）');
  process.exitCode = 1;
} else {
  rehearse(event);
}
