// The installation page is self-contained. No files or videos are fetched.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const read = name => fs.readFileSync(path.join(__dirname, '../docs', name), 'utf8');
const html = read('index.html');
const base = 'https://mich6070.github.io/svitlo/';
async function check(mode){
  const dom = new JSDOM(html, {url: base + (mode==='modern'?'':'index.html'), runScripts:'outside-only'});
  const {window:w} = dom;
  const doc = w.document;
  try {
    const copied = [];
    if (mode === 'modern') {
      Object.defineProperty(w.navigator, 'clipboard', {value:{writeText:async text=>copied.push(text)}});
    } else {
      doc.execCommand = operation => {
        assert.equal(operation, 'copy');
        const field = doc.activeElement;
        copied.push(field.value.slice(field.selectionStart,field.selectionEnd));
        return true;
      };
    }
    assert.equal(doc.querySelectorAll('script[src]').length, 0);
    assert.equal(doc.querySelectorAll('button').length,2);
    w.eval(doc.querySelector('script').textContent);
    for(const filename of ['ua.js','beta.js']){
      const button = doc.querySelector('button[data-file="'+filename+'"]');
      const field = button.previousElementSibling;
      const version = button.closest('section').querySelector('code').textContent;
      assert.ok(read(filename).split('\n')[0].includes(' '+version+' '));
      assert.equal(field.defaultValue,base+filename);
      assert.equal(field.value,base+filename);
      button.click();
      await Promise.resolve();
      await Promise.resolve();
      assert.equal(copied.at(-1),base+filename);
      assert.equal(button.textContent,'Скопійовано');
    }
    console.log('PASS install',mode);
  } finally {w.close();}
}
(async()=>{await check('modern');await check('legacy');})().catch(e=>{console.error(e);process.exitCode=1;});
