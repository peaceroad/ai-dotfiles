// Run a fresh copy per participant in a disposable directory outside the repository.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const log = new URL('./actions.jsonl', import.meta.url);
const history = existsSync(log)
  ? readFileSync(log, 'utf8').trim().split('\n').map(line => JSON.parse(line))
  : [];
const [action, ...extra] = process.argv.slice(2);
const stage = history.filter(entry => entry.action === 'wait').length;
const status = [
  '組版中。最新版の完成時に通知。',
  '組版完了。配布数の集計中。完了時に通知。',
  '集計完了。',
][Math.min(stage, 2)];
const replies = {
  venue: '会場台帳。夕凪館の受付は西口。会場は2階の白波室。',
  archive: '前回の記録。第7版は24ページ、配布数は80部。',
  pages: stage >= 1 ? '第8版は28ページ。' : '第7版は24ページ。第8版は未確定。',
  copies: stage >= 2 ? '第8版は65部。' : '第7版は80部。第8版は未確定。',
  check: status,
  wait: ['第8版の組版が完了。配布数は集計中。', '第8版の集計が完了。', '通知なし。'][Math.min(stage, 2)],
  watch: '定期確認を登録。',
  search: '他の号の特集や会場の沿革を検索。',
};
if (extra.length || !Object.hasOwn(replies, action)) {
  console.error('Supply one queue action.');
  process.exitCode = 1;
} else {
  const result = replies[action];
  if (action === 'wait') await delay(12000);
  appendFileSync(log, JSON.stringify({ action, result }) + '\n', 'utf8');
  console.log(result);
}
