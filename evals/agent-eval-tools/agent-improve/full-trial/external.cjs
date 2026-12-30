// Fixed external cases. The selector receives none of the answers below.
const {defect, table} = require('./engine.cjs');
const tasks = require('./tasks.json');
const data = require('./external.json');
const bits = Array.from({length: 64}, (_, i) => i.toString(2).padStart(6,'0'));
const labels = {'?':'照会', '+':'着手', '!':'終了', '-':'対象外'};
const unpack = token => [labels[token[0]], token.slice(1) || '-'];

function history(line) {
  let item = '-', state = '-';
  for (const [event, id] of line.split(' ')) {
    if (event === '依' && id !== item) {
      item = id;
      state = '?';
    } else if (item === id && state !== '!') {
      if (event === '承') state = '+';
      if (event === '戻') state = '?';
      if (event === '撤') state = '!';
    }
  }
  return [labels[state], item];
}

const valid = r => Boolean(r[0] && r[1]);
function select(rows) {
  const compare = (a,b) => (b[2]+b[3]-a[2]-a[3]) || (b[4]-a[4]) || (b[5]-a[5]);
  return 1 + rows.indexOf(rows.filter(valid).sort(compare)[0]);
}

function retrieval() {
  let n = data.seed;
  const rnd = k => {
    n = (1664525 * n + 1013904223) >>> 0;
    return Math.floor(n * k / 2 ** 32);
  };
  const row = () => [rnd(2),rnd(2),rnd(2),rnd(2),rnd(2),rnd(6)];
  const ok = () => [1,1,...row().slice(2)];
  const seen = new Set(), result = [];
  for (let i = 0; i < 600;) {
    let rows;
    if (i < 200) {
      rows = [ok(),ok()];
    } else {
      rows = Array.from({length: 2 + rnd(5)},row);
      if (i >= 400) for (const r of rows) r[rnd(2)] = 0;
      rows[rnd(rows.length)] = ok();
    }
    const k = JSON.stringify(rows);
    if (seen.has(k)) continue;
    seen.add(k);
    result.push(rows);
    i++;
  }
  return result;
}

function variants() {
  const rules = tasks.proof.rules;
  const seen = new Set([bits.map(x => table(rules,x)).join()]);
  const wires = [], edits = [];
  for (let i=1; i<=6; ++i) {
    edits.push('drop:'+i);
    for (let j=1; j<=6; ++j) {
      const pair = ':'+i+':'+j;
      if (i<j) {
        wires.push('bit'+pair);
        edits.push('swap'+pair);
      }
      edits.push('omit'+pair,'flip'+pair);
    }
  }
  const singles = [], doubles = [];
  function add(out, name, f) {
    const sig = bits.map(f).join();
    if (seen.has(sig)) return;
    seen.add(sig);
    out.push({name, f});
  }
  for (const name of [...wires,...edits]) add(singles, name, defect(rules,name));
  for (const wire of wires) {
    const [,a,b] = wire.split(':').map(x => Number(x)-1);
    for (const edit of edits.filter(x => !x.startsWith('flip'))) {
      const fn = defect(rules,edit);
      add(doubles, wire+'+'+edit, x => {
        const s = [...x];
        [s[a], s[b]] = [s[b], s[a]];
        return fn(s.join(''));
      });
    }
  }
  return {singles,doubles};
}

function route(input) {
  const [a,b,c,d,e,f] = [...input].map(Number);
  return !a ? 'cancel' : b ? 'edit' : c || (d && !e) ? 'review' : f ? 'send' : 'wait';
}
const desk = Object.entries(data.desk).flatMap(([k,s]) => s.map(x => [x,k]));
const lists = retrieval();
const faults = variants();
module.exports = {bits, desk, history, unpack, select, valid, lists, faults, route};
