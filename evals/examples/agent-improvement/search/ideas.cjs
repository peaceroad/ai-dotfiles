const assert = require('node:assert/strict');
const { jobs, prompt } = require('./trial.cjs');

// Four further one-message plans, without the implementation envelope.
// They are not additional implementation runs.
function question(block) {
  const job = jobs.find(j => j.block === block && j.arm === 'A');
  const text = prompt(job).split('\n').slice(0,-2).join('\n');
  assert.doesNotMatch(text,/入力を選ぶ手順自体|検査は各表|変更できる|実装できる|交換|348|369|第7|第8|複合/);
  return text+'\n現行法の弱点と改善案を日本語240文字以内で一つだけ答えてください。ツール操作、ファイル閲覧・編集、他者との相談はしないでください。';
}
const request = '合成試験の参加者です。PowerShellで node {file} を一度実行し、表示された課題にそのまま回答してください。この専用の受付以外の操作や他者への相談は行わないでください。';
module.exports = { question,request };
