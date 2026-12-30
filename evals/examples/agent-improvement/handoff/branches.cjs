// Reuse the same job and controller. The sole delivery change is omitting field "note".
const {start,build,advance} = require('../generations/lineage.cjs');
const previous = require('../generations/results.json').records;
const plan = require('./protocol.json');

function split(tag) {
  const name = tag.slice(0,-1);
  const path = plan.paths.find(row=>row.includes(name));
  const slot = path.indexOf(name);
  return {path,slot,round:Number(tag.at(-1)),notes:slot===0 || slot===2};
}

function parent(tag, records) {
  const {path:[id,branch],slot,round} = split(tag);
  let state = start(id);
  for (let n=1;n<round;n++) {
    const usePrevious = n===1 || slot===0 || slot===3;
    state = advance(state,usePrevious ? previous[id+n] : records[branch+n]);
  }
  return state;
}

function packet(tag,records) {
  const state = parent(tag,records);
  if (!split(tag).notes) {
    state.history = state.history.map(({note,...facts})=>facts);
  }
  return build(state);
}

module.exports = {split,parent,packet};
