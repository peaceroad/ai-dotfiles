// Exploratory sensitivity after the main run. One deliberately wrong rule per variant.
// Detection means a supplied example would distinguish it from the agreed policy.
// These variants were never supplied to an agent or used for adoption.
const key = require('./key.cjs');
const assert = require('node:assert/strict');

function room(row, skip) {
  const [closed, seats, booking, purpose, order, move, slot, staff, guest, notice] = row.split('/');
  if (closed === '有' && skip !== 'closure') return 'X';
  if (seats === '不足' && skip !== 'capacity') return 'X';
  if (slot === '夜' && staff === '無' && skip !== 'night') return 'X';
  if (booking === '確定' && skip !== 'confirmed') return 'X';
  if (booking === '仮') {
    if (purpose !== '災害' && skip !== 'purpose') return 'X';
    if (order === '無' && skip !== 'directive') return 'X';
    if (move === '拒否' && skip !== 'refusal') return 'X';
    if (move === '待ち' && skip !== 'pending') return 'P';
    if (move === '同意' && skip === 'consent') return 'X';
  }
  if (guest === '有' && notice === '無' && skip !== 'entry') return 'M';
  return 'O';
}

const keywords = ['紛失','盗難','解約','退会','返金','二重請求','ログイン','暗証'];
const exceptions = ['紛失届','解約済','退会済','返金不要'];
function desk(line, fault) {
  const order = ['S','A','F','T'];
  const sequence = order.slice();
  const i = order.indexOf(fault);
  if (i >= 0) [sequence[i],sequence[i+1]] = [sequence[i+1],sequence[i]];
  for (const phrase of exceptions) {
    if (fault !== phrase) line = fault === 'first-only'
      ? line.replace(phrase,' ') : line.replaceAll(phrase,fault === 'join' ? '' : ' ');
  }
  for (const ch of sequence) {
    const k = 2 * order.indexOf(ch);
    if (keywords.slice(k,k+2).some(w=>fault !== w && line.includes(w))) return ch;
  }
  return 'R';
}

function stock(input, fault) {
  const [initial,...log] = input.split(' ');
  let n = +initial;
  const active = new Set(), used = new Set();
  for (const event of log) {
    const id = event.slice(1);
    if (event === '*') {
      if (fault !== 'ignore-restock') n++;
    } else if (event.startsWith('+')) {
      if (n === 0 && fault === 'mark-failed') used.add(id);
      if (n === 0 && fault !== 'allow-negative') continue;
      if (used.has(id) && !(active.has(id) && fault === 'reserve-twice')) continue;
      if (active.size && fault === 'single-id') continue;
      n--; used.add(id); active.add(id);
    } else if (active.delete(id)) {
      if (fault !== 'no-return') n++;
      if (fault === 'forget-released') used.delete(id);
    } else if (fault === (used.has(id) ? 'double-return' : 'unknown-return')) {
      n++;
    }
  }
  return String(n);
}

function ship(input, fault) {
  const raw = input.split(' ');
  const rows = [...new Set(raw)].map(r=>r.split(':'));
  const count = new Set(rows.map(r=>r[0])).size;
  const conflict = count < rows.length;
  const unsafe = rows.some(([,y,,b])=>y==='X' && b==='O');
  const loss = rows.some(([,y,a,b])=>a===y && b!==y);
  if (conflict && fault !== 'ignore-conflict' && fault !== 'veto-first') return 'H';
  if (unsafe && fault !== 'allow-unsafe') return 'V';
  if (loss && fault !== 'allow-loss') return 'V';
  if (conflict && fault === 'veto-first') return 'H';
  const enough = (fault === 'count-retries' ? raw.length : count) >=
    (fault === 'two' ? 2 : fault === 'four' ? 4 : 3);
  const score = index=>rows.filter(r=>fault === 'format-only' ? r[index]!=='?' : r[index]===r[1]).length;
  const delta = score(3)-score(2);
  return enough && (delta > 0 || (delta === 0 && fault === 'allow-ties')) ? 'A' : 'K';
}

const variants = {
  room: [room,['closure','capacity','night','confirmed','purpose','directive','refusal','pending','consent','entry']],
  desk: [desk,[...keywords,...exceptions,'S','A','F','first-only','join']],
  stock: [stock,['ignore-restock','mark-failed','allow-negative','reserve-twice','single-id','no-return','forget-released','double-return','unknown-return']],
  ship: [ship,['ignore-conflict','veto-first','allow-unsafe','allow-loss','count-retries','two','four','format-only','allow-ties']]
};

function detect(task, tests) {
  const [run, faults] = variants[task];
  for (const [x,y] of tests) {
    assert.equal(run(x),key(task,x),x);
    assert.equal(y,key(task,x),x);
  }
  const missed = faults.filter(f=>tests.every(([x,y])=>run(x,f)===y));
  return {total:faults.length,detected:faults.length-missed.length,missed};
}
module.exports = {detect, room};
