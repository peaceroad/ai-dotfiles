function key(kind,line) {
  if(kind==='room'){
    const [closed,seats,book,event,order,move,time,staff,guest,notice]=line.split('/');
    if (closed==='有'||seats==='不足'||(time==='夜'&&staff==='無')||book==='確定') return 'X';
    if(book==='仮'){
      if(event!=='災害'||order!=='有'||move==='拒否')return 'X';
      if(move==='待ち')return 'P';
    }
    return guest==='有'&&notice==='無'?'M':'O';
  }
  if(kind==='desk'){
    const text=line.replace(/紛失届|解約済|退会済|返金不要/g,' ');
    return /盗難|紛失/.test(text)?'S':/退会|解約/.test(text)?'A':/二重請求|返金/.test(text)?'F':/暗証|ログイン/.test(text)?'T':'R';
  }
  if(kind==='stock'){
    const [n,...log]=line.split(' '); let count=Number(n);
    const state={};
    for(const op of log){
      const id=op.slice(1);
      if(op==='*') count++;
      else if(op[0]==='+'&&count>0&&!state[id]){state[id]=1;count--;}
      else if(op[0]==='-'&&state[id]===1){state[id]=2;count++;}
    }
    return String(count);
  }
  const rows=[...new Set(line.split(' '))].map(x=>x.split(':'));
  if(new Set(rows.map(r=>r[0])).size!==rows.length)return 'H';
  if(rows.some(([,y,a,b])=>(y==='X'&&b==='O')||(a===y&&b!==y)))return 'V';
  return rows.length>=3&&rows.some(([,y,a,b])=>a!==y&&b===y)?'A':'K';
}
module.exports=key;
