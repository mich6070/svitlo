// Offline Lampa integration checks. No external requests, content or site scripts.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const beta=fs.readFileSync(process.env.SV_BUILD||path.join(__dirname,'../docs/beta.js'),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const title='Тест швидкості',media='https://media.example.org/';
const player=i=>'https://hdvbua.pro/embed/'+i;
const frame=i=>'<iframe src="'+player(i)+'"></iframe>';
const leaf=i=>'file:"'+media+i+'.mp4"';
const list=(n)=>Array.from({length:n},(_,i)=>frame(i+1)).join('');
function newApp(mode,scenario,serve,movie,options={}){
  const dom=new JSDOM('<main><div class="buttons--container"></div></main>',{url:'https://app.example.org/',runScripts:'outside-only'});
  const w=dom.window,$=w.$=require('jquery')(w),controllers={},events=[],pending=[],calls=[],played=[],notified=[];
  const uf=scenario.startsWith('uf'),tv=uf||scenario.startsWith('tv');
  const settings=[],prefs={},card=tv?{name:title,media_type:'tv',first_air_date:'2023'}:{title,media_type:'movie',release_date:'2023'};
  Object.assign(card,{id:553133,source:'tmdb'},movie);
  for(const id of ['us','en','kt','uf','fm','au','uk','at','ku','eu','kl','ua'])prefs['svitlo_beta_'+id]=id===(uf?'uf':'us');
  let screen,C,focus,active='content',menu,playlist;
  const stack=[],pushes=[];
  function respond(raw,ok,fail,net){
    const u=new URL(raw),obj={host:u.searchParams.get('site')||u.hostname,path:u.searchParams.get('path')||u.pathname,
      q:u.searchParams.get('title')||u.searchParams.get('story')||u.searchParams.get('search_word'),ok,fail,net};
    calls.push(obj);
    if(serve(obj)===true)return;
    if(obj.q)return ok(uf?'<a class="sres-wrap" href="/serials/demo/"><span class="sres-text">'+title+'</span></a><b>2023</b>':
      '<a class="short-img" href="/'+(tv?'serialy':'filmy')+'/100-demo.html">'+title+'</a><b>2023</b>');
    pending.push(obj);
  }
  const get=(selector)=>$(selector).first();
  const enter=selector=>{const el=get(selector);assert(el.length,selector+' '+$('.sv-note').text());el.trigger('hover:enter');};
  function pick(name){let m=menu;assert(m,'menu');const row=m.items.find(x=>x.title.includes(name));assert(row,'no '+name+': '+m.items.map(x=>x.title));menu=null;m.onSelect(row);}
  w.appready=true;
  w.open=()=>assert.fail('unexpected external tab');
  w.Lampa={
    Component:{add:(n,c)=>C=c},Listener:{follow:(_,f)=>events.push(f)},
    Activity:{push:o=>{
      pushes.push(o);
      if(options.stack&&screen?.available()){screen.pause();$(screen.render(true)).hide();stack.push(screen);}
      screen=new C(o);screen.activity={loader(){}};screen.create();$('body').append(screen.render(true));screen.start();
    },backward:()=>{
      screen.destroy();
      if(stack.length){screen=stack.pop();$(screen.render(true)).show();screen.start();}
    }},
    Controller:{add:(k,c)=>controllers[k]=c,enabled:()=>({name:active}),collectionSet(){},collectionFocus:el=>{focus=el;$(el).trigger('hover:focus');},toggle:k=>{active=k;controllers[k]?.toggle();}},
    Select:{show:m=>menu=m,hide:()=>menu=null,opened:()=>!!menu},
    SettingsApi:{addComponent(){},addParam:o=>settings.push(o)},
    Storage:{get:(k,d)=>prefs[k]??d,set:(k,v)=>prefs[k]=v},Noty:{show:s=>notified.push(s)},
    Player:{play:item=>played.push(item),playlist:p=>playlist=p,opened:()=>!!played.length},
    Utils:{hash:x=>x},Timeline:{view:hash=>({hash,percent:0})},
    Reguest:function(){this.timeout=()=>{};this.clear=()=>this.cancelled=true;this.native=(u,ok,fail)=>respond(u,ok,s=>fail({status:s}),this);}
  };
  if(mode==='android')w.AndroidJS={httpReq(){}};
  else w.XMLHttpRequest=function(){
    this.open=(_,u)=>this.url=u;this.abort=()=>{this.cancelled=true;this.readyState=4;};
    this.send=()=>respond(this.url,body=>{this.status=200;this.responseText=body;this.readyState=4;this.onload();},status=>{this.status=status;this.readyState=4;this.onload();},this);
  };
  w.eval(beta);
  events[0]({type:'complite',object:{activity:{render:()=>$('main')}},data:{movie:card,collection:options.collection}});
  return {$,w,card,prefs,settings,enter,pick,pending,calls,played,notified,pushes,open:()=>enter('.view--svitlo-beta'),
    refresh:data=>events[0]({type:'complite',object:{activity:{render:()=>$('main')}},data}),
    move:dir=>controllers.content[dir](),back:()=>controllers.content.back(),get screen(){return screen;},get focus(){return focus;},get menu(){return menu;},
    get playlist(){return playlist;},close:()=>{if(screen?.available())screen.destroy();stack.forEach(s=>{if(s.available())s.destroy();});w.close();}};
}
async function measure(mode){
  let app=newApp(mode,'speed',o=>{
    if(o.q)return;
    if(o.path.endsWith('demo.html')){o.ok(list(2));return true;}
  });
  try{
    app.open();
    const [a,b]=app.pending;
    assert(a&&b,'fixture search '+app.$('.sv-note').text());
    const clock=performance.now();let at;
    const report=()=>{if(at==null&&app.$('.sv-tile').length)at=performance.now()-clock;};
    const ticker=setInterval(report,5);
    a.ok(leaf(1));report();
    await sleep(1500);const early=at!=null;
    b.fail(503);report();clearInterval(ticker);
    console.log('BENCH',mode,'first answer to usable card',Math.round(at),'ms','before slow reply',early);
  }finally{app.close()}
}
if(require.main===module&&process.env.SV_BENCH)Promise.all(['web','android'].map(measure)).catch(e=>{console.error(e);process.exitCode=1});

function verified(app,mode){
  if(mode==='web')assert(!app.w.AndroidJS);
  assert(!Object.entries(app.prefs).some(([k,v])=>typeof v==='string'&&/https?:\/\//.test(v)),'stored URL');
}
async function playerChecks(mode,scenario){
  const tv=scenario.startsWith('tv');
  const hls=scenario.startsWith('hls');
  const multi=scenario.startsWith('multi')||tv;
  const app=newApp(mode,scenario,o=>{
    if(o.path.endsWith('demo.html')){
      if(scenario==='multiDirect'){o.ok(list(2)+'<video src="https://uaserials.my/direct.mp4"></video>');return true;}
      if(scenario==='multiPriority'){o.ok(list(2)+'<iframe src="https://ashdi.vip/vod/77"></iframe>');return true;}
      o.ok(list(scenario==='multiPool'?5:multi?2:1));return true;
    }
    if(hls&&o.path==='/embed/1'){o.ok('file:"'+media+'master.m3u8"');return true;}
    if(scenario==='caption'&&o.path==='/embed/1'){
      o.ok('file:'+JSON.stringify([{title:'Тест',file:media+'x.mp4',subtitles:[
        {label:'Українська',url:media+'cc.vtt'}, {label:'копія',url:media+'cc.vtt'},
        {label:'інший сервер',url:'https://unknown.example.org/cc.vtt'},
        {label:'помилка',url:media+'bad.html'}, {src:'javascript:bad()'},'[English]/en.srt'
      ]}]));return true;
    }
  });
  const {$,enter,pick,played,pending}=app;
  try{
    const meta=[];
    if(scenario==='tvLate')app.w.Lampa.Api={seasons:(c,s,f)=>meta.push(f)};
    if(scenario==='multiPriority'){
      app.prefs.svitlo_beta_titles=JSON.stringify([{key:'tmdb_movie_553133_2023',site:'us',player:'ashdi.vip'}]);
    }
    app.open();
    if(multi){
      assert.equal(pending.length,2);
      const [a,b]=pending;
      if(scenario==='multiDirect'){
        enter('.sv-tile');pick('▶');assert.equal(played[0].url,'https://uaserials.my/direct.mp4');return;
      }
      if(scenario==='multiPriority'){
        assert.equal(a.host,'ashdi.vip');
        a.ok(leaf(1));b.fail(403);pending[2].fail(403);
        enter('.sv-tile');pick('▶');assert.equal(played[0].url,media+'1.mp4');return;
      }
      if(scenario==='multiRemember'){
        a.ok(leaf(1));b.ok(leaf(2));enter('.sv-voice');pick('Плеєр 2');
        app.back();app.open();pending[2].ok(leaf(1));pending[3].ok(leaf(2));
        enter('.sv-tile');pick('▶');assert.equal(played[0].url,media+'2.mp4');return;
      }
      if(scenario==='multiPool'){
        a.fail(403);assert.equal(pending.length,3);
        b.fail(404);assert.equal(pending.length,4);
        pending[2].ok(leaf(3));assert.equal(pending.length,5);
        assert.equal($('.sv-tile').length,1);
        app.back();assert(pending[3].net.cancelled&&pending[4].net.cancelled);
        pending[3].ok(leaf(4));pending[4].ok(leaf(5));assert.equal(played.length,0);
        assert.equal($('.sv-screen').length,0);return;
      }
      if(scenario==='tvOrder'||scenario==='tvEditions'){
        const nums=scenario==='tvOrder'?[3,1,2]:[1,1,2];
        a.ok('file:'+JSON.stringify([{title:'Сезон 1',folder:nums.map((n,i)=>({title:'Серія '+n,file:media+i+'.mp4'}))}]));
        b.fail(403);
        enter('[data-episode="2"]');pick('▶');
        assert.equal(played[0].episode,2);assert.equal(played[0].url,media+'2.mp4');
        assert.equal(app.playlist.map(x=>x.episode).join(','),scenario==='tvOrder'?'1,2,3':'2');return;
      }
      if(tv){
        const season=(s,voice)=>({title:'Сезон '+s,folder:[{title:voice,folder:[1,2].map(i=>({title:'Серія '+i,file:media+s+'-'+voice+i+'.mp4'}))}]});
        b.ok('file:'+JSON.stringify([season(1,'Beta')]));
        await sleep(255);
        assert.equal($('.sv-tile').length,2);
        $('.sv-tile').last().trigger('hover:focus');
        const tile=$('.sv-tile').last()[0];
        a.ok('file:'+JSON.stringify([season(1,'Alpha'),season(2,'Alpha')]));
        assert.equal($('.sv-tabs .sv-btn').length,2);
        assert.equal($('.sv-tile').last()[0],tile);
        enter('.sv-voice');pick('Alpha');
        assert.equal(app.focus.getAttribute('data-episode'),'2');
        assert.equal(meta.length,1);
        meta[0]({1:{episodes:[{episode_number:2,name:'Назва з каталогу'},null]}});
        assert.match($('[data-episode="2"] .sv-name').text(),/Назва з каталогу/);
        enter('[data-episode="2"]');pick('▶');
        assert.equal(played[0].episode,2);assert.equal(played[0].season,1);
        assert.equal(played[0].url,media+'1-Alpha2.mp4');
        assert.equal(app.playlist.length,2);
        return;
      }
      b.ok(leaf(2));const focus=app.focus;
      assert.equal($('.sv-tile').length,1);assert.equal(focus,$('.sv-tile')[0]);
      if(scenario==='multiLate'){
        enter('.sv-tile');const old=app.menu;a.ok(leaf(1));assert.equal(old,app.menu);
        assert.equal(app.focus,focus);assert.equal($('.sv-tile')[0],focus);
        pick('▶');assert.equal(played[0].url,media+'2.mp4');
        enter('.sv-voice');pick('Плеєр 1');enter('.sv-tile');pick('▶');
        assert.equal(played[1].url,media+'1.mp4');
      }else if(scenario==='multiRefresh'){
        enter('.sv-opts');pick('Оновити джерела');
        assert(a.net.cancelled);a.ok(leaf(1));assert.equal($('.sv-tile').length,0);
        pending[2].ok(leaf(3));pending[3].fail(403);enter('.sv-tile');pick('▶');
        assert.equal(played[0].url,media+'3.mp4');
      }else{
        a.fail(403);assert.equal(app.focus,focus);assert.equal($('.sv-voice').length,0);
        enter('.sv-tile');pick('▶');assert.equal(played[0].url,media+'2.mp4');
      }
    }else{
      enter('.sv-tile');
      if(scenario==='caption'){
        pick('▶');assert.equal(played[0].subtitles.length,2);
        assert.equal(played[0].subtitles[0].label,'Українська');
        assert.equal(played[0].subtitles[1].url,'https://hdvbua.pro/en.srt');
        assert(!app.calls.some(o=>o.path.endsWith('.vtt')));return;
      }
      assert.equal(played.length,0);
      assert.equal(pending.length,1);
      const [manifest]=pending;
      const master='#EXTM3U\n#EXT-X-MEDIA:TYPE='+(scenario==='hlsAudio'?'AUDIO':'SUBTITLES')+',GROUP-ID="ua",LANGUAGE="uk",URI="track.m3u8"\n#EXT-X-STREAM-INF:RESOLUTION=1920x1080\nhi.m3u8';
      if(scenario==='hlsInstant'){
        const old=app.menu;
        pick('Відтворити одразу');old.onSelect(old.items[0]);assert(manifest.net.cancelled);
        manifest.ok(master);assert.equal(app.menu,null);
      }else if(scenario==='hlsBack'){
        app.menu.onBack();manifest.ok(master);assert(manifest.net.cancelled);assert.equal(played.length,0);return;
      }else if(scenario==='hlsLeave'){
        app.back();manifest.ok(master);assert(manifest.net.cancelled);assert.equal(played.length,0);return;
      }else{
        manifest.ok(master);
        assert(!app.menu.items.some(x=>x.title==='1080p'));
        pick('▶');
      }
      assert.equal(played.length,1);
      assert.equal(played[0].url,media+'master.m3u8');assert(!played[0].quality);
    }
  }finally{verified(app,mode);app.close()}
}
async function seriesChecks(mode,scenario){
  const route=n=>'/serials/demo/season-01-episode-0'+n+'/';
  const embed=n=>'<iframe src="https://zetvideo.net/vod/'+n+'"></iframe>';
  const app=newApp(mode,scenario,o=>{
    if(o.path==='/serials/demo/'){
      o.ok([1,2,4].map(n=>'<a href="'+route(n)+'">Серія '+n+'</a>').join(''));return true;
    }
    if(o.path===route(2)&&scenario==='ufDeny'){o.fail(403);return true;}
    if(o.path===route(2)&&['ufJoin','ufExit','ufCancel'].includes(scenario))return;
    for(const n of [1,2,4]){
      if(o.path===route(n)){o.ok(embed(n));return true;}
      if(o.path==='/vod/'+n){o.ok(leaf(n));return true;}
    }
  });
  const {$,enter,pick,calls,played,pending}=app;
  const count=p=>calls.filter(x=>x.path===p).length;
  try{
    // These cases intentionally exercise the opt-in legacy prefetch path.
    app.prefs.svitlo_beta_quiet_playback=false;
    if(scenario==='ufOff')app.prefs.svitlo_beta_prepare=false;
    app.open();
    assert.equal($('.sv-tile').length,3,$('.sv-note').text());
    enter('[data-episode="1"]');
    assert.equal(count(route(2)),0);
    pick('▶');assert.equal(played[0].url,media+'1.mp4');
    assert.equal(count('/vod/2'),0);assert.equal(count(route(2)),scenario==='ufOff'?0:1);
    if(scenario==='ufExit'){
      app.back();assert(pending[0].net.cancelled);
      pending[0].ok(embed(2));assert.equal(played.length,1);assert.equal(count('/vod/2'),0);return;
    }
    if(scenario==='ufTTL'){const now=app.w.Date.now();app.w.Date.now=()=>now+121000;}
    enter('[data-episode="2"]');
    if(scenario==='ufJoin'||scenario==='ufCancel'){
      if(scenario==='ufCancel')app.menu.onBack();
      pending[0].ok(embed(2));
      if(scenario==='ufCancel'){assert.equal(count('/vod/2'),0);assert.equal(played.length,1);return;}
    }
    if(scenario==='ufDeny'){assert.match(app.menu.title,/403/);assert.equal(count('/vod/2'),0);return;}
    assert.equal(count(route(2)),scenario==='ufTTL'?2:1);
    assert.equal(count('/vod/2'),1);pick('▶');
    assert.equal(played[1].url,media+'2.mp4');assert.equal(played[1].episode,2);
    assert.equal(count(route(4)),0);
  }finally{verified(app,mode);app.close()}
}
async function main(){
  const cases=['multiDirect','multiPriority','multiRemember','tvOrder','tvEditions','multiPool','multiLate','multiRefresh','multiError','tvLate','caption','hlsInstant','hlsBack','hlsLeave','hlsAudio','hlsSubtitle',
    'ufNext','ufOff','ufJoin','ufExit','ufCancel','ufTTL','ufDeny'];
  for(const mode of ['web','android'])for(const name of cases){
    try{
      await (name.startsWith('uf')?seriesChecks:playerChecks)(mode,name);
      console.log('PASS',mode,name);
    }catch(e){console.error('FAIL',mode,name,e);process.exitCode=1;}
  }
}
module.exports={newApp,beta};
if(require.main===module&&!process.env.SV_BENCH)main();
