// Movie catalogue and controller regression tests. All requests are simulated.
// jsdom runs no page scripts or subresources, and the iframe is kept blank.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const code=fs.readFileSync(path.join(__dirname,'../docs/beta.js'),'utf8');
const title='Кіт у капелюсі',year=String(new Date().getFullYear());
const euPage='/cartoon/123-example-'+year+'.html';
const movie='https://ashdi.vip/vod/',media='https://media.example.org/example.mp4';
function run(mode,scenario){
  const native=scenario.startsWith('native-');
  if(native)scenario=scenario.slice(7);
  const dom=new JSDOM('<div id="card"><div class="buttons--container"></div></div>',{
    url:'https://example.org/',runScripts:'outside-only'
  });
  const w=dom.window,$=w.$=require('jquery')(w),controllers={},prefs={svitlo_beta_last:'ku'};
  if(!native)prefs.svitlo_beta_web_player=true;
  const calls=[],pages=[],unknown=[],frames=[];
  let focus,active='content',follow,Component,screen,menu,play,late;
  const solo=scenario.startsWith('only');
  const noVideo=scenario==='noVideo';
  if(scenario.startsWith('quick'))prefs.svitlo_beta_titles=JSON.stringify([{key:'tmdb_movie_1117898_'+year,site:'ku'}]);
  const card={id:1117898,source:'tmdb',media_type:'movie',title,original_title:'The Cat in the Hat',release_date:year};
  const proto=w.HTMLIFrameElement.prototype,attr=proto.setAttribute;
  proto.setAttribute=function(k,v){
    if(k==='src'){frames.push(v);v='about:blank';}
    return attr.call(this,k,v);
  };
  w.open=()=>assert.fail('unexpected external navigation');
  for(const id of ['us','en','kt','uf','fm','au','uk','at'])prefs['svitlo_beta_'+id]=false;
  if(solo||noVideo)for(const id of ['ku','ua','kl'])prefs['svitlo_beta_'+id]=false;
  if(noVideo){prefs.svitlo_beta_kt=true;prefs.svitlo_beta_eu=false;}
  if(scenario==='noReserve')prefs.svitlo_beta_reserve=false;
  if(scenario==='disabled')prefs.svitlo_beta_eu=false;
  const old='<a class="movie-title" href="/filmy/19-old.html">'+title+'</a>'+
    '<div class="movie-desc"><a href="/xfsearch/year/2003/">2003</a></div>';
  function response(raw,ok,fail){
    const url=new URL(raw),host=url.searchParams.get('site')||url.hostname;
    const q=url.searchParams.get('title')||url.searchParams.get('story')||url.searchParams.get('q');
    const route=url.searchParams.get('path')||url.pathname;
    if(host==='ashdi.vip'||url.searchParams.has('embed')){
      const id=(url.searchParams.get('embed')||route).split('/').pop();
      calls.push(id);
      if(id==='104'&&scenario==='quickPlayer'){late=()=>ok('file:"'+media+'"');return;}
      if(id==='104')return ok('file:"'+media+'"');
      return fail(403);
    }
    if(host==='kinotron.tv'&&noVideo){
      if(q)return ok('<a class="th-in" href="/filmy/123-test.html">'+title+'</a><span>'+year+'</span>');
      if(route==='/filmy/123-test.html'){
        pages.push('kt');return ok('<h1>'+title+'</h1><p>Поки що відео відсутнє</p>');
      }
    }
    if(host==='kinoukr.tv'){
      if(route==='/content/')return ok('<a class="short-title" href="/72-cat.html">'+title+'</a>');
      if(route==='/72-cat.html'){
        pages.push('ku');
        return ok('<title>Фільм '+title+' '+year+'</title><h1>'+title+'</h1><div class="fplayer"><iframe data-src="'+movie+'101"></iframe></div>');
      }
    }
    if(host==='klonua.com'){
      if(q)return ok('<a class="card-link__style" href="/filmy/1-test.html">'+title+'</a><span>'+year+'</span>');
      if(route==='/filmy/1-test.html'){
        pages.push('kl');
        const link=movie+(scenario==='limit'?'102':'101?multivoice');
        return ok('<iframe data-src="'+link+'"></iframe>');
      }
    }
    if(host==='uafilm.online'){
      if(q)return ok('<a href="/movie/test"><h3>'+title+'</h3><span>Movie '+year+'</span></a>');
      if(route==='/movie/test'){
        pages.push('ua');
        const link=movie+(scenario==='limit'?'103':'101');
        return mode==='web'?ok('<iframe src="'+link+'"></iframe>'):ok(JSON.stringify({slug:'test',playerUrl:link}));
      }
    }
    if(host==='uakino.eu'){
      if(q){
        const link=scenario==='onlyInvalid'?'/cartoon/123-example.html?extra=1':euPage;
        const item='<a class="movie-title" href="https://uakino.eu'+link+'">'+title+'</a>'+
          '<div class="movie-desc"><a href="/xfsearch/year/'+year+'/">'+year+'</a></div>';
        const html='<div id="dle-content">'+old+(scenario==='onlyOld'?'':item)+'</div>';
        if(scenario==='late'||scenario==='quickSearch'){late=()=>ok(html);return;}
        return ok(html);
      }
      if(route===euPage){
        pages.push('eu');
        const nodes=(scenario==='shared'?['101']:scenario==='mixed'?['101','104']:['104'])
          .map(id=>'<div data-kind="player"><textarea class="uakino-embed__source">'+movie+id+'</textarea></div>');
        return ok('<div data-player-panel="ashdi">'+nodes.join('')+'</div>');
      }
    }
    unknown.push([host,route]);fail(404);
  }
  function enter(query){const item=$(query);assert.equal(item.length,1,query);item.trigger('hover:enter');}
  function pick(title){const row=menu.items.find(x=>x.title===title);assert(row,title);menu.onSelect(row);}
  w.appready=true;
  w.Lampa={
    Listener:{follow:(k,cb)=>follow=cb},Storage:{get:(k,d)=>prefs[k]??d,set:(k,v)=>prefs[k]=v},
    Player:{play:item=>play=item,playlist(){}},Component:{add:(k,c)=>Component=c},
    Activity:{push:o=>{screen=new Component(o);screen.activity={loader(){}};screen.create();
      $('body').append(screen.render(true));screen.start();},backward:()=>screen.destroy()},
    Controller:{add:(k,c)=>controllers[k]=c,enabled:()=>({name:active}),collectionSet(){},
      collectionFocus:el=>{focus=el;$(el).trigger('hover:focus');},
      toggle:k=>{active=k;controllers[k].toggle();}},
    Select:{show:m=>menu=m,hide:()=>menu=null,opened:()=>!!menu},
    Reguest:function(){this.timeout=this.clear=()=>{};
      this.native=(u,ok,bad)=>response(u,ok,status=>bad({status}));}
  };
  if(mode==='android')w.AndroidJS={httpReq(){}};
  else w.XMLHttpRequest=function(){
    this.open=(_,u)=>this.url=u;this.abort=()=>{};
    this.send=()=>response(this.url,v=>{this.responseText=v;this.status=200;this.onload();},
      status=>{this.status=status;this.onload();});
  };
  try{
    w.eval(code);
    follow({type:'complite',object:{activity:{render:()=>$('#card')}},data:{movie:card}});
    enter('.view--svitlo-beta');
    assert.deepEqual(unknown,[]);assert(!play);assert.deepEqual(frames,[]);
    if(native){
      if(scenario.startsWith('quick')){
        assert(late);assert.equal($('.sv-watch').length,0);late();
      }
      assert.equal($('.sv-watch,.sv-overlay,iframe').length,0);
      if(noVideo){
        assert.deepEqual(pages,['kt']);assert.deepEqual(calls,[]);
        assert.equal($('.sv-tile').length,0);assert(!play);
        assert.match($('.sv-note').text(),/KinoTron.*Потік для Lampa не отримано.*1 з 1.*Іншого доступного потоку не знайдено/);
        assert.equal($('.sv-switch').text(),'Джерела й діагностика');
        enter('.sv-switch');assert(menu.items.some(x=>x.title.endsWith('KinoTron')&&x.subtitle.includes('Немає відкритого відео')));
        menu.onBack();assert.deepEqual(pages,['kt']);assert.deepEqual(calls,[]);return;
      }
      if(scenario==='limit'){
        assert.deepEqual(calls,['101','102','103']);
        assert.match($('.sv-note').text(),/3 з 4/);
        assert.equal($('.sv-switch').text(),'Перевірити · UAKino.eu');
        enter('.sv-switch');assert.deepEqual(calls,['101','102','103','104']);
        assert.deepEqual(pages,['ku','kl','ua','eu']);
      }
      if(['shared','noReserve','disabled'].includes(scenario)){
        assert(!play);assert.match($('.sv-note').text(),/403/);
        assert(!prefs.svitlo_beta_titles);return;
      }
      assert.equal($('.sv-tile').length,1);enter('.sv-tile');
      if(!play)menu.onSelect(menu.items[0]);
      assert.equal(play.url,media);assert.equal(play.launch_player,'lampa');assert.deepEqual(frames,[]);
      return;
    }
    if(scenario.startsWith('quick')){
      assert(late);assert.equal($('.sv-watch').length,1);assert.equal(focus,$('.sv-watch')[0]);
      enter('.sv-watch');assert.equal(active,'svitlo_beta_frame');
      late();assert.equal(active,'svitlo_beta_frame');assert(!play);
      assert.deepEqual(frames,[movie+'101']);assert.equal($('.sv-tile').length,0);
      controllers[active].back();
      assert.equal($('.sv-overlay').length,0);assert.equal(focus,$('.sv-watch')[0]);return;
    }
    if(scenario==='late'){assert(late);late();}
    if(['onlyOld','onlyInvalid'].includes(scenario)){
      assert.deepEqual(calls,[]);assert.deepEqual(pages,[]);assert.equal($('.sv-watch').length,0);return;
    }
    if(['shared','disabled','noReserve','limit'].includes(scenario)){
      assert.deepEqual(calls,scenario==='limit'?['101','102','103']:['101']);
      assert.equal($('.sv-watch').text(),'Дивитися тут');assert.equal(focus,$('.sv-watch')[0]);
      assert.match($('.sv-note').text(),/Вбудований плеєр KinoUkr/);
      assert.doesNotMatch($('.sv-note').text(),/403|перевірено/);
      if(scenario==='limit'){
        assert.match($('.sv-switch').text(),/UAKino.eu/);enter('.sv-switch');
        assert.deepEqual(calls,['101','102','103','104']);assert.equal($('.sv-tile').length,1);return;
      }
      if(scenario==='noReserve'){assert.deepEqual(pages,['ku']);return;}
      if(scenario==='disabled')assert(!pages.includes('eu'));
      enter('.sv-watch');
      assert.equal(active,'svitlo_beta_frame');assert.equal($('.sv-overlay iframe').length,1);
      assert.deepEqual(frames,[movie+'101']);
      controllers[active].back();
      assert.equal($('.sv-overlay').length,0);assert.equal(focus,$('.sv-watch')[0]);
      assert.equal(active,'content');assert(!play);
      const saved=JSON.parse(prefs.svitlo_beta_titles);
      assert.equal(saved[0].site,'ku');assert(!prefs.svitlo_beta_titles.includes('https://'));
      if(scenario==='shared'){
        assert.deepEqual(pages,['ku','kl','ua','eu']);
        enter('.sv-opts');pick('Джерела й діагностика');
        for(const name of ['UAFilm','Klon UA','UAKino.eu']){
          const row=menu.items.find(x=>x.title.endsWith(name));assert(row);
          assert.match(row.subtitle,/Спільний плеєр із KinoUkr.*403/);assert(!row.subtitle.includes('https:'));
        }
      }
      return;
    }
    assert.deepEqual(calls,solo?['104']:['101','104']);
    assert.equal($('.sv-source span').text(),'UAKino.eu');
    assert.equal($('.sv-watch').length,0);assert.equal($('.sv-tile').length,1);
    enter('.sv-tile');if(!play)menu.onSelect(menu.items[0]);
    assert.equal(play.url,media);assert.deepEqual(frames,[]);
  }finally{w.close();}
}
for(const mode of ['web','android'])for(const scenario of [
  'onlyCartoon','onlyOld','onlyInvalid','shared','different','mixed','late','quickSearch','quickPlayer','disabled','noReserve','limit','native-shared','native-noReserve','native-disabled','native-quickSearch','native-quickPlayer','native-different','native-noVideo','native-limit'
]){
  try{run(mode,scenario);console.log('PASS',mode,scenario);}
  catch(e){console.error('FAIL',mode,scenario,e);process.exitCode=1;}
}
