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

// A real Lampa playlist holds references to the original items. It resolves a
// function-valued URL, destroys the old video, then plays the updated item.
function queue(mode,scenario){
  const hls=scenario.startsWith('hls');
  const route=n=>'/serials/demo/season-01-episode-0'+n+'/';
  const embed=n=>'<iframe src="https://zetvideo.net/vod/'+n+'"></iframe>';
  function source(n){
    const option=(voice,id)=>({title:voice,folder:[{title:'S01E0'+n,
      file:hls?media+id+'/master.m3u8':'[1080p]'+media+id+'-full.mp4,[720p]'+media+id+'.mp4',subtitles:[{label:'UA',src:media+id+'.vtt'}]}]});
    const ua=option('Українська',n),alt=option('Original','alt'+n);
    if(n===2&&scenario==='other')return 'file:'+JSON.stringify([alt]);
    if(n===2&&scenario==='ambiguous')return 'file:'+JSON.stringify([ua,ua]);
    if(n===2&&scenario==='season')return 'file:'+JSON.stringify([ua]).replace('S01E02','S02E02');
    if(n===2&&scenario==='wrong')return 'file:'+JSON.stringify([ua]).replace('S01E02','S01E01');
    if(n===2&&scenario==='signin')return '<div class="player-message">Для перегляду увійдіть</div>file:'+JSON.stringify([ua]);
    return 'file:'+JSON.stringify(n===1?[ua,alt]:[alt,ua]);
  }
  const app=newApp(mode,'ufQueue',o=>{
    if(o.path==='/serials/demo/'){
      o.ok([1,2,3,5].map(n=>'<a href="'+route(n)+'">Серія '+n+'</a>').join(''));return true;
    }
    for(const n of [1,2,3,5]){
      if(hls&&o.path==='/'+n+'/master.m3u8'){
        if(n===2&&scenario==='hlsBlocked'){o.fail(403);return true;}
        if(n===2&&scenario==='hlsClose')return;
        const audio=n===2&&scenario==='hlsAudio'?'#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="ua",LANGUAGE="uk",URI="ua.m3u8"\n':'';
        if(scenario==='hlsLite720'||scenario==='hlsLite1080'){
          const hd=scenario==='hlsLite720',a=hd?'1280x640':'1920x1072',b=hd?'1920x640':'2560x1072',low=hd?'1280x534':'1920x800';
          o.ok('#EXTM3U\n#EXT-X-STREAM-INF:RESOLUTION='+(n===1?a:b)+'\nsame-height.m3u8\n#EXT-X-STREAM-INF:RESOLUTION='+low+'\nlow.m3u8');
        }else o.ok('#EXTM3U\n'+audio+'#EXT-X-STREAM-INF:RESOLUTION=1920x1080\nfull.m3u8\n#EXT-X-STREAM-INF:RESOLUTION=1280x720\nlow.m3u8');
        return true;
      }
      if(o.path===route(n)){
        if(n===2&&scenario==='join')return;
        if(n===2&&scenario==='pageLogin'){o.ok('<div class="login-required">Для перегляду увійдіть</div>'+embed(n));return true;}
        if(n===2&&scenario==='blocked')o.fail(403);
        else o.ok(embed(n));
        return true;
      }
      if(o.path==='/vod/'+n){
        if(n===2&&['close','destroy','foreign','repeat','switch'].includes(scenario))return;
        o.ok(source(n));return true;
      }
    }
  });
  const {w,prefs,enter,pick,played,notified,pending,$}=app;
  const player=w.Lampa.Player,pbus=events(),vbus=events(),original=player.play;
  let current,closed=0,resumed=0;
  player.listener=pbus;player.playdata=()=>current;
  w.Lampa.PlayerVideo={listener:vbus};
  player.play=item=>{
    pbus.send('create',{data:item});
    current=item;original(item);
    pbus.send('start',item);
  };
  player.close=()=>{
    closed++;current=null;
    w.Lampa.Controller.toggle('content');pbus.send('close',{});
  };
  const count=p=>app.calls.filter(o=>o.path===p).length;
  const select=cell=>{
    const resume=()=>{
      assert.equal(typeof cell.url,'string');resumed++;
      pbus.send('destroy',{});cell.continue_play=true;player.play(cell);
    };
    if(typeof cell.url==='string')resume();
    else cell.url(resume);
  };
  const start=scenario==='previous'?3:1;
  try{
    if(scenario==='legacy')delete player.close;
    if(!['quiet','androidEngine'].includes(scenario))prefs.svitlo_beta_quiet_playback=false;
    if(scenario==='off')prefs.svitlo_beta_prepare=false;
    if(scenario==='androidEngine'){w.AndroidJS.openPlayer=()=>{};prefs.svitlo_beta_play_engine='android';}
    const lite=scenario==='hlsLite720'||scenario==='hlsLite1080';
    if(lite){prefs.svitlo_beta_lite_mode=true;prefs.svitlo_beta_lite_height=scenario.slice(7);}
    app.open();enter('[data-episode="'+start+'"]');
    pick('Українська');pick(lite?'▶':'720');
    const list=app.playlist;
    assert.equal(played[0].url,media+start+(lite?'/same-height.m3u8':hls?'/low.m3u8':'.mp4'));
    assert.equal(played[0].playlist,undefined);
    if(scenario==='androidEngine'){
      assert.equal(played[0].launch_player,'android');assert.equal(app.playlist,undefined);
      assert.equal(count(route(2)),0);assert.equal(count('/vod/2'),0);
      assert.equal(pbus.count()+vbus.count(),0);assert.match(notified.join(' '),/наступну серію/);
      enter('[data-episode="2"]');pick('Українська');pick('720');
      assert.equal(played[1].episode,2);assert.equal(played[1].launch_player,'android');return;
    }
    if(scenario==='legacy'){assert.equal(list.length,1);return;}
    assert.equal(list.map(v=>v.episode).join(','),'1,2,3');
    assert.equal(list[start-1],played[0]);
    const second=list[1];
    assert.equal(typeof second.url,'function');
    assert.equal(count('/vod/2'),0,'do not fetch a video address in advance');
    assert.equal(count(route(2)),lite||start===3||scenario==='off'||scenario==='quiet'?0:1);
    select(second);
    if(scenario==='join')pending[0].ok(embed(2));
    if(scenario==='repeat'){select(second);assert.equal(count('/vod/2'),1);pending[0].ok(source(2));}
    if(['close','destroy','foreign','switch','hlsClose'].includes(scenario)){
      const load=pending[0];
      if(scenario==='close'||scenario==='hlsClose')player.close();
      if(scenario==='destroy')app.screen.destroy();
      if(scenario==='foreign')player.play({url:media+'other.mp4'});
      if(scenario==='switch')select(list[0]);
      assert(load.net.cancelled,'late response must be cancelled');
      load.ok(source(2));
      assert.equal(resumed,scenario==='switch'?1:0);assert.equal(notified.length,0);
      if(scenario!=='switch')assert.equal(pbus.count()+vbus.count(),0);
      if(scenario==='switch'){
        select(second);pending[1].ok(source(2));assert.equal(resumed,2);
      }
      return;
    }
    if(['blocked','hlsBlocked','other','ambiguous','wrong','season','signin','pageLogin'].includes(scenario)){
      assert.equal(closed,1);assert.equal(resumed,0);assert.equal(played.length,1);
      assert.equal($(app.focus).attr('data-episode'),'2');
      assert.match(notified.join(' '),['blocked','hlsBlocked'].includes(scenario)?/403/:['signin','pageLogin'].includes(scenario)?/авторизац/:scenario==='other'||scenario==='ambiguous'?/озвучення/:/не знайдено/);
      assert.equal(pbus.count()+vbus.count(),0);assert.equal($('iframe').length,0);
      if(['blocked','pageLogin'].includes(scenario)){assert.equal(count('/vod/2'),0);assert.equal(count(route(2)),2,'prefetch failure must not be cached');}
      return;
    }
    assert.equal(count(route(2)),1);
    assert.equal(resumed,1);assert.equal(played[1],second);
    if(scenario==='hlsAudio'){assert.equal(second.url,media+'2/master.m3u8');assert(!second.quality);}
    else if(lite){
      assert.equal(second.url,media+'2/low.m3u8');
      assert.equal(second.quality[scenario==='hlsLite720'?'Якість 1080p · 1920×640':'Якість 1440p · 2560×1072'],media+'2/same-height.m3u8');
    } else {
      assert.equal(second.url,media+(hls?'2/low.m3u8':'2.mp4'));
      assert.equal(second.quality['1080p'],media+(hls?'2/full.m3u8':'2-full.mp4'));
    }
    assert.equal(second.launch_player,'lampa');assert.equal(second.subtitles[0].url,media+'2.vtt');
    assert.notEqual(second.timeline.hash,played[0].timeline.hash);assert.match(second.timeline.hash,/_1_2$/);
    assert.equal(count('/vod/3'),start===3?1:0);
    select(list[2]);assert.equal(played[2].url,media+(hls?'3/low.m3u8':'3.mp4'));
    assert.equal(count(route(5)),0,'do not cross gaps');
    player.close();assert.equal($(app.focus).attr('data-episode'),'3');
    assert.equal(pbus.count()+vbus.count(),0);
    assert(!JSON.stringify(prefs).includes(media));
  }finally{app.close();}
}
for(const mode of ['web','android'])for(const scenario of ['next','hlsQuality','hlsLite720','hlsLite1080','hlsAudio','hlsBlocked','hlsClose','previous','join','off','quiet','legacy','repeat','foreign','switch','close','destroy','blocked','wrong','season','other','ambiguous','signin','pageLogin']){
  try{queue(mode,scenario);console.log('PASS',mode,'queue',scenario);}
  catch(e){console.error('FAIL',mode,'queue',scenario,e);process.exitCode=1;}
}

try{queue('android','androidEngine');console.log('PASS android queue androidEngine');}catch(e){console.error('FAIL android queue androidEngine',e);process.exitCode=1;}
