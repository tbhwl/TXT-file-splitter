// Pure text and ZIP functions shared by the browser, Android and Node tests.
(function (root) {
  'use strict';
  const utf8 = new TextEncoder();
  function decode(bytes) {
    const [a,b,c] = bytes;
    const bom = a === 255 && b === 254 ? 'utf-16le' : a === 254 && b === 255 ? 'utf-16be'
      : a === 239 && b === 187 && c === 191 ? 'utf-8' : '';
    for (const encoding of bom ? [bom] : ['utf-8','gb18030','big5']) {
      try {
        const text = new TextDecoder(encoding, {fatal:true}).decode(bytes);
        if (text.includes('\0')) break;
        return {text, encoding:encoding.toUpperCase() + (bom ? ' BOM' : '')};
      } catch { /* Try the next supported input encoding. */ }
    }
    throw Error('无法识别文本，请先另存为 UTF-8');
  }

  function lines(text) {
    const result = [];
    let start = 0;
    for (const match of text.matchAll(/\r\n|[\n\r]/g)) {
      const end = match.index + match[0].length;
      result.push(text.slice(start, end));
      start = end;
      if (result.length > 1000000) throw Error('超过 100 万行，请用经典版处理');
    }
    if (start < text.length) result.push(text.slice(start));
    return result;
  }

  const title = /^\s*(?:第\s*[\d０-９一二三四五六七八九十百千零两〇]+\s*[章节卷回篇部集幕话]|#{1,6}\s|(?:chapter|part|section)\s+[\divxlcdm]+)/i;
  function plan(rows, count, smart) {
    const n = rows.length, parts = Math.min(n, Math.max(1, Math.floor(count) || 1));
    if (!n) return [];
    const size = n / parts;
    let w = !smart || size < 3 ? 0 : Math.min(200, Math.max(3, Math.floor(size / 10)));
    if (2*w >= size) w = Math.max(1, Math.floor(size / 2) - 1);
    const ranges = [];
    let start = 0;
    for (let i = 1; i < parts; i++) {
      const target = Math.ceil(i*n/parts), hi = Math.min(n-parts+i, target+w);
      let end = target, best = -Infinity;
      for (let j = Math.max(start+1, target-w); w && j <= hi; j++) {
        const weight = title.test(rows[j]) ? 100 : /^\s*([=\-*~—_])\1{2,}\s*$/.test(rows[j])
          ? 60 : !rows[j-1].trim() ? 20 : 0;
        const dist = Math.abs(j-target), score = weight-dist;
        if (weight && (score > best || score === best && dist < Math.abs(end-target))) {
          best = score;
          end = j;
        }
      }
      ranges.push([start, end]);
      start = end;
    }
    ranges.push([start,n]);
    return ranges;
  }

  const stem = name => name.replace(/\.txt$/i,'');
  function clean(name) {
    const result = Array.from(name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').trim()).slice(0,70).join('').replace(/[. ]+$/,'') || '文本';
    return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(result) ? '_'+result : result;
  }
  function unique(name, used) {
    let result = name, i = 1;
    while (used.has(result.toLowerCase())) result = name + ' (' + i++ + ')';
    used.add(result.toLowerCase());
    return result;
  }
  function split(doc, opts) {
    const ranges = plan(doc.rows,opts.count,opts.smart);
    const total = ranges.length, used = new Set();
    return ranges.map(([start,end],index) => {
      const n = String(index+1).padStart(String(total).length,'0');
      const vars = {name:stem(doc.name),n,total};
      let pattern = stem(opts.pattern.trim()) || '{name}_{n}';
      if (!pattern.includes('{n}')) pattern += '_{n}';
      const file = unique(clean(pattern.replace(/\{(name|n|total)\}/g,(_,k)=>vars[k])),used)+'.txt';
      return {start,end,file,read() {
        let a = start, b = end;
        if (opts.trim) {
          while (a<b && !doc.rows[a].trim()) a++;
          while (a<b && !doc.rows[b-1].trim()) b--;
        }
        let value = doc.rows.slice(a,b).join('');
        if (opts.blank) {
          const nl = value.match(/\r\n|[\n\r]/)?.[0] || '\n';
          if (value && !/[\r\n]$/.test(value)) value += nl;
          if (!/(?:\r\n|\r(?!\n)|(?<!\r)\n){2}$/.test(value)) value += nl;
        }
        return value;
      }};
    });
  }
  function merge(docs, opts) {
    return docs.map(({name,rows},i)=>{
      let text = rows.join('');
      if (opts.trim) text = text.replace(/^(?:[^\S\r\n]*(?:\r\n|[\r\n]))+/,'').replace(/(?:[\r\n][^\S\r\n]*)+$/,'');
      if (opts.gap === 'label') return (i ? '\n' : '')+'--- 来源: '+name+' ---\n'+text;
      if (opts.gap === 'blank' && i < docs.length-1) return text.replace(/[\r\n]+$/,'')+'\n\n';
      return text;
    }).join('').replace(/\r\n|[\n\r]/g, s=>opts.nl==='lf'?'\n':opts.nl==='crlf'?'\r\n':s);
  }
  const table = Uint32Array.from({length:256},(_,v)=>{
    for(let i=0;i<8;i++) v = v&1 ? (v>>>1)^0xedb88320 : v>>>1;
    return v;
  });
  function crc32(data) {
    let crc = -1;
    for (const byte of data) crc = table[(crc^byte)&255] ^ (crc>>>8);
    return (crc^-1)>>>0;
  }
  // STORE keeps this portable even on offline WebViews without CompressionStream.
  function zip(entries) {
    const body = [], headers = [];
    let offset = 0, length = 0;
    for (const [file, data] of entries) {
      const name = utf8.encode(file);
      const local = new Uint8Array(30), central = new Uint8Array(46);
      const v = new DataView(local.buffer), c = new DataView(central.buffer);
      v.setUint32(0,0x04034b50,true);
      v.setUint16(4,20,true);
      v.setUint16(6,0x800,true);
      v.setUint16(12,33,true);
      v.setUint32(14,crc32(data),true);
      v.setUint32(18,data.length,true);
      v.setUint32(22,data.length,true);
      v.setUint16(26,name.length,true);
      c.setUint32(0,0x02014b50,true);
      c.setUint16(4,20,true);
      central.set(local.subarray(4),6);
      c.setUint32(42,offset,true);
      body.push(local,name,data);
      headers.push(central,name);
      length += central.length+name.length;
      offset += local.length+name.length+data.length;
    }
    const end = new Uint8Array(22), e = new DataView(end.buffer);
    e.setUint32(0,0x06054b50,true);
    e.setUint16(8,entries.length,true);
    e.setUint16(10,entries.length,true);
    e.setUint32(12,length,true);
    e.setUint32(16,offset,true);
    return new Blob([...body,...headers,end],{type:'application/zip'});
  }

  function archive(docs,opts) {
    const files = [], seen = new Set();
    const report = ['文件,起始行,结束行,原始行数,输出字节数,CRC32'];
    for (const doc of docs) {
      const folder = docs.length===1?'':unique(clean(stem(doc.name)),seen)+'/';
      for (const part of split(doc,opts)) {
        const path = folder+part.file, data = utf8.encode(part.read());
        files.push([path,data]);
        const field = path.replace(/^[=+\-@]/,"'$&").replace(/"/g,'""');
        report.push(['"'+field+'"',part.start+1,part.end,part.end-part.start,data.length,crc32(data).toString(16).padStart(8,'0')].join(','));
      }
    }
    files.push(['split_report.csv',utf8.encode('\ufeff'+report.join('\r\n'))]);
    return zip(files);
  }
  root.Paper = {decode,lines,plan,stem,clean,split,merge,archive,crc32};
})(globalThis);
