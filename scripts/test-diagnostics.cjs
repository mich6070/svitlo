'use strict';
const assert=require('node:assert/strict');
const {newApp}=require('./test-speed.cjs');
function openDiagnostics(a){
  a.enter('.sv-opts');a.pick('Джерела й діагностика');
}
function checkRow(a,name){
  return a.menu.items.find(x=>x.title.endsWith(name)).subtitle;
}
for(const [mode,marker,reason,fail] of [
  ['web','Catalogue HTTP 403','origin_blocked',1],
  ['web','Access limited','origin_blocked',1],
  ['web','<h1>Forbidden</h1>','gateway_403',0],
  ['web','','gateway_403',0],
  ['android','','origin_blocked',1]
]){
  const a=newApp(mode,'health',o=>{
    if(o.q){o.net.responseText=marker;o.fail(403);return true;}
  });
  try{
    a.open();openDiagnostics(a);
    assert.match(checkRow(a,'UASerials'),new RegExp(reason));
    a.pick('Перевірити каталоги');
    assert.equal(a.calls.length,1);
    assert.match(checkRow(a,'UASerials'),new RegExp('Пауза.*'+reason+'.*Відмов '+fail+' · Поспіль '+fail));
    assert(!checkRow(a,'UASerials').includes('<h1>'));
    console.log('PASS classification',mode,reason,fail);
  }finally{a.close();}
}
for(const mode of ['web','android']){
  let manual=false,requests=[];
  const a=newApp(mode,'health',o=>{
    if(manual){requests.push(o);return true;}
    if(o.q)return;
    if(o.host==='ashdi.vip')o.fail(403);else o.ok('<iframe src="https://ashdi.vip/vod/1"></iframe>');return true;
  });
  try{
    a.open();openDiagnostics(a);
    assert.match(checkRow(a,"UASerials"),/player_error/);
    a.prefs.svitlo_beta_en=a.prefs.svitlo_beta_kt=true;
    manual=true;
    const before=a.calls.length;
    a.pick('Перевірити каталоги');
    assert.equal(a.calls.length,before+2);
    requests[0].ok('<p>empty</p>');
    assert.equal(a.calls.length,before+3);
    a.pick('Скасувати');
    assert(requests.slice(1).every(o=>o.net.cancelled));
    requests[1].fail(403);
    assert.match(a.menu.title,/Джерела β/);
    assert(!a.played.length);
    console.log('PASS manual limit and cancellation',mode);
  }finally{a.close();}
}
{
  let checking=false, pending;
  const a=newApp('web','health',o=>{
    if(checking){pending=o;return true;}
    if(!o.q){o.ok('<video src="/demo.mp4"></video>');return true;}
  });
  try{
    a.open();openDiagnostics(a);
    checking=true;
    const n=a.calls.length;
    a.pick('Перевірити каталоги');
    assert.equal(a.calls.length,n+1);
    assert.equal(pending.net.timeout,8000);
    pending.net.ontimeout();
    assert.match(checkRow(a,'UASerials'),/Тайм-аут.*Успіхів 1 · Відмов 0/);
    assert(!a.played.length);
    console.log('PASS manual timeout is neutral');
  }finally{a.close();}
}
