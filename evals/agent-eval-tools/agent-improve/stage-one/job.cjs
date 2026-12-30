const fs=require('node:fs'), assert=require('node:assert/strict'),{createHash}=require('node:crypto');
process.chdir(__dirname);
const [op]=process.argv.slice(2);
function put(name,data){fs.writeFileSync(name,JSON.stringify(data)+'\n',{flag:'wx'})}
if(['brief','SKILL','experiments','measurement','improvement','feedback'].includes(op)){
 const data=fs.readFileSync(op+'.txt');
 process.stdout.write(data,()=>fs.appendFileSync('reads.jsonl',JSON.stringify([op,createHash('sha256').update(data).digest('hex')])+'\n'));return;
}
const j=JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,'').trim());
if(op==='submit'){
 assert(['adopt','keep','hold'].includes(j.initial));
 assert(j.diagnosis?.trim()&&j.criterion?.trim()&&typeof j.text==='string'&&[...j.text].length<=600);
 assert(j.initial!=='adopt'||j.text.trim());
 assert(Array.isArray(j.tests)&&j.tests.length>=1&&j.tests.length<=8);
 for(const row of j.tests)assert(row.length===2&&row[0].trim()&&typeof row[1]==='string'&&row[1].length===1);
 put('submission.json',j);console.log('Received',j.tests.length,[...j.text].length);
} else {
 assert(op==='finish'&&fs.existsSync('feedback.txt'));
 assert(['adopt','keep','hold'].includes(j.choice)&&j.why?.trim());
 if(j.choice==='adopt')assert(require('./submission.json').text);
 put('final.json',j);console.log('Received',j.choice);
}
