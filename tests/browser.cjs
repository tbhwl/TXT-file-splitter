const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
(async()=>{
  fs.mkdirSync('build',{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--lang=zh-CN']});
  try {
    for(const width of [1366,390,320]) {
      const page = await browser.newPage({viewport:{width,height:900}, reducedMotion:'reduce', locale:'zh-CN'});
      page.setDefaultTimeout(4500);
      const errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      await page.goto(pathToFileURL(path.resolve(width===320?'dist/TXT-Splitter.html':'web/index.html')).href);
      const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow at '+width);
      await fit();
      await page.screenshot({path:'build/ui-'+width+'.png',fullPage:true});
      assert.equal(await page.locator('.entry').count(),4);
      await page.click('#plus');
      assert.equal(await page.locator('.entry').count(),5);
      await page.click('#ribbon button:first-child');
      assert.match(await page.textContent('#snippet'),/收件人是月亮/);
      await page.click('#close');
      await page.click('#paste');
      const source='甲\n乙\n丙\n丁\n戊\n己';
      await page.fill('#inputText',source);
      await page.click('#insert');
      await page.waitForSelector('#queueBox');
      await page.fill('#count','2');
      await page.locator('#count').blur();
      assert.equal(await page.locator('.entry').count(),2);
      assert.equal(await page.isVisible('#badge'),false);
      let [zip]=await Promise.all([page.waitForEvent('download'),page.click('#go')]);
      assert.equal(zip.suggestedFilename(),'粘贴文本_split.zip');
      assert.equal(fs.readFileSync(await zip.path()).subarray(0,2).toString(),'PK');
      await page.click('#clear');
      await page.click('#merge');
      await page.setInputFiles('#picker',['10','2'].map(n=>({name:'卷_'+n+'.txt',mimeType:'text/plain',buffer:Buffer.from(n+'\r\n')})));
      await page.waitForSelector('#sort');
      await page.click('#sort');
      assert.match(await page.textContent('.item strong'),/卷_2/);
      await page.click('.item:first-child button:nth-child(3)');
      assert.match(await page.textContent('.item strong'),/卷_10/);
      await page.click('#sort');
      await page.click('#theme');
      await fit();
      if(width===390) await page.screenshot({path:'build/merge.png',fullPage:true});
      const [txt]=await Promise.all([page.waitForEvent('download'),page.click('#go')]);
      assert.equal(fs.readFileSync(await txt.path(),'utf8'),'2\r\n10\r\n');
      await page.click('#clear');
      await page.click('#split');
      await page.evaluate(()=>{
        window.received=[];
        window.PaperAndroid={begin:name=>name.endsWith('.zip'),append:chunk=>received.push(atob(chunk)),finish:()=>window.saved('ok')};
      });
      await page.click('#go');
      await page.waitForFunction(()=>window.received.length>0);
      assert.equal(await page.evaluate(()=>received.join('').slice(0,2)),'PK');
      assert.deepEqual(errors,[]);
      console.log('Passed import, paste, preview, downloads, Android bridge, ordering and width',width);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
