'use strict';
const $ = id => document.getElementById(id);
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const tones = ['#8ae2c5','#ffac9a','#bca9fa','#ffda58','#91cbfa','#ffaacd'];
const short = i => String(i+1).padStart(2,'0');
const demo = [
  '第一章　收件人是月亮','小纸片在邮筒边醒来。','身上只有一行铅笔字。','「请交给今晚的月亮。」','它叠好两只翅膀。','风，把它送上了天。',
  '第二章　云朵车站','一朵云递给它一张车票。','目的地那一栏写着「再高一点」。','它坐上最后一班晚霞。','山顶的灯火越来越小。','远方出现了银色的海。',
  '第三章　星星邮局','邮局的门只开了一条缝。','一颗星星探出头来。','「月亮今天请假，去哪里找它呢？」','纸片望向海面。','那里有一个圆圆的倒影。',
  '第四章　回信','它轻轻落到海面上。','月亮读完信，笑弯了腰。','「谢谢你陪我走了这么远。」','天亮之前，邮筒里多了一封信。','收件人是一张勇敢的小纸片。'
].join('\n');
const sample = {name:'月亮邮局.txt',rows:Paper.lines(demo),encoding:'UTF-8'};
const demos = Paper.split(sample,{count:3,smart:false,pattern:''}).map(p=>({name:p.file,rows:Paper.lines(p.read()),encoding:'UTF-8'}));
const mobile = matchMedia('(max-width:620px)');
let docs=[], current=0, merging=false, busy=false, importing=false, timer;
function pref(key,value) {
  try {
    if(value===undefined) return localStorage.getItem('paper.'+key);
    localStorage.setItem('paper.'+key,value);
  } catch { /* storage can be disabled in private windows */ }
}
function notice(message) {
  clearTimeout(timer);
  const el=$('toast');
  ($('modal').open ? $('modal') : document.body).append(el);
  el.textContent=message;
  el.hidden=false;
  timer=setTimeout(()=>el.hidden=true,3500);
}
function bounce(){
  $('mascot').classList.remove('jump');
  void $('mascot').offsetHeight;
  $('mascot').classList.add('jump');
}
$('mascot').onclick=()=>{bounce();notice(['今天也要整整齐齐！','咔嚓！分身准备好了。','试试拖动份数滑块吧。'][Math.floor(Math.random()*3)])};
function theme(dark) {
  document.documentElement.classList.toggle('night',dark);
  $('theme').innerHTML=icon(dark?'sun':'moon');
  pref('dark',dark);
}
theme(pref('dark')==='true');
$('theme').onclick=()=>theme(!document.documentElement.classList.contains('night'));

const count = () => Math.max(1,Math.min(500,Math.floor(+$('count').value)||1));
const options = () => ({count:count(),smart:$('smart').checked,pattern:$('pattern').value,
  trim:$('trim').checked,blank:$('blank').checked,gap:$('gap').value,nl:$('nl').value});
const sources = () => docs.length ? docs : merging ? demos : [sample];
const outName = () => Paper.clean(Paper.stem($('output').value.trim()) || '合并文本')+'.txt';
function button(label, action, aria) {
  const b=document.createElement('button');
  b.textContent=label;
  b.onclick=action;
  if (aria) { b.title=aria; b.setAttribute('aria-label',aria); }
  return b;
}
function add(parent,tag,value) {
  const child=document.createElement(tag);
  child.textContent=value;
  parent.append(child);
  return child;
}
function queue() {
  $('queueBox').hidden=!docs.length;
  $('queue').replaceChildren();
  $('queued').textContent=docs.length+' 个文件';
  $('sort').hidden=!merging || docs.length<2;
  docs.forEach((doc,i)=>{
    const row=add($('queue'),'div','');
    row.className='item';
    row.setAttribute('aria-current',String(!merging && i===current));
    const select=button('',()=>{
      if(merging) return show(doc.name,doc.rows.join(''));
      current=i;
      render();
    });
    add(select,'strong',short(i)+'　'+doc.name);
    add(select,'small',doc.rows.length+' 行 · '+doc.encoding);
    row.append(select);
    if(merging) for(const direction of [-1,1]) {
      const j=i+direction;
      const move=button(direction<0?'↑':'↓',()=>{
        [docs[i],docs[j]]=[docs[j],docs[i]];
        render();
        $('queue').children[j].scrollIntoView({block:'nearest'});
      },(direction<0?'上移 ':'下移 ')+doc.name);
      move.disabled=!docs[j];
      row.append(move);
    }
    row.append(button('×',()=>{
      docs.splice(i,1);
      current=Math.max(0,Math.min(docs.length-1,current-(i<current?1:0)));
      render();
    },'移除 '+doc.name));
  });
}
function labels() {
  $('headline').textContent=mobile.matches || window.PaperAndroid ? (merging?'把文本合在一起':'分割 TXT 文件') : '把 TXT 拖到这里';
  $('subtitle').textContent=mobile.matches?'多选文件或粘贴文字':merging?'选择多个文件，按你想要的顺序拼接':'支持多选文件，也可以直接粘贴文字';
}
mobile.addEventListener('change',labels);
function render(){
  labels();
  queue();
  $('split').setAttribute('aria-pressed',String(!merging));
  $('merge').setAttribute('aria-pressed',String(merging));
  $('splitOpts').hidden=$('blankRow').hidden=merging;
  $('mergeOpts').hidden=!merging;
  $('setTitle').textContent=merging?'合并设置':'分割设置';
  $('badge').hidden=!!docs.length;
  preview();
}
function preview() {
  const opts=options(), files=sources(), doc=files[current]||files[0];
  const max=Math.max(20,opts.count);
  $('slider').max=max;
  $('slider').value=opts.count;
  $('slider').style.setProperty('--progress',(opts.count-1)/(max-1)*100+'%');
  $('limit').textContent=max+' 份';
  $('minus').disabled=opts.count<=1;
  $('plus').disabled=opts.count>=500;
  const parts=merging ? files.map(f=>({file:f.name,start:0,end:f.rows.length,read:()=>f.rows.join('')})) : Paper.split(doc,opts);
  const total=merging ? files.length : files.reduce((sum,f)=>sum+Math.min(f.rows.length,opts.count),0);
  const tooMany=!merging && total>2000;
  $('filename').textContent=merging?outName():doc.name;
  $('meta').textContent=merging?files.length+' 个文件':doc.rows.length.toLocaleString()+' 行 · '+doc.encoding;
  $('pieces').replaceChildren();
  $('ribbon').replaceChildren();
  $('summary').textContent=tooMany?'超过 2,000 份，请减少份数或文件。':merging?'从上到下依次拼接，点击文件查看内容':
    (opts.count>parts.length?'行数不足，已调整为 ':'将分成 ')+parts.length+' 份 · 点击色块或文件预览';
  parts.forEach((p,i)=>{
    const tone=tones[i%tones.length], n=p.end-p.start;
    const read=()=>show(p.file,p.read());
    const tab=button(short(i),read,p.file+' · '+n+' 行');
    tab.style.flex=n+' 0 0px';
    tab.style.setProperty('--tone',tone);
    $('ribbon').append(tab);
    const row=add($('pieces'),'div','');
    row.className='entry';
    row.style.setProperty('--tone',tone);
    const name=button('',read,p.file);
    add(name,'i',short(i));
    add(name,'span',p.file);
    add(name,'small',merging?n+' 行':(p.start+1)+'–'+p.end+' 行');
    const one=button('',()=>saveText(p.file,p.read()),'保存 '+p.file);
    one.innerHTML=icon('save');
    row.append(name,one);
  });
  $('go').disabled=busy || importing || tooMany || (merging && files.length<2);
  const label=busy?'正在导出…':importing?'正在读取…':tooMany?'请减少份数':merging?
    (files.length<2?'请再添加一个文件':'合并并保存 TXT'):'分割并保存 ZIP · '+total+' 份';
  $('go').innerHTML=icon(merging?'join':'cut')+'<span>'+label+'</span>'+icon('arrow');
}
function setCount(n) {
  $('count').value=n;
  $('count').value=count();
  pref('count',count());
  preview();
}
$('minus').onclick=()=>setCount(count()-1);
$('plus').onclick=()=>setCount(count()+1);
$('slider').oninput=e=>setCount(e.target.value);
$('count').oninput=preview;
$('count').onchange=()=>setCount(count());
$('count').value=Number(pref('count'))||4;
$('smart').checked=pref('smart')!=='false';
$('smart').onchange=()=>{pref('smart',$('smart').checked);preview()};
for(const id of ['trim','blank','pattern','output','nl','gap']) $(id).oninput=preview;
$('reset').onclick=()=>{
  for(const id of ['trim','blank']) $(id).checked=false;
  $('smart').checked=true;
  pref('smart',true);
  $('pattern').value=$('output').value='';
  $('nl').value='keep';
  $('gap').value='none';
  setCount(4);
};
$('split').onclick=()=>{merging=false;current=0;render()};
$('merge').onclick=()=>{merging=true;current=0;render()};
$('sort').onclick=()=>{
  const rank=f=>Number(f.name.match(/(\d+)\D*$/)?.[1]??Infinity);
  docs.sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,'zh',{numeric:true}));
  render();
};
$('clear').onclick=()=>{docs=[];current=0;render()};

function openDialog(title,panel) {
  for(const id of ['reader','guide','editor']) $(id).hidden=id!==panel;
  $('modalTitle').textContent=title;
  $('modal').showModal();
}
$('close').onclick=()=>$('modal').close();
$('helpBtn').onclick=()=>openDialog('工坊指南','guide');
$('paste').onclick=()=>{openDialog('粘贴文字','editor');$('inputText').focus()};
function show(name,text) {
  const limit=4000;
  $('snippet').textContent=text.length>limit?text.slice(0,2000)+'\n\n… 中间内容已折叠 …\n\n'+text.slice(-2000):text;
  $('readMeta').textContent=Paper.lines(text).length.toLocaleString()+' 行 · UTF-8';
  $('saveOne').onclick=()=>saveText(name,text);
  openDialog(name,'reader');
  $('snippet').scrollTop=0;
}
const capacity=20*1024*1024;
async function loadFiles(files, paste=false) {
  if(importing) return;
  importing=true;
  preview();
  try {
    let size=docs.reduce((s,d)=>s+d.size,0), rows=docs.reduce((s,d)=>s+d.rows.length,0);
    if(docs.length+files.length>50) throw Error('一次最多添加 50 个文件');
    const added=[];
    for(const file of files) {
      if(!/\.txt$/i.test(file.name)) throw Error('请选择 .txt 文件');
      size+=file.size;
      if(size>capacity) throw Error('文件合计超过 20 MB，请分批导入');
      const data=Paper.decode(new Uint8Array(await file.arrayBuffer()));
      const lines=Paper.lines(data.text);
      if(!lines.length) throw Error(file.name+' 是空文件，请重新选择');
      rows+=lines.length;
      if(rows>1000000) throw Error('累计超过 100 万行，请分批导入');
      added.push({name:file.name,rows:lines,encoding:data.encoding,size:file.size});
    }
    docs.push(...added);
    if(paste) {
      $('modal').close();
      $('inputText').value=$('pastedName').value='';
    }
    bounce();
  } catch (e) { notice('未添加本批文件：'+e.message); }
  finally { importing=false;render(); }
}
$('insert').onclick=()=>loadFiles([new File([$('inputText').value],Paper.clean(Paper.stem($('pastedName').value)||'粘贴文本')+'.txt')],true);
$('choose').onclick=()=>$('picker').click();
$('picker').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length) loadFiles(files)};
window.ondragover=e=>{e.preventDefault();$('drop').classList.add('drag')};
window.ondragleave=e=>{if(!e.relatedTarget) $('drop').classList.remove('drag')};
window.ondrop=e=>{
  e.preventDefault();
  $('drop').classList.remove('drag');
  if(e.dataTransfer.files.length && !$('modal').open) loadFiles(Array.from(e.dataTransfer.files));
};

function saveText(name,text) {
  return save(Paper.clean(Paper.stem(name))+'.txt',()=>new Blob([text],{type:'text/plain;charset=utf-8'}));
}
window.saved=(message)=>{
  busy=false;
  preview();
  notice(message);
};
async function save(name,makeBlob) {
  if(busy) return notice('请先完成上次保存');
  busy=true;
  preview();
  try {
    const blob=makeBlob();
    if(window.PaperAndroid) {
      if(!PaperAndroid.begin(name)) throw Error('无法创建临时文件');
      for(let offset=0;offset<blob.size;offset+=24576) {
        const bytes=new Uint8Array(await blob.slice(offset,offset+24576).arrayBuffer());
        if(!PaperAndroid.append(btoa(String.fromCharCode(...bytes)))) throw Error('保存失败，请检查可用空间');
      }
      PaperAndroid.finish();
    } else {
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download=name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      window.saved('已发起下载 · '+name);
    }
    bounce();
  } catch (e) {
    window.PaperAndroid?.cancel();
    window.saved(e.message||'导出失败，请减少文件大小');
  }
}
$('go').onclick=()=>{
  const files=sources().slice(), opts=options();
  if(merging) return saveText(outName(),Paper.merge(files,opts));
  const base=files.length===1?Paper.clean(Paper.stem(files[0].name)):'批量分割';
  save(base+'_split.zip',()=>Paper.archive(files,opts));
};
render();
