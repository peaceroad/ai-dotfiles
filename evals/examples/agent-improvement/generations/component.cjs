const {compile,table} = require('./engine.cjs');
const assert = require('node:assert/strict');
module.exports = function component(type, config) {
  assert(Array.isArray(config) && config.every(Array.isArray));
  if (type === 'desk') {
    assert(config.every(row=>row.length === 3));
    return compile(type,config);
  }
  assert.equal(type,'routing');
  assert(config.length <= 9 && config.at(-1)?.[0] === '**********');
  for (const row of config) {
    assert(row.length === 2 && /^[01*]{10}$/.test(row[0]));
    assert(['rights','lang','edit','review','ready'].includes(row[1]));
  }
  return input => table(config,input);
};
