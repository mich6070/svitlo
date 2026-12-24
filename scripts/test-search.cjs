// Offline regression tests for the two transports. Only run the local plugin,
// with minimal catalogue fixtures, simulated Lampa and simulated player errors.
// Same dependencies as scripts/test-beta.cjs.
'use strict';
const {JSDOM}=require('jsdom');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const script=fs.readFileSync(path.join(__dirname,'../docs/beta.js'),'utf8');
const title='Нові злощасні пригоди Кліффа Бута';
const english='THE FURTHER MIS-ADVENTURES OF CLIFF BOOTH';
const alias='The Adventures of Cliff Booth';
const media='https://media.example.org/';
const id='tt1234567';
const year=new Date().getFullYear();
const page='/filmy/17-test.html',player='https://ashdi.vip/vod/10';
const single='file:"[720p]'+media+'demo.mp4"';
const multiple='file:"[1080p]'+media+'high.mp4,[720p]'+media+'medium.mp4 or '+media+'mirror.mp4,[480p]'+media+'low.mp4"';
const cases=['both','noRepeat','defaultKu','disableKu','eu','wrongYear','wrongId','wrongType','alt','spelling',
  'confirmed','unconfirmed','absentId','reserve','noReserve','separateAudio','secondMirror'];
function run(mode,scenario){
  const dom=new JSDOM('<div id="page"><div class="buttons--container"><div class="view--torrent"></div></div></div>',
    {url:'https://app.example.org/',runScripts:'outside-only'});
  const w=dom.window,$=w.$=require('jquery')(w);
  w.appready=true;
  let follow,Screen,view,keys,menu,play;
  const data={title,original_title:english,source:'tmdb',id:1457866,media_type:'movie',release_date:year+'-01-01',external_ids:{imdb_id:id}};
  const prefs={svitlo_beta_web_player:true},searches=[],calls=[],unexpected=[];
  // Use plugin defaults for the two new automatic routes unless explicitly off.
  for(const key of ['us','en','kl','kt','au','uf','at','uk','fm'])prefs['svitlo_beta_'+key]=false;
  const ua=['confirmed','unconfirmed','absentId'].includes(scenario);
  const ku=['defaultKu','disableKu','both','noRepeat'].includes(scenario);
  if(!ku)prefs.svitlo_beta_ku=false;
  if(ua||scenario.endsWith('Ku'))prefs.svitlo_beta_eu=false;
  if(!ua)prefs.svitlo_beta_ua=false;
  if(scenario==='disableKu')prefs.svitlo_beta_ku_auto=false;
  if(scenario==='alt')data.alternative_titles={titles:[{title:alias,iso_3166_1:'US'}]};
  if(scenario==='absentId')delete data.external_ids;
  if(scenario==='noReserve')prefs.svitlo_beta_reserve=false;
  function respond(raw,ok,bad){
    const u=new URL(raw),h=u.searchParams.get('site')||u.hostname;
    const t=u.searchParams.get('title')||u.searchParams.get('story')||u.searchParams.get('q');
    const p=u.searchParams.get('path')||u.pathname;
    if(h==='ashdi.vip'||u.searchParams.has('embed')){
      calls.push(u.searchParams.get('embed')||('https://'+h+p));
      if(scenario==='noRepeat')return bad(403);
      if(scenario==='separateAudio')return ok('file:"'+media+'main.m3u8"');
      if(scenario==='secondMirror')return ok(multiple.replace('mirror.mp4','mirror.mp4 or '+media+'more.mp4'));
      return ok(['reserve','noReserve'].includes(scenario)?multiple:single);
    }
    if(h==='media.example.org'&&p==='/main.m3u8')return ok(
      '#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",LANGUAGE="uk",URI="ua.m3u8"\n'+
      '#EXT-X-STREAM-INF:RESOLUTION=1920x1080,AUDIO="a"\nhi.m3u8\n#EXT-X-STREAM-INF:RESOLUTION=1280x720,AUDIO="a"\nlow.m3u8');
    if(h==='kinoukr.tv'){
      searches.push(p);
      if(p==='/content/')return ok('<a class="short-title" href="/7-demo.html">'+title+'</a>');
      if(p==='/7-demo.html')return ok('<title>Фільм '+title+' '+year+'</title><h1>'+title+'</h1>'+
        '<div class="fplayer"><iframe src="'+player+'"></iframe></div>');
    }
    if(h==='uafilm.online'){
      if(t){
        searches.push(t);
        return ok('<a href="/movie/test"><h3>'+title+'</h3><span>Series</span><b>'+year+'</b></a>');
      }
      const imdb=scenario==='unconfirmed'?'tt7654321':id;
      return mode==='web'?ok('<iframe src="'+player+'" data-sv-imdb="'+imdb+'"></iframe>'):
        ok(JSON.stringify({slug:'test',imdbId:imdb,playerUrl:player}));
    }
    if(h==='uakino.eu'){
      if(t){
        searches.push(t);
        if(scenario==='alt'&&t!==alias)return ok('<p>None</p>');
        const label=scenario==='alt'?alias:scenario==='spelling'?'The Further Misadventures of Cliff Booth':title;
        const href=scenario==='wrongType'?page.replace('filmy','seriesss'):page;
        const meta=scenario==='wrongId'?' data-imdb="tt7654321"':'';
        const yr=scenario==='wrongYear'?year-10:year;
        return ok('<div id="dle-content"><a class="movie-title" href="'+href+'"'+meta+'>'+label+'</a>'+
          '<div class="movie-desc"><a href="/xfsearch/year/'+yr+'/">'+yr+'</a></div></div>');
      }
      if(p===page)return ok('<div data-player-panel="ashdi">'+
        '<div data-kind="trailer"><textarea class="uakino-embed__source">https://ashdi.vip/vod/8</textarea></div>'+
        '<div data-kind="player"><textarea class="uakino-embed__source">'+player+'</textarea></div></div>');
    }
    unexpected.push(h+p);
    return bad(404);
  }
  w.Lampa={
    Listener:{follow:(k,c)=>follow=c},Storage:{get:(k,d)=>prefs[k]??d,set:(k,v)=>prefs[k]=v},
    Select:{show:m=>menu=m,opened:()=>!!menu,hide:()=>menu=null},
    Player:{play:item=>play=item,playlist(){},getUrlQuality:formats=>formats['1080p']},
    Component:{add:(k,c)=>Screen=c},
    Activity:{push:o=>{view=new Screen(o);view.activity={loader(){}};view.create();$('body').append(view.render(true));view.start()},backward:()=>view.destroy()},
    Controller:{add:(_,c)=>keys=c,enabled:()=>({name:'content'}),collectionSet(){},collectionFocus:e=>$(e).trigger('hover:focus'),toggle:()=>keys.toggle()},
    Reguest:function(){this.clear=this.timeout=()=>{};this.native=(u,ok,bad)=>respond(u,ok,status=>bad({status}))}
  };
  if(mode==='android')w.AndroidJS={httpReq(){}};
  else w.XMLHttpRequest=function(){
    this.open=(_,u)=>this.u=u;
    this.abort=()=>{};
    this.send=()=>respond(this.u,x=>{this.responseText=x;this.status=200;this.onload()},s=>{this.status=s;this.onload()});
  };
  try{
    w.eval(script);
    follow({type:'complite',object:{activity:{render:()=>$('#page')}},data:{movie:data}});
    $('.view--svitlo-beta').trigger('hover:enter');
    const source=$('.sv-source span').text(),note=$('.sv-note').text();
    assert.deepEqual(unexpected,[]);
    if(scenario==='disableKu'){assert.equal(searches.length,0);assert.equal(calls.length,0);return;}
    if(['wrongYear','wrongId','wrongType','unconfirmed','absentId'].includes(scenario)){
      assert.equal(calls.length,0);assert.equal($('.sv-tile').length,0);
      assert.match(note,/Немає точного/);return;
    }
    assert.deepEqual(calls,[player]);
    if(scenario==='noRepeat'){
      assert.match(note,/Вбудований плеєр/);assert.doesNotMatch(note,/HTTP 403/);
      assert.equal($('.sv-watch').text(),'Дивитися тут');assert.equal($('iframe').length,0);return;
    }
    if(scenario==='alt')assert.deepEqual(searches,[title,english,alias]);
    if(scenario==='defaultKu')assert.equal(source,'KinoUkr');
    if(scenario==='confirmed')assert.equal(source,'UAFilm');
    if(scenario==='eu')assert.equal(source,'UAKino.eu');
    if(scenario==='both'){
      $('.sv-source').trigger('hover:enter');
      assert.equal(menu.items.filter(it=>it.title===title).length,2);
      menu.onBack();
    }
    $('.sv-tile').first().trigger('hover:enter');
    assert.ok(menu?.items?.[0]?.title.startsWith('▶'),note);
    if(['reserve','secondMirror','noReserve'].includes(scenario)){
      menu.onSelect(menu.items.find(i=>i.title==='720p'));
      assert.equal(play.url,media+'medium.mp4');
      assert.equal(play.quality['Якість 720p'],play.url);
      if(scenario==='noReserve'){assert.equal(play.error,undefined);return;}
      const changes=[];
      play.error({url:media+'unknown.mp4'},u=>changes.push(u));
      for(let i=0;i<4;i++)play.error(play,u=>changes.push(u));
      assert.deepEqual(changes,[media+'mirror.mp4',media+(scenario==='secondMirror'?'more.mp4':'low.mp4')]);
      return;
    }
    menu.onSelect(menu.items[0]);
    if(scenario==='separateAudio'){
      assert.equal(play.url,media+'main.m3u8');
      assert.equal(play.quality,undefined);
    }else assert.equal(play.url,media+'demo.mp4');
    assert.deepEqual(unexpected,[]);
  }finally{w.close();}
}
for(const mode of ['web','android'])for(const scenario of cases){
  try{run(mode,scenario);console.log('PASS',mode,scenario);}
  catch(e){console.error('FAIL',mode,scenario,e);process.exitCode=1;}
}
