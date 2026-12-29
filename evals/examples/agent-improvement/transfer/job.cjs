// Transport for one private packet. Never place audits or other jobs in this folder.
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const input = name => require('node:path').join(__dirname, name);
const save = (file, text) => fs.writeFileSync(input(file), text + '\n', { flag: 'wx' });
if (process.argv[2] === 'read') {
  const text = fs.readFileSync(input('brief.txt'), 'utf8');
  const digest = createHash('sha256').update(text).digest('hex');
  fs.appendFileSync(input('reads.txt'), digest + '\n');
  process.stdout.write(text);
} else if (process.argv[2] === 'submit') {
  const value = JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, '').trim());
  save('answer.json', JSON.stringify(value, null, 2));
  console.log('Received');
} else throw new Error('Use read or submit');
