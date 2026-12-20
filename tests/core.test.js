const test = require('node:test');
const assert = require('node:assert/strict');
require('../web/core.js');
const {lines, plan, split, merge, decode, archive} = Paper;
const doc = (name, text) => ({name,rows:lines(text)});
const defaults = {count:3,smart:true,pattern:'',gap:'none',nl:'keep'};

test('exact coverage with smart and strict breaks', () => {
  for(let n=1;n<135;n++) {
    const rows = Array.from({length:n},(_,i)=>i%17===0?'第1章\n':i%7===0?'\r\n':'内容\r\n');
    for(let k=1;k<=n+1;k++) for(const smart of [true,false]) {
      const ranges=plan(rows,k,smart);
      assert.equal(ranges.length,Math.min(n,k));
      let next=0;
      for(const [a,b] of ranges) {
        assert.equal(a,next);
        assert.ok(b>a && b<=n);
        if(!smart) assert.ok(Math.abs(b-a-n/k)<1);
        next=b;
      }
      assert.equal(next,n);
    }
  }
});
test('chapter headings and naming',()=>{
  const source=doc('星.txt','一\n二\n三\n四\n五\n六\n第七章\n八\n九\n十');
  const parts=split(source,{...defaults,count:2,pattern:'{name}-第{n}卷-共{total}'});
  assert.equal(parts[0].end,6);
  for (const heading of ['第１２章','Chapter IV','## 新的一节']) {
    assert.equal(plan([...source.rows.slice(0,6),heading,...source.rows.slice(7)],2,true)[0][1],6);
  }
  assert.equal(parts[1].file,'星-第2卷-共2.txt');
  assert.equal(split(source,{...defaults,count:10})[0].file,'星_01.txt');
});
test('lossless split and restore, mixed newlines',()=>{
  for(const s of ['甲\r\n乙\n🚀\r尾','一行','a\n\n\n\n','\r\n\r\n尾\n','']) {
    const parts=split(doc('x',s),defaults);
    assert.equal(merge(parts.map(p=>doc(p.file,p.read())),defaults),s);
  }
});
test('UTF-8, UTF-16, GBK',()=>{
  for(const bytes of [[239,187,191,228,184,173],[255,254,45,78],[254,255,78,45],[214,208]])
    assert.equal(decode(Uint8Array.from(bytes)).text,'中');
  assert.throws(()=>decode(Uint8Array.of(0,0)));
});
test('cleanup, newline conversion and merge labels',()=>{
  const [part]=split(doc('x','\n甲\r\n\r\n'),{...defaults,count:1,trim:true,blank:true});
  assert.equal(part.read(),'甲\r\n\r\n');
  assert.equal(merge([doc('a','a\n'),doc('b','b')],{gap:'blank',nl:'crlf'}),'a\r\n\r\nb');
  assert.equal(merge([doc('a','话')],{gap:'label'}),'--- 来源: a ---\n话');
});
test('ZIP with Chinese names, CRC, duplicate names and report',async()=>{
  const data=await archive([doc('甲.txt','a\nb'),doc('甲.txt','丙\n丁')],defaults).arrayBuffer();
  const run=require('node:child_process').spawnSync('python',['-c',[
    'import io,sys,zipfile',
    'z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))',
    'assert z.testzip() is None and len(set(z.namelist()))==5',
    'assert z.read("甲 (1)/甲_2.txt").decode()=="丁"',
    'assert z.read("甲/甲_1.txt")==b"a\\n"',
    'assert len(z.read("split_report.csv").decode("utf-8-sig").splitlines())==5'
  ].join('\n')],{input:Buffer.from(data)});
  assert.equal(run.status,0,run.stderr?.toString());
});
