// Offline audit regressions; no live providers or media/network fetches.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM,ResourceLoader}=require('jsdom');
const beta=fs.readFileSync(path.join(__dirname,'../docs/beta.js'),'utf8');
const old=process.env.SV_PREVIOUS_BUILD&&fs.readFileSync(process.env.SV_PREVIOUS_BUILD,'utf8');
function check(name,fn){fn();console.log('PASS audit',name);}
function fixture(){
  const dom=new JSDOM('<main><div class="buttons--container"></div></main>',{url:'https://app.example.org/',runScripts:'outside-only'});
  const w=dom.window,$=w.$=require('jquery')(w),listeners={},prefs={},notices=[],timers=new Map();let n=0;
  w.setTimeout=cb=>{timers.set(++n,cb);return n;};
  w.clearTimeout=id=>timers.delete(id);
  w.appready=true;
  const Lampa={Storage:{get:(k,d)=>prefs[k]??d,set:(k,v)=>prefs[k]=v},Listener:{follow:(type,fn)=>(listeners[type]??=[]).push(fn)},
    Controller:{enabled:()=>({name:'content'})},Noty:{show:msg=>notices.push(msg)},
    SettingsApi:{addComponent(){},addParam(){}}};
  w.Lampa=Lampa;
  function flush(){
    for(let i=0;timers.size&&i<150;i++){const [id,cb]=timers.entries().next().value;timers.delete(id);cb();}
    assert.equal(timers.size,0);
  }
  function emit(type,event){for(const fn of [...(listeners[type]||[])])fn(event);}
  function full(){emit('full',{type:'complete',data:{movie:{title:'Тест'}},object:{activity:{render:()=>$('main')}}});}
  return {w,$,Lampa,prefs,listeners,notices,timers,flush,emit,full,close:()=>w.close()};
}
check('boot timeout then successful reload',()=>{
  const f=fixture();
  try{
    delete f.w.Lampa;f.w.eval(beta);assert.equal(f.w.svitloUaBetaBoot,true);
    f.flush();assert.equal(f.w.svitloUaBetaBoot,false);
    f.w.Lampa=f.Lampa;f.w.eval(beta);f.full();
    assert.equal(f.$('.view--svitlo-beta').length,1);assert.equal(f.timers.size,0);
  }finally{f.close();}
});
check('app event never arrives then later reload',()=>{
  const f=fixture();
  try{
    f.w.appready=false;f.w.eval(beta);f.flush();assert.equal(f.w.svitloUaBetaBoot,false);
    f.w.appready=true;f.w.eval(beta);f.emit('app',{type:'ready'});f.full();
    assert.equal(f.$('.view--svitlo-beta').length,1);assert.equal(f.listeners.full.length,1);
  }finally{f.close();}
});
check('ready event before storage becomes available',()=>{
  const f=fixture();
  try{
    f.w.appready=false;const storage=f.Lampa.Storage;delete f.Lampa.Storage;
    f.w.eval(beta);f.emit('app',{type:'ready'});assert(!f.listeners.full);
    f.Lampa.Storage=storage;f.flush();f.full();
    assert.equal(f.$('.view--svitlo-beta').length,1);
  }finally{f.close();}
});
check('failure after registration cannot duplicate active callback',()=>{
  const f=fixture();
  try{
    const follow=f.Lampa.Listener.follow;
    f.Lampa.Listener.follow=(type,fn)=>{follow(type,fn);if(type==='full')throw Error('fixture');};
    f.w.eval(beta);assert.equal(f.w.svitloUaBetaBoot,false);f.full();assert.equal(f.$('.view--svitlo-beta').length,0);
    f.Lampa.Listener.follow=follow;f.w.eval(beta);f.full();f.w.eval(beta);f.full();
    assert.equal(f.$('.view--svitlo-beta').length,1);
    assert.equal(f.$('#svitlo-holiday-style').length,1);
    assert.equal(f.listeners.full.length,2);assert(f.notices.length);
  }finally{f.close();}
});
check('optional settings failure preserves entry',()=>{
  const f=fixture();
  try{
    f.Lampa.SettingsApi.addParam=()=>{throw Error('fixture');};
    f.w.eval(beta);f.full();assert.equal(f.w.svitloUaBetaBoot,true);assert.equal(f.$('.view--svitlo-beta').length,1);assert(f.notices.length);
  }finally{f.close();}
});
const expose=source=>source.replace('  boot();\n})(window);','  w.audit={catalogRequest:catalogRequest,imagePath:imagePath,spellingHint:spellingHint,translationKey:translationKey,translationTitles:translationTitles,loadTranslations:loadTranslations,resumeEpisode:resumeEpisode,norm:norm,voiceKey:voiceKey,groupVoiceKey:groupVoiceKey,preferredGroup:preferredGroup,metadataYear:metadataYear,pageYear:pageYear,resolution:resolution,qualityClass:qualityClass,qualityLabel:qualityLabel,inspectHls:inspectHls,liteFormat:liteFormat,topFormat:topFormat,resolveEpisode:resolveEpisode,timelineFor:timelineFor,movieHistory:movieHistory,collectionTimeline:collectionTimeline,doc:doc,url:url,host:host,allowed:allowed,domain:domain,euResults:euResults,parseResults:parseResults,titleMeta:typeof titleMeta==="function"?titleMeta:null,rank:rank,sites:sites,busy:busy,sameCanonical:typeof sameCanonical==="function"?sameCanonical:null,cardPath:cardPath,filmixResults:filmixResults,verifyFilm:verifyFilm,checkSeriesPage:checkSeriesPage,uaFilmCard:uaFilmCard,catalogueAliases:catalogueAliases,dropNext:dropNext,cachedRows:cachedRows,cacheSlots:function(){return catalogueCache;}};Lampa=w.Lampa;\n})(window);');
check('strict URL and configured domain syntax',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,site=a.sites[0];
    for(const host of ['foo.local','x.localhost','foo.internal','foo.home.arpa','foo.lan','127.0.0.1','-bad.example.org','bad-.example.org','https://example.org/path','https://example.org:8443','a'.repeat(64)+'.org']){
      f.prefs.svitlo_beta_host_us=host;assert.equal(a.host(site),'',host);
    }
    f.prefs.svitlo_beta_host_us='https://www.example.org/';assert.equal(a.host(site),'www.example.org');
    for(const u of ['https://127.0.0.1/a','https://printer.local/a','https://foo.internal/a','https://x.home.arpa/a','http://example.org/a','https://user@example.org/a','https://example.org:81/a']){
      assert.equal(a.url(u),'',u);assert.equal(a.allowed(u,u),false,u);
    }
    assert.equal(a.allowed('https://www.example.org/a','https://example.org/'),true);
    assert.equal(a.allowed('not a url','another invalid url'),false);
  }finally{f.close();}
});
check('proxy query values are isolated and decoded exactly once',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit;
    const title='Дюна &site=other.example.org + 50% # = &embed=https://fake.example.org/a';
    const q=encodeURIComponent(title),proxy='https://svua.tiledpond32.chatgpt.site/v1/catalog';
    for(const [u,site,section] of [
      ['https://uafilm.online/search?q='+q,'uafilm.online',false],
      ['https://filmix.gg/api/v2/suggestions?search_word='+q,'filmix.gg',false],
      ['https://uaserials.my/index.php?do=search&subaction=search&story='+q,'uaserials.my',true],
      ['https://eneyida.tv/index.php?story='+q+'&subaction=search&do=search','eneyida.tv',true]
    ]){
      const r=new URL(a.catalogRequest(u));assert.equal(r.origin+r.pathname,proxy);
      assert.deepEqual(Object.fromEntries(r.searchParams),section?{site,title,section:'1'}:{site,title});
      assert.equal([...r.searchParams].length,section?3:2);
    }
    const plus=new URL(a.catalogRequest('https://uafilm.online/search?q=A+B%2BC%2526'));
    assert.equal(plus.searchParams.get('title'),'A B+C%26');
    for(const u of [
      'https://uafilm.online/search?q=a&site=evil','https://uafilm.online/search?q=a&q=b',
      'https://uafilm.online/search?q=%GG','https://uafilm.online/search?q=',
      'https://filmix.gg/api/v2/suggestions?search_word=x&identity=1',
      'https://uaserials.my/index.php?do=search&subaction=search&story=a&story=b',
      'https://uaserials.my/index.php?do=search&subaction=wrong&story=a',
      'https://uafilm.online/search?q=a#bad','http://uafilm.online/search?q=a'
    ])assert.equal(a.catalogRequest(u),'',u);
    const route=new URL(a.catalogRequest('https://uafilm.online/movie/title?x=1&embed=2'));
    assert.deepEqual(Object.fromEntries(route.searchParams),{site:'uafilm.online',path:'/movie/title?x=1&embed=2',identity:'1'});
    const parent='https://uafilm.online/movie/title',embed='https://ashdi.vip/vod/123?x=1&site=other';
    assert.deepEqual(Object.fromEntries(new URL(a.catalogRequest(embed,parent)).searchParams),
      {site:'uafilm.online',path:'/movie/title',identity:'1',embed});
    assert.deepEqual(Object.fromEntries(new URL(a.catalogRequest('https://uaserials.my/index.php?newsid=12')).searchParams),
      {site:'uaserials.my',path:'/index.php?newsid=12'});
    assert.equal(a.catalogRequest('https://custom.example.org/path?q=a'),'https://custom.example.org/path?q=a');
  }finally{f.close();}
});
check('TMDB image origins and safe relative paths',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,canonical='https://image.tmdb.org/t/p/w342/example.jpg';
    assert.equal(a.imagePath('/example.jpg','w342'),canonical);
    assert.equal(a.imagePath(canonical,'w342'),canonical);
    for(const u of ['http://image.tmdb.org/t/p/w342/example.jpg','https://evil.example.org/t/p/w342/example.jpg',
      'https://image.tmdb.org.evil.example.org/t/p/w342/example.jpg','https://evil@image.tmdb.org/t/p/w342/example.jpg',
      'https://image.tmdb.org:81/t/p/w342/example.jpg','https://image.tmdb.org/invalid.jpg',
      '//evil.example.org/a.jpg','/../example.jpg','/./example.jpg']){
      assert.equal(a.imagePath(u,'w342'),'',u);
    }
    for(const domain of ['imagetmdb.com','nl.imagetmdb.com','de.imagetmdb.com','pl.imagetmdb.com','imagetmdb.cub.red','imagetmdb.cub.watch']){
      const u='https://'+domain+'/t/p/w342/example.jpg';
      f.Lampa.TMDB={image:()=>u};assert.equal(a.imagePath('/example.jpg','w342'),u);
      assert.equal(a.imagePath(u,'w342'),u);
    }
    f.Lampa.TMDB={image:()=> 'https://evil.example.org/t/p/w342/example.jpg'};
    assert.equal(a.imagePath('/example.jpg','w342'),canonical);
    f.Lampa.TMDB={image:()=> 'http://image.tmdb.org/t/p/w342/example.jpg'};
    assert.equal(a.imagePath('/example.jpg','w342'),canonical);
  }finally{f.close();}
});
check('www path variants without parameters',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,site=a.sites.find(x=>x.id==='eu');
    for(const base of ['https://uakino.eu/','https://www.uakino.eu/']){
      for(const prefix of ['https://uakino.eu','https://www.uakino.eu','']){
        const html='<a class="movie-title" href="'+prefix+'/filmy/123-demo.html">Тест</a><div class="movie-desc"><a href="/xfsearch/year/2023/">2023</a></div>';
        assert.equal(a.euResults(site,base,html).length,1,base+' '+prefix);
        for(const suffix of ['?x=1','#fragment'])assert.equal(a.euResults(site,base,html.replace('demo.html','demo.html'+suffix)).length,0);
      }
    }
  }finally{f.close();}
});
check('detached template and response size guard',()=>{
  let fetched=0;
  class DenyResources extends ResourceLoader{fetch(){fetched++;return null;}}
  const dom=new JSDOM('<main></main>',{url:'https://app.example.org/',runScripts:'dangerously',resources:new DenyResources()});
  const w=dom.window;w.Lampa={};
  try{
    w.eval(expose(beta));const a=w.audit;
    const doc=a.doc('<script>window.auditExecuted=true</script><img src="https://example.org/a" onerror="window.auditExecuted=true"><iframe src="https://example.org/b"></iframe><svg onload="window.auditExecuted=true"></svg><form id="auditNamed"></form>');
    assert.equal(doc.querySelectorAll('script,img,iframe,svg,form').length,5);
    assert.equal(w.auditExecuted,undefined);assert.equal(w.auditNamed,undefined);
    assert.equal(w.document.querySelectorAll('script,img,iframe,svg,form').length,0);assert.equal(fetched,0);
    assert.throws(()=>a.doc('x'.repeat(3500001)),/HTML size/);
  }finally{w.close();}
});
check('metadata snapshot keeps ranking and rejects stale identity',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,card={title:'Тест',original_title:'Test',release_date:'2023',source:'tmdb',id:123,aliases:['Інша назва']};
    const m=a.titleMeta(card),r={label:'Інша назва',alt:'',year:'2023',site:a.sites[0],href:'https://uaserials.my/1-demo.html'};
    assert.equal(a.rank(r,'Тест',card,m),125);
    assert.equal(a.rank({...r,year:'2020'},'Тест',card,m),74);
    assert.equal(a.rank({...r,ids:{tmdb:'99'}},'Тест',card,m),74);
    card.aliases=['Нова назва'];assert(a.rank(r,'Тест',card,a.titleMeta(card))<75);
    const html='<div id="dle-content">'+Array.from({length:100},(_,i)=>'<div><a class="short-img" href="/'+(i+1)+'-demo.html">Тест '+i+'</a><span>2023</span></div>').join('')+'</div>';
    const rows=a.parseResults(a.sites[0],'https://uaserials.my/',html);
    assert.equal(rows.length,24);
    if(old){
      f.w.eval(expose(old));const before=f.w.audit;
      const previous=before.parseResults(before.sites[0],'https://uaserials.my/',html);
      assert.equal(JSON.stringify(rows),JSON.stringify(previous));
    }
  }finally{f.close();}
});

check('native request rejects invalid target and strips referer secrets',()=>{
  const f=fixture();
  try{
    f.w.AndroidJS={httpReq(){}};
    const calls=[];
    f.Lampa.Reguest=function(){
      this.timeout=this.clear=()=>{};
      this.native=(target,ok,fail,unused,config)=>{calls.push({target,headers:config.headers});ok('<p>ok</p>');};
    };
    f.Lampa.Select={show(){},hide(){},opened:()=>true};
    f.w.eval(expose(beta));
    let denied=false,passed=false;
    f.w.audit.busy('Test',()=>{},(request,finish)=>{
      request('https://printer.local/a','https://example.org/',err=>{denied=!!err;});
      request('https://example.org/catalog','https://example.net/card?private=demo#token',(err,body)=>{passed=!err&&body==='<p>ok</p>';});
      finish(()=>{});
    });
    assert(denied&&passed);assert.equal(calls.length,1);
    assert.equal(calls[0].headers.Referer,'https://example.net/card');
    assert(!calls[0].headers.Cookie&&!calls[0].headers.Authorization);
    assert.equal(f.timers.size,0);
  }finally{f.close();}
});

check('canonical equality isolates known www variants from other hosts and paths',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit;
    for(const site of a.sites){
      const base='https://'+site.domain,p='/123-demo.html';
      const plain=base+p,www='https://www.'+site.domain+p;
      for(const expected of [plain,www]){
        for(const actual of [plain,www,p])assert(a.sameCanonical(actual,expected,site),actual+' '+expected);
        for(const actual of [base+'/124-demo.html',base+'/123-DEMO.html',base+p+'/',base+p+'?x=1',base+p+'#other',base+p+'?',base+p+'#',
          'https://sub.'+site.domain+p,'https://'+site.domain+'.example.org'+p,'https://www.www.'+site.domain+p,
          'http://'+site.domain+p,'https://user@'+site.domain+p,'https://'+site.domain+':81'+p,'https://127.0.0.1'+p,'']){
          assert.equal(a.sameCanonical(actual,expected,site),false,actual);
        }
      }
      const other='https://example.org'+p;
      assert(a.sameCanonical(other,other,site));
      assert.equal(a.sameCanonical('https://www.example.org'+p,other,site),false);
      assert.equal(a.sameCanonical(www+'?',plain+'?',site),false);
    }
  }finally{f.close();}
});
check('film and series canonical variants keep independent identity checks',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,site=a.sites[0],label='Тестова назва',imdb='tt1234567',
      href='https://uaserials.my/1-demo.html',canonical='https://www.uaserials.my/1-demo.html',
      row={site,href,label,year:'2023',ids:{imdb}},
      card={title:label,release_date:'2023',imdb_id:imdb,media_type:'movie'},
      html=(c,y,id,title)=>'<link rel="canonical" href="'+c+'"><title>'+title+'</title><h1><span itemprop="name">'+label+'</span></h1>'+
        '<div class="short-header"><a data-text="imdb" href="https://imdb.com/title/'+id+'/"></a></div>'+
        '<div class="short-list"><a href="/year/'+y+'/">'+y+'</a></div>';
    assert(a.verifyFilm({...row},html(canonical,'2023',imdb,label+' (2023)'),card));
    assert(!a.verifyFilm({...row},html(canonical,'2022',imdb,label+' (2022)'),card));
    assert(!a.verifyFilm({...row},html(canonical,'2023','tt7654321',label+' (2023)'),card));
    assert(!a.verifyFilm({...row},html(canonical.replace('1-demo','2-demo'),'2023',imdb,label+' (2023)'),card));
    const meta={title:label,release_date:'2023',media_type:'movie'};
    const numeric={...row,href:href.replace('1-demo','1-demo-2023'),year:'',ambiguousYear:true,ids:{}};
    const verified=html(numeric.href,'2023','',label+' (2023)');
    assert(a.rank(numeric,label,meta)<75);
    for(const body of [verified.replaceAll('2023','2001'),verified.replace('1-demo-2023','2-demo-2023'),verified.replace(label+' (2023)','Серіал '+label+' (2023)')]){
      const candidate={...numeric};
      assert(!a.verifyFilm(candidate,body,meta));assert(candidate.ambiguousYear);
    }
    assert(a.verifyFilm(numeric,verified,meta));assert.equal(numeric.ambiguousYear,false);
    assert.equal(a.rank(numeric,label,meta),125);
    assert(a.checkSeriesPage({...row,season:1},html(canonical,'2023',imdb,'Серіал '+label+' 1 сезон')));
    assert(!a.checkSeriesPage({...row,season:1},html(canonical,'2023',imdb,'Серіал '+label+' 2 сезон')));
    assert(!a.checkSeriesPage({...row,season:1},html(canonical,'2023','tt7654321','Серіал '+label+' 1 сезон')));
    assert(!a.checkSeriesPage({...row,season:1},html(canonical,'2022',imdb,'Серіал '+label+' 1 сезон')));
    const uf=a.sites.find(x=>x.id==='uf'),ur={site:uf,href:'https://uafix.net/films/fixture/'};
    const film=(c,y,n)=>'<link rel="canonical" href="'+c+'"><title>'+n+' ('+y+')</title><h1 id="ftitle">'+n+'</h1>';
    assert(a.uaFilmCard(ur,film('https://www.uafix.net/films/fixture/','2023',label),card));
    assert(!a.uaFilmCard(ur,film('https://www.uafix.net/films/fixture/','2022',label),card));
    assert(!a.uaFilmCard(ur,film('https://www.uafix.net/films/fixture/','2023','Інший фільм'),card));
    assert(!a.uaFilmCard(ur,film('https://www.uafix.net/films/other/','2023',label),card));
  }finally{f.close();}
});
check('shared catalogue path parser preserves metadata-only Filmix results',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,site=a.sites.find(x=>x.id==='fm'),base='https://filmix.gg/';
    const links=['/play/123','https://www.filmix.gg/play/456','/films/123-fixture.html'];
    const rejected=['/play/123?x=1','/play/123#part','/play/123?','/play/123#','/play/0','/play/123/','/films/123-fixture.html?','https://filmix.gg.example.org/play/123','https://user@filmix.gg/play/123'];
    const body=JSON.stringify({posts:links.concat(rejected).map(link=>({link,title:'Тест',year:'2023'}))});
    const rows=a.filmixResults(site,base,body);
    assert.deepEqual(Array.from(rows,x=>x.href),links.map(x=>new URL(x,base).href));
    for(const suffix of ['?','#','?x=1','#fragment'])assert.equal(a.cardPath(base+'play/123'+suffix),'');
    if(old){
      f.w.eval(expose(old));const previous=f.w.audit.filmixResults(f.w.audit.sites.find(x=>x.id==='fm'),base,body);
      assert.equal(JSON.stringify(rows),JSON.stringify(previous));
    }
  }finally{f.close();}
});
check('Filmix catalogue alternate keys and malformed data remain metadata only',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,site=a.sites.find(x=>x.id==='fm'),base='https://filmix.gg/';
    const rows=a.filmixResults(site,base,JSON.stringify({posts:[
      {link:'/play/1',title:'Тест',original_title:'Original One',year:2023},
      {url:'/play/2',title:'Інший',orig_title:'Original Two',year:'2024'},
      {link:'/play/3',title:{toString:false},orig_title:'Original Three',year:{toString:false},imdb_id:{toString:false}},
      {id:4,title:'ID without card',orig_title:'No link'},
      {link:'/play/5',title:{toString:false}},
      {link:'https://foreign.example.org/play/6',title:'Wrong host'},
      {link:'/play/7?token=fixture',title:'Query'},
      {link:'/play/8',title:'Safe',player_links:{movie:[{link:'https://media.example.org/video.mp4'}]}}
    ]}));
    assert.deepEqual(Array.from(rows,x=>x.href),[base+'play/1',base+'play/2',base+'play/3',base+'play/8']);
    assert.deepEqual(Array.from(rows,x=>x.alt),['Original One','Original Two','Original Three','']);
    assert.equal(rows[2].label,'Original Three');assert.equal(rows[2].year,'');assert.equal(rows[2].ids.imdb,undefined);
    assert(!JSON.stringify(rows).includes('media.example.org'));
  }finally{f.close();}
});
check('voice choice survives player reorder and unavailable season without changing host unnecessarily',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit;
    const old={voice:'Дубляж',title:'Дубляж · ashdi.vip · Плеєр 2',host:'ashdi.vip'};
    const reordered={...old,title:'Дубляж · ashdi.vip · Плеєр 1'};
    const other={voice:'Дубляж',title:'Дубляж · hdvbua.pro · Плеєр 2',host:'hdvbua.pro'};
    const unrelated={voice:'Original',title:'Original · ashdi.vip · Плеєр 2',host:'ashdi.vip'};
    const pref={voice:a.groupVoiceKey(old),title:old.title,player:old.host};
    assert.equal(a.preferredGroup([unrelated,other,reordered],pref),reordered);
    assert.equal(a.preferredGroup([other,unrelated],pref),other);
    assert.equal(a.preferredGroup([unrelated],pref),null);
    assert.equal(a.preferredGroup([unrelated,reordered],pref),reordered);
    assert.equal(a.preferredGroup([unrelated,old],{voice:a.voiceKey(old.title),player:old.host}),old);
  }finally{f.close();}
});
check('catalogue hints keep deduplication and strict trust unchanged',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,site=a.sites[0];
    const card={title:'Тестова назва',original_title:'Test title',release_date:'2023',aliases:['Довга Назва','Супергерой']};
    const rows=['Тестова назва / Супер-герой / Інша назва','Тестова назва / Інша назва','Тестова назва / Хибний рік',
      'Тестова назва / режисерська версія'].map((label,i)=>({site,label,year:i===2?'2022':'2023',href:'https://uaserials.my/'+i+'-demo.html'}));
    const actual=a.catalogueAliases(rows,card,a.titleMeta(card));
    assert.deepEqual(Array.from(actual,x=>x.title),['Інша назва']);
    if(old){
      f.w.eval(expose(old));const previous=f.w.audit.catalogueAliases(rows,card,f.w.audit.titleMeta(card));
      assert.equal(JSON.stringify(actual),JSON.stringify(previous));
    }
  }finally{f.close();}
});

// The real Lampa Subscribe API removes exact callback references and sends
// events over a snapshot. The original fixture above also covers old buses
// with follow() only.
function removableBus(target={}){
  return {
    entries:target,
    follow(type,fn){(target[type]??=[]).push(fn);},
    remove(type,fn){const list=target[type]||[],i=list.indexOf(fn);if(i>=0)list.splice(i,1);},
    send(type,e){for(const fn of [...(target[type]||[])])fn(e);},
    count(type){return (target[type]||[]).length;}
  };
}
check('readiness subscription removed on repeated timeout and success',()=>{
  const f=fixture();
  try{
    const bus=removableBus(f.listeners);f.Lampa.Listener=bus;
    f.w.appready=false;
    for(let i=0;i<3;i++){
      f.w.eval(beta);assert.equal(bus.count('app'),1);
      f.flush();assert.equal(bus.count('app'),0);assert.equal(f.w.svitloUaBetaBoot,false);
    }
    f.w.eval(beta);bus.send('app',{type:'ready'});
    assert.equal(bus.count('app'),0);assert.equal(bus.count('full'),1);assert.equal(f.timers.size,0);
    f.w.eval(beta);f.full();assert.equal(bus.count('full'),1);assert.equal(f.$('.view--svitlo-beta').length,1);
  }finally{f.close();}
});
check('readiness moves between replaced event buses',()=>{
  const f=fixture();
  try{
    const oldBus=removableBus(),newBus=removableBus(f.listeners);
    f.w.appready=false;f.Lampa.Listener=oldBus;f.w.eval(beta);
    const stale=oldBus.entries.app[0];
    f.Lampa.Listener=newBus;
    const [id,cb]=f.timers.entries().next().value;f.timers.delete(id);cb();
    assert.equal(oldBus.count('app'),0);assert.equal(newBus.count('app'),1);
    stale({type:'ready'});assert.equal(newBus.count('full'),0);
    newBus.send('app',{type:'ready'});assert.equal(newBus.count('app'),0);
    assert.equal(newBus.count('full'),1);f.full();assert.equal(f.$('.view--svitlo-beta').length,1);
  }finally{f.close();}
});
check('partial full and optional storage subscriptions removed after errors',()=>{
  const f=fixture();
  try{
    const bus=removableBus(f.listeners),follow=bus.follow;
    f.Lampa.Listener=bus;
    bus.follow=(type,fn)=>{follow(type,fn);if(type==='full')throw Error('fixture');};
    for(let i=0;i<3;i++){
      f.w.eval(beta);assert.equal(f.w.svitloUaBetaBoot,false);assert.equal(bus.count('full'),0);
    }
    bus.follow=follow;
    const storage=removableBus(),add=storage.follow;
    storage.follow=(type,fn)=>{add(type,fn);throw Error('fixture');};
    f.Lampa.Storage.listener=storage;
    f.w.eval(beta);f.full();
    assert.equal(bus.count('full'),1);assert.equal(storage.count('change'),0);
    assert.equal(f.$('.view--svitlo-beta').length,1);assert.equal(f.w.svitloUaBetaBoot,true);
  }finally{f.close();}
});
check('successful storage subscription remains singular across duplicate loads',()=>{
  const f=fixture();
  try{
    const bus=removableBus(f.listeners),storage=removableBus();
    f.Lampa.Listener=bus;f.Lampa.Storage.listener=storage;
    f.w.eval(beta);f.w.eval(beta);f.full();
    assert.equal(bus.count('full'),1);assert.equal(storage.count('change'),1);
    f.prefs.svitlo_beta_holiday_motion=true;f.prefs.svitlo_beta_lite_mode=true;
    storage.send('change',{name:'svitlo_beta_lite_mode'});
    assert(!f.$('html').hasClass('sv-holiday-animate'));
  }finally{f.close();}
});
check('cleanup exception cannot strand pending requests',()=>{
  const f=fixture();
  try{
    f.w.AndroidJS={httpReq(){}};
    const cancelled=[],late=[];
    f.Lampa.Reguest=function(){
      this.timeout=()=>{};
      this.clear=()=>cancelled.push(this);
      this.native=(u,ok)=>late.push(ok);
    };
    f.Lampa.Select={show(){},hide(){},opened:()=>true};
    f.w.eval(expose(beta));
    let cleanups=0,callbacks=0;
    const stop=f.w.audit.busy('Test',()=>{},(request,finish,cleanup)=>{
      cleanup(()=>{throw Error('fixture');});
      cleanup(()=>cleanups++);
      for(let i=0;i<2;i++)request('https://example.org/'+i,'',()=>callbacks++);
    });
    stop();stop();for(const ok of late)ok('<p>late</p>');
    assert.equal(cancelled.length,2);assert.equal(cleanups,1);assert.equal(callbacks,0);assert.equal(f.timers.size,0);
    for(const limit of [2,3]){
      late.length=0;f.prefs.svitlo_beta_lite_mode=limit===2;
      const run=(n,fn)=>f.w.audit.busy('test',()=>{},request=>{
        for(let i=0;i<n;i++)request('https://example.org/'+i,'',fn);
      });
      const one=run(limit,()=>{}),two=run(2,()=>assert.fail('cancelled queue'));
      assert.equal(late.length,limit);two();
      let handled=0;
      const three=run(1,()=>handled++);
      assert.equal(late.length,limit);
      late[0]('ok');late[0]('late');
      assert.equal(late.length,limit+1);
      one();late[limit]('ok');three();
      assert.equal(handled,1);assert.equal(f.timers.size,0);
    }
    delete f.w.AndroidJS;
    const calls=[];
    f.w.XMLHttpRequest=function(){
      this.open=(_,u)=>this.url=u;this.send=()=>calls.push(this);this.abort=()=>this.aborted=true;
    };
    const results=[];
    const close=f.w.audit.busy('test',()=>{},request=>{
      for(let i=0;i<3;i++)request('https://uaserials.my/'+i+'-demo.html','',(err,body)=>results.push([err,body]));
    });
    calls[0].onprogress({loaded:3500001});assert(calls[0].aborted);
    for(const [i,x] of calls.entries()){
      x.status=200;x.responseText='ok';x.responseURL=i===1?'https://foreign.example.org/a':x.url;x.onload();
    }
    close();
    assert.deepEqual(results,[['Завелика відповідь',''],['Неприпустиме перенаправлення',''],['','ok']]);
  }finally{f.close();}
});
check('dropping a pending next item releases waiter before cancellation',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));let calls=0;
    const slot={waiter:()=>assert.fail('stale waiter'),busyStop:()=>{
      calls++;assert.equal(slot.waiter,null);assert.equal(view.upcoming,null);
    }},view={upcoming:slot};
    f.w.audit.dropNext(view);f.w.audit.dropNext(view);
    assert.equal(calls,1);assert.equal(slot.waiter,null);
  }finally{f.close();}
});
check('catalogue cache remains bounded by entry count, estimated units and TTL',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,site=a.sites[0];
    let now=1000;f.w.Date.now=()=>now;
    const row={site,href:'https://uaserials.my/1-fixture.html',label:'Тест',alt:'Test',year:'2023',ids:{imdb:'tt1234567',tmdb:'123'}};
    a.cachedRows('normal',[row],100);
    const first=a.cachedRows('normal');assert.equal(first[0].ids.imdb,row.ids.imdb);
    first[0].ids.imdb='tt7654321';assert.equal(a.cachedRows('normal')[0].ids.imdb,row.ids.imdb);
    a.cachedRows('bad',[{...row,ids:{imdb:{unexpected:'object'}}}]);
    assert.equal(a.cachedRows('bad'),null);
    a.cachedRows('huge',[{...row,ids:{imdb:'x'.repeat(500001)}}]);
    assert.equal(a.cachedRows('huge'),null);assert(a.cachedRows('normal'));
    now+=101;assert.equal(a.cachedRows('normal'),null);
    for(let i=0;i<42;i++)a.cachedRows('row'+i,[row]);
    assert.equal(a.cacheSlots().length,40);assert.equal(a.cachedRows('row0'),null);
    f.prefs.svitlo_beta_lite_mode=true;assert(a.cachedRows('row41'));
    assert.equal(a.cacheSlots().length,16);
    const large=Array.from({length:24},()=>({...row,ids:{imdb:'x'.repeat(5000)}}));
    a.cachedRows('large1',large);a.cachedRows('large2',large);
    assert.equal(a.cachedRows('large1'),null);assert(a.cachedRows('large2'));
    assert(a.cacheSlots().reduce((sum,s)=>sum+s.units,0)<=192000);
    assert(a.cacheSlots().length<=16);
  }finally{f.close();}
});

check('numeric titles and paths are not release dates',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,site=a.sites[0],base='https://'+site.domain+'/';
    function row(label,path,info,attr=''){
      return a.parseResults(site,base,'<a class="short-img" href="/'+path+'.html" '+attr+'>'+label+'</a><b>'+info+'</b>')[0];
    }
    for(const [label,path,y] of [['1917','42-1917','2019'],['Blade Runner 2049','43-blade-runner-2049','2017'],['Назва','44-example-2049','2023']]){
      const card={title:label,release_date:y};
      const unknown=row(label,path,'');
      assert.equal(unknown.year,'');assert(unknown.ambiguousYear);
      assert(a.rank(unknown,label,card)<75);
      const known=row(label,path,y);
      assert.equal(known.year,y);assert.equal(a.rank(known,label,card),125);
      const wrong=row(label,path,'1999');
      assert.equal(wrong.year,'1999');assert(a.rank(wrong,label,card)<75);
    }
    assert.equal(row('1917','1-1917','1917 · 2019').year,'2019');
    assert.equal(row('Test','1-test','2018 · 2019').year,'');
    assert.equal(row('Test','1-test','1920×800').year,'');
    assert.equal(row('2017','1-2017','','data-year="2017"').year,'2017');
    assert.equal(row('1','1-test','2019').year,'2019');
    assert.equal(a.pageYear('','1917 (2019)','1917',''),'2019');
    assert.equal(a.pageYear('','Blade Runner 2049 (2017)','Blade Runner 2049',''),'2017');
    assert.equal(a.pageYear('','1917','1917',''),'');
    assert.equal(a.pageYear('2018 · 2019','Test (2017)','Test',''),'');
  }finally{f.close();}
});
check('Unicode title identity and accent hints stay separate',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit;
    const card={title:'Amélie',release_date:'2001'};
    const row={label:'Amelie',alt:'',year:'2001',site:a.sites[0],href:'https://uaserials.my/1-fixture.html'};
    assert.equal(a.norm('Amélie'),a.norm('Ame\u0301lie'));
    assert.notEqual(a.norm('Amélie'),a.norm('Amelie'));
    assert.equal(a.voiceKey('Le Doyén'),String([...('le doy n')].reduce((sum,c)=>(sum*31+c.charCodeAt(0))|0,0)));
    assert.equal(a.rank(row,'Amélie',card),70);
    assert.equal(a.rank({...row,label:'Amélie'},'Amélie',card),125);
    assert.equal(a.norm('東京'),'東京');assert.equal(a.norm('서울'),'서울');
    assert.notEqual(a.norm('東京'),a.norm('大阪'));
    assert(a.rank({...row,label:'大阪'},'東京',{title:'東京',release_date:'2001'})<75);
    // Legacy JS engine without ES2018 Unicode property escapes.
    const oldRegExp=f.w.RegExp;
    f.w.RegExp=function(pattern,flags){if(flags==='gu')throw Error('unsupported');return new oldRegExp(pattern,flags);};
    f.w.eval(expose(beta));
    assert.equal(f.w.audit.norm('東京'),'東京');
    assert.notEqual(f.w.audit.norm('Amélie'),f.w.audit.norm('Amelie'));
    assert.equal(f.w.audit.norm('«Дюна»'),f.w.audit.norm('Дюна'));
    assert.equal(f.w.audit.norm('Дюна · Частина'),f.w.audit.norm('Дюна Частина'));
    assert.equal(f.w.audit.norm('²'),'²');assert.equal(f.w.audit.norm('µ'),'µ');
    f.w.RegExp=oldRegExp;
  }finally{f.close();}
});
check('quality metadata preserves actual heights',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit;
    for(const [label,height] of [['1920×800',800],['3840x1600',1600],['1280×534',534],['800p',800],['1920×800 Full HD',800],['4K',2160],['720p',720],['FULL HD',1080],['9999p',0],['unknown',0]]){
      assert.equal(a.resolution(label),height,label);
    }
    assert.equal(a.topFormat({'800p':'fixture'}),'800p');
    for(const [label,tier] of [['1920×800',1080],['3840x1600',2160],['1280×534',720],['800p',800],['1920×200',200],['800×1920',1920],['unknown',0]]){
      assert.equal(a.qualityClass(label),tier,label);
    }
    assert.equal(a.qualityLabel(2160),'4K');
    const scan=t=>a.inspectHls('','#EXTM3U\n'+t,'https://media.example.org/master.m3u8');
    for(const invalid of ['#EXT-X-VERSION:3','#EXTINF:6,','#EXT-X-STREAM-INF:BANDWIDTH=500',
      '#EXT-X-STREAM-INF:BANDWIDTH=500\nhttp://media.example.org/m.m3u8',
      '#EXTINF:6,\nhttps://127.0.0.1/x.ts','#EXTINF:6,\n../seg.ts\n#EXTINF:1,',
      '#EXT-X-MEDIA:TYPE=AUDIO,URI="http://audio.example.org/a"\n#EXT-X-STREAM-INF:BANDWIDTH=10\nmain',
      '#EXT-X-STREAM-INF:BANDWIDTH=500\nchild\n'.repeat(129),'#'.repeat(8193)+'\n#EXTINF:6,\nseg.ts',
      '#\n'.repeat(32768)+'#EXTINF:6,\nseg.ts'])assert.match(scan(invalid).issue,/Недійсний/);
    assert(!scan('#EXTINF:6.0,\nsegment.ts\n#EXT-X-ENDLIST').issue);
    assert(!scan('#EXT-X-STREAM-INF:BANDWIDTH=1200\nvariant?id=7').issue);
    for(const type of ['AUDIO','SUBTITLES']){
      const result=scan('#EXT-X-MEDIA:TYPE='+type+',URI="track.m3u8"\n#EXT-X-STREAM-INF:RESOLUTION=1280x720\nvideo.m3u8');
      assert(!result.issue);assert.equal(Object.keys(result.formats).length,0);
    }
    const hls=a.inspectHls('','#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=3840x1600\nhi.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=1920x800\nmid.m3u8','https://example.org/master.m3u8');
    assert.deepEqual(Object.keys(hls.formats).sort(),['1600p','800p']);
    assert.equal(a.topFormat(hls.formats,hls.sizes),'4K');
    f.prefs.svitlo_beta_lite_mode=true;f.prefs.svitlo_beta_lite_height='1080';
    assert.equal(a.liteFormat(hls.formats,hls.sizes),'800p');
    const formats={'1072p':'qhd','640p':'fhd','534p':'hd','432p':'low'},sizes={
      '1072p':'2560x1072','640p':'1920x640','534p':'1280x534','432p':'1024x432'
    };
    f.prefs.svitlo_beta_lite_height='720';
    assert.equal(a.liteFormat(formats,sizes),'534p');
    assert.equal(a.liteFormat({'640p':'fhd'},sizes),'');
    f.prefs.svitlo_beta_lite_height='1080';
    assert.equal(a.liteFormat(formats,sizes),'640p');
    assert.equal(a.liteFormat({'1072p':'qhd'},sizes),'');
    assert.equal(a.liteFormat({'1080p':'full','720p':'low'}),'1080p');
    f.prefs.svitlo_beta_lite_mode=false;
    assert.equal(a.liteFormat(formats,sizes),'');
  }finally{f.close();}
});
check('pending preparation access denial does not repeat requests',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit;
    for(const error of ['HTTP 403','HTTP 429','HTTP 451','HTTP 503','HTTP 401']){
      const x={web:'https://example.org/episode'},slot={href:x.web,until:Date.now()+10000};
      const view={upcoming:slot};let result,cleanup,calls=0;
      a.resolveEpisode(view,x,()=>calls++,cb=>cleanup=cb,err=>result=err);
      assert.equal(typeof slot.waiter,'function');
      slot.waiter('',error);
      assert.equal(calls,0);
      assert.equal(result,error);
      cleanup();assert.equal(view.upcoming,null);assert.equal(slot.waiter,null);
    }
  }finally{f.close();}
});
check('pending preparation timeout allows one foreground request only',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit;
    for(const cancelled of [false,true]){
      const x={web:'https://uafix.net/serials/fixture/season-1-episode-2/'},slot={href:x.web,until:Date.now()+10000};
      const view={upcoming:slot};let calls=0,callback,cleanup,result;
      a.resolveEpisode(view,x,(url,ref,cb)=>{calls++;assert.equal(url,x.web);callback=cb;},cb=>cleanup=cb,err=>result=err);
      const waiter=slot.waiter;if(cancelled)cleanup();
      waiter('','Тайм-аут');waiter('','Тайм-аут');
      assert.equal(calls,cancelled?0:1);
      if(callback){callback('Тайм-аут','');assert.equal(result,'Тайм-аут');}
      assert.equal(view.upcoming,null);assert.equal(slot.waiter,null);
    }
  }finally{f.close();}
});
check('collection progress reads existing edition hashes without sharing resume time',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,viewed={};
    let next=0,hashes={},writes=0;
    f.Lampa.Utils={hash:key=>hashes[key]||(hashes[key]=String(++next))};
    f.Lampa.Timeline={view:hash=>{
      const data=viewed[hash]||{percent:0,time:0};
      return {...data,hash,handler:(percent,time)=>{writes++;viewed[hash]={percent,time};}};
    }};
    const c={id:123,title:'Fixture',source:'tmdb',release_date:'2020-01-01'};
    const first=a.timelineFor(c,0,0,'Version A',true);
    assert.equal(a.movieHistory().length,0);
    first.handler(36,180);
    assert.equal(a.collectionTimeline(c,a.movieHistory()),36);
    first.handler(91,500);
    assert.equal(writes,2);assert.equal(a.collectionTimeline(c,a.movieHistory()),91);
    const other=a.timelineFor(c,0,0,'Version B',true);
    assert.notEqual(first.hash,other.hash);assert.equal(other.percent,0);assert.equal(other.time,0);
    other.handler(12,40);
    assert.equal(a.collectionTimeline(c,a.movieHistory()),91);
    assert.equal(a.collectionTimeline({...c,id:124},a.movieHistory()),0);
    assert.equal(a.collectionTimeline({...c,release_date:'2021-01-01'},a.movieHistory()),0);
    // Another profile has no Timeline values even when the hash list exists.
    Object.keys(viewed).forEach(k=>delete viewed[k]);
    assert.equal(a.collectionTimeline(c,a.movieHistory()),0);
    assert(!f.prefs.svitlo_beta_film_timeline_keys.includes('Version'));
    f.prefs.svitlo_beta_film_timeline_keys='malformed';
    assert.equal(a.movieHistory().length,0);
  }finally{f.close();}
});

check('cross-script spelling suggestions never become verified matches',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit;
    const card={title:'Дорохедоро',first_air_date:'2020',media_type:'tv'},row={label:'Dorohedoro',alt:'',year:'2020',site:a.sites[0],href:'https://uaserials.my/1-fixture.html'};
    assert.equal(a.rank(row,card.title,card),60);
    assert.equal(a.rank({...row,year:'2016'},card.title,card),60);
    assert.equal(a.rank({...row,label:'Doro Hedoro'},card.title,card),0);
    assert.equal(a.spellingHint('Дорoхедоро'),null);
    assert.equal(a.spellingHint('abc'),null);
    assert.equal(a.rank({...row,label:'Дорохедоро'},card.title,card),125);
  }finally{f.close();}
});
check('TMDB title metadata guards identity, language, length and field',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,card={id:42,source:'tmdb',media_type:'movie'};
    const t=(lang,country,title)=>({iso_639_1:lang,iso_3166_1:country,data:{title}});
    const data={id:42,translations:[t('en','AU','Title'),t('uk','UA','Назва'),t('en','US','Title'),t('fr','FR','Autre'),t('en','US','<img>'),t('en','US','https://example.org'),t('en','US','x'.repeat(181)),{iso_639_1:'en',data:{name:'Wrong field'}}]};
    assert.equal(a.translationKey(card),'movie/42');
    assert.deepEqual(Array.from(a.translationTitles(card,data)),['Назва','Title']);
    for(const invalid of [{...card,id:'42/abc'},{...card,source:'cub'},{...card,adult:true},{...card,softcore:true},{...card,media_type:'person'}])assert.equal(a.translationKey(invalid),'');
    assert.deepEqual(Array.from(a.translationTitles(card,{...data,id:43})),[]);
    assert.equal(a.translationKey({...card,media_type:'tv'}),'tv/42');
    assert.deepEqual(Array.from(a.translationTitles({...card,media_type:'tv'},data)),['Wrong field']);
    f.prefs.parental_control=true;assert.equal(a.translationKey(card),'');
  }finally{f.close();}
});
check('explicit TMDB metadata request caches success, ignores late callbacks, retries only on user action',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,card={id:42,source:'tmdb',media_type:'movie'},requests=[],results=[];let stop,now=1000;
    f.w.Date.now=()=>now;
    f.Lampa.Api={sources:{tmdb:{get:(path,params,ok,fail)=>requests.push({path,ok,fail})}}};
    const run=(c=card)=>a.loadTranslations(c,(list,error)=>results.push({list:Array.from(list),error}),cb=>stop=cb);
    const data={id:42,translations:[{iso_639_1:'uk',data:{title:'Назва'}}]};
    run();assert.equal(requests[0].path,'movie/42/translations');stop();requests[0].ok(data);assert.equal(results.length,0);
    run();f.flush();assert.equal(results[0].error,'Тайм-аут TMDB');requests[1].ok(data);assert.equal(results.length,1);
    run();requests[2].ok(data);requests[2].fail();assert.equal(results.length,2);assert.deepEqual(results[1].list,['Назва']);
    run();assert.equal(requests.length,3);assert.deepEqual(results[2].list,['Назва']);
    now+=600001;run();assert.equal(requests.length,4);requests[3].fail();assert.match(results[3].error,/Не вдалося/);
    run();assert.equal(requests.length,5);stop();
    run({...card,source:'cub'});assert.equal(requests.length,5);
    assert.equal(f.timers.size,0);
  }finally{f.close();}
});
check('resume stays in the selected season and never skips absent or ambiguous episodes',()=>{
  const f=fixture();
  try{
    f.w.eval(expose(beta));const a=f.w.audit,r=(num,percent,updated)=>({num,percent,updated});
    assert.equal(a.resumeEpisode([r(1,96,10),r(2,0,0)]).num,2);
    assert.equal(a.resumeEpisode([r(1,100,10),r(3,0,0)]),null);
    assert.equal(a.resumeEpisode([r(1,100,10),r(2,100,20)]),null);
    assert.equal(a.resumeEpisode([r(1,100,10),r(2,40,20)]).num,2);
    assert.equal(a.resumeEpisode([r(1,90,0),r(2,0,0)]).num,2);
    assert.equal(a.resumeEpisode([r(1,90,1),r(2,0,0),r(2,0,0)]),null);
    assert.equal(a.resumeEpisode([r(1,0,0),r(2,0,0)]),null);
  }finally{f.close();}
});
