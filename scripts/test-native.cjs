// Native playback lifecycle tests. No network or third-party video requests.
'use strict';
const assert=require('node:assert/strict');
const {newApp}=require('./test-speed.cjs');
const media='https://media.example.org/';
function events(){
  const listeners=new Map();
  return {
    follow(key,fn){if(!listeners.has(key))listeners.set(key,new Set());listeners.get(key).add(fn);},
    remove(key,fn){listeners.get(key)?.delete(fn);},
    send(key,data){for(const fn of [...(listeners.get(key)||[])])fn(data);},
    count(){return [...listeners.values()].reduce((n,v)=>n+v.size,0);}
  };
}
function run(mode,scenario){
  const app=newApp(mode,scenario==='series'?'tvNative':'native',o=>{
    if(o.path.endsWith('demo.html')){
      o.ok('<iframe src="https://hdvbua.pro/embed/1"></iframe>');return true;
    }
  });
  const {$,prefs,w,pending,played,pick,enter}=app;
  const player=w.Lampa.Player,pbus=events(),vbus=events(),el={paused:false,seeking:false};
  let current=null;
  player.listener=pbus;player.playdata=()=>current;
  w.Lampa.PlayerVideo={listener:vbus,video:()=>el};
  const original=player.play;
  player.play=item=>{
    pbus.send('create',{data:item});
    if(scenario==='throw')throw Error('fixture launch');
    original(item);current=item;
    pbus.send('start',item);pbus.send('ready',item);
  };
  function status(){
    if(app.menu)app.menu.onBack();
    enter('.sv-opts');pick('Джерела й діагностика');
    const row=app.menu.items.find(x=>x.title.endsWith('UASerials'));
    assert(row);return row.subtitle;
  }
  function tick(time){vbus.send('timeupdate',{current:time,duration:90});}
  try{
    app.open();assert.equal(pending.length,1);
    const hls=scenario==='deny';
    pending[0].ok(scenario==='series'?'file:'+JSON.stringify([{title:'Сезон 1',folder:[{title:'Серія 1',file:media+'1.mp4'},{title:'Серія 2',file:media+'2.mp4'}]}]):
      'file:"'+(hls?media+'master.m3u8':'[1080p]'+media+'full.mp4,[720p]'+media+'low.mp4')+'"');
    enter('.sv-tile');
    if(hls){
      assert.equal(pending.length,2);pending[1].fail(403);
      assert.match(app.menu.title,/403/);assert(!played.length);assert(!app.menu.items.some(x=>/Відтворити/.test(x.title)));return;
    }
    pick(scenario==='series'?'▶':'720');
    if(scenario==='throw'){
      assert.equal(vbus.count(),0);assert.equal(pbus.count(),0);assert(!prefs.svitlo_beta_last);return;
    }
    assert.equal(played.length,1);assert.equal(played[0].launch_player,'lampa');
    if(scenario!=='series')assert.equal(played[0].url,media+'low.mp4');
    assert.equal(prefs.svitlo_beta_last,undefined,'Do not record a launch as playback');
    assert(!prefs.svitlo_beta_titles);
    if(scenario==='foreign'){
      pbus.send('create',{data:{url:media+'foreign.mp4'}});current={url:media+'foreign.mp4'};
      tick(1);tick(2);assert.equal(vbus.count(),0);assert(!prefs.svitlo_beta_last);return;
    }
    if(scenario==='close'){
      pbus.send('close',{});tick(1);tick(2);
      assert.equal(vbus.count(),0);assert(!prefs.svitlo_beta_last);return;
    }
    if(scenario==='fatal'){
      vbus.send('error',{fatal:true,error:'fixture'});
      assert.match(app.notified.join(' '),/помилка відтворення/i);
      assert.match(status(),/помилка відтворення/i);assert(!prefs.svitlo_beta_last);return;
    }
    if(scenario==='reserve'){
      current.url=media+'other.mp4';vbus.send('error',{fatal:true,error:'fixture'});
      assert(!app.notified.length);assert.match(status(),/резервна адреса/);
    }
    el.paused=true;tick(1);tick(2);assert(!prefs.svitlo_beta_last);el.paused=false;
    el.seeking=true;tick(35);tick(38);assert(!prefs.svitlo_beta_last);el.seeking=false;
    tick(38);tick(50);assert(!prefs.svitlo_beta_last);tick(50.5);
    assert.equal(prefs.svitlo_beta_last,'us');assert.match(status(),/відтворення підтверджено/);
    if(scenario==='series'){
      assert.equal(app.playlist.length,2);assert.equal(app.playlist[0],played[0]);
      for(const item of app.playlist)assert.equal(item.launch_player,'lampa');
      const next=app.playlist[1];assert.equal(next.episode,2);
      player.play(next);assert.match(status(),/завантаження/);tick(0);tick(.5);
      assert.match(status(),/відтворення підтверджено/);
    }
    pbus.send('close',{});assert.equal(vbus.count(),0);assert.equal(pbus.count(),0);
    assert(!JSON.stringify(prefs).includes(media));
  }finally{app.close();}
}
for(const mode of ['web','android'])for(const scenario of ['success','fatal','reserve','close','foreign','throw','series','deny']){
  try{run(mode,scenario);console.log('PASS',mode,'native',scenario);}
  catch(e){console.error('FAIL',mode,'native',scenario,e);process.exitCode=1;}
}
