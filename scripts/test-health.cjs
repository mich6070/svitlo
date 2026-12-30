// Synthetic catalogue status and availability checks, no outside network.
'use strict';
const assert=require('node:assert/strict');
const {newApp}=require('./test-speed.cjs');
const title='Тест швидкості',film='/demo.mp4';
const match=(cls,n,marker='')=>'<div><a class="'+cls+'" href="/'+n+'-demo.html">'+
  marker+'<div class="th-title">'+title+'</div></a><span>2023</span></div>';
const enabled=(a,...ids)=>{
  for(const id of ['us','en','kt','uf','fm','au','uk','at','ku','eu','kl','ua'])a.prefs['svitlo_beta_'+id]=ids.includes(id);
  a.prefs.svitlo_beta_ku_auto=false;
};
function diagnose(a){
  a.enter('.sv-opts');a.pick('Джерела й діагностика');
  return a.menu;
}
function cooldown(mode,status,delay){
  let denied=true;
  const a=newApp(mode,'health',o=>{
    if(o.q&&o.host==='uaserials.my'){
      if(denied)o.fail(status);else o.ok(match('short-img',1));
      return true;
    }
    if(o.q&&o.host==='eneyida.tv'){o.ok(match('short_title',2));return true;}
    if(!o.q){o.ok('<video src="'+film+'"></video>');return true;}
  });
  const count=host=>a.calls.filter(o=>o.q&&o.host===host).length;
  try{
    enabled(a,'us','en');a.prefs.svitlo_beta_lite_mode=true;
    let now=a.w.Date.now();a.w.Date.now=()=>now;
    a.open();
    assert.equal(count('uaserials.my'),1);assert.equal(count('eneyida.tv'),1);
    assert.equal(a.$('.sv-tile').length,1,'another provider remains available');
    const diag=diagnose(a);
    assert.match(diag.title,mode==='web'?/Веб/:/Android/);
    assert.match(diag.items.find(o=>o.title.endsWith('UASerials')).subtitle,new RegExp('HTTP '+status+'.*Пауза '+delay/1000+' с'));
    a.pick('Шукати знову'); // explicit refresh also respects the pause
    assert.equal(count('uaserials.my'),1);
    assert.equal(count('eneyida.tv'),2);
    a.back();denied=false;now+=delay-1000;a.open();
    assert.equal(count('uaserials.my'),1,'cooldown still active');
    a.back();now+=1000;a.open();
    assert.equal(count('uaserials.my'),2,'request allowed after expiry');
    assert.equal(a.$('.sv-tile').length,1);
  }finally{a.close();}
}
function isolation(){
  const a=newApp('web','health',o=>{
    if(o.q){if(!a.w.AndroidJS)o.fail(403);else o.ok(match('short-img',1));return true;}
    o.ok('<video src="'+film+'"></video>');return true;
  });
  try{
    enabled(a,'us');
    a.open();assert.equal(a.calls.filter(o=>o.q).length,1);
    a.back();a.w.AndroidJS={httpReq(){}};
    a.open();assert.equal(a.calls.filter(o=>o.q).length,2,'web 403 cannot poison Android');
    assert.equal(a.$('.sv-tile').length,1);
    a.back();delete a.w.AndroidJS;a.open();
    assert.equal(a.calls.filter(o=>o.q).length,2,'Android success does not clear the web cooldown');
    assert.equal(a.$('.sv-tile').length,0);
  }finally{a.close();}
}
function cardDenial(mode){
  let deny=true;
  const a=newApp(mode,'health',o=>{
    if(o.q){o.ok(match('short-img',1));return true;}
    if(deny)o.fail(403);else o.ok('<video src="'+film+'"></video>');
    return true;
  });
  try{
    enabled(a,'us');a.open();
    assert.equal(a.$('.sv-tile').length,0);
    const diag=diagnose(a);
    assert.doesNotMatch(diag.items.find(o=>o.title.endsWith('UASerials')).subtitle,/Пауза/);
    deny=false;
    a.pick('Шукати знову');
    assert.equal(a.calls.filter(o=>o.q).length,2,'a title-page error does not pause the catalogue');
    assert.equal(a.$('.sv-tile').length,1);
  }finally{a.close();}
}
function announce(mode,alternative){
  const a=newApp(mode,'health',o=>{
    if(o.q&&o.host==='kinotron.tv'){
      o.ok(match('th-in',1,'<div class="th-soon">⠀анонс⠀</div>'));return true;
    }
    if(o.q&&o.host==='uaserials.my'){o.ok(match('short-img',2));return true;}
    assert.equal(o.host,'uaserials.my','announcement must never request its title/player page');
    o.ok('<video src="'+film+'"></video>');return true;
  });
  try{
    enabled(a,'kt',...(alternative?['us']:[]));a.prefs.svitlo_beta_lite_mode=true;
    a.open();
    if(alternative)assert.match(a.$('.sv-source').text(),/UASerials/);
    else assert.match(a.$('.sv-note').text(),/лише анонс/);
    a.enter('.sv-source');
    assert.match(a.menu.items.find(o=>/KinoTron/.test(o.subtitle)).subtitle,/Анонс · відео не підтверджено/);
    a.pick(title); // if another source ranks first, select the announced row explicitly below
    if(alternative){
      a.enter('.sv-source');
      const row=a.menu.items.find(o=>/KinoTron/.test(o.subtitle));a.menu.onSelect(row);
    }
    assert.match(a.$('.sv-note').text(),/лише анонс/);
    assert(!a.played.length);
    a.back();a.open();
    assert.equal(a.calls.filter(o=>o.q&&o.host==='kinotron.tv').length,1,'availability marker preserved in cached metadata');
    assert.equal(a.calls.filter(o=>!o.q&&o.host==='kinotron.tv').length,0);
  }finally{a.close();}
}
for(const mode of ['web','android']){
  for(const [status,delay] of [[401,300000],[403,300000],[451,600000],[429,120000],[502,30000],[503,30000],[504,30000]]){
    cooldown(mode,status,delay);console.log('PASS catalogue cooldown',mode,status);
  }
  for(const alt of [false,true]){announce(mode,alt);console.log('PASS catalogue announcement',mode,alt);}
  cardDenial(mode);console.log('PASS card denial isolation',mode);
}
isolation();console.log('PASS platform cooldown isolation');
