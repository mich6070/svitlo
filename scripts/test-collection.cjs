// Offline fixtures: collection metadata, not media or real catalogue content.
'use strict';
const assert=require('node:assert/strict');
const {newApp,beta}=require('./test-speed.cjs');
const ids=[553131,553132,553133,553134];
const parts=ids.map((id,i)=>({id,title:'Тест швидкості '+(i+1),original_title:'Test '+(i+1),release_date:('202'+(i+1))+'-01-01',poster_path:'/test'+i+'.jpg',backdrop_path:'/bg'+i+'.jpg',media_type:'movie'}));
const collection={id:86701,name:'Тестова колекція',results:[parts[2],parts[0],parts[3],parts[1],parts[0]],parts:[...parts,{id:8888,title:'НЕ ПОКАЗУВАТИ',release_date:'2021-01-01'}]};
const card={...parts[2],source:'tmdb',belongs_to_collection:{id:collection.id,name:collection.name}};
const url='https://media.example.org/film.mp4';
function fixture(mode,kind='provided',override={},raw=collection){
  const received=[],options={stack:true};
  if(kind==='provided'||kind==='lite'||kind==='disabled'||kind==='parental'||kind==='blocked'||kind==='mismatch'||kind==='filtered'||kind==='problem'||kind==='series')options.collection=raw;
  const app=newApp(mode,kind==='series'?'tvCollection':'collection',o=>{
    if(o.q){o.ok(parts.map(p=>'<a class="short-img" href="/filmy/'+p.id+'-demo.html">'+p.title+'</a><b>'+p.release_date.slice(0,4)+'</b>').join(''));return true;}
    if(o.path.endsWith('demo.html')){
      if(kind==='problem'){o.fail(403);return true;}
      o.ok('<iframe src="https://hdvbua.pro/embed/1"></iframe>');return true;
    }
    if(o.path==='/embed/1'){o.ok('file:"'+url+'"');return true;}
  },{...card,...override},options);
  const {w,prefs}=app;
  if(kind==='disabled')prefs.svitlo_beta_collections=false;
  if(kind==='lite'||kind==='lazy')prefs.svitlo_beta_lite_mode=true;
  if(kind==='parental')w.Lampa.ParentalControl={enabled:()=>true};
  if(['provided','lite','fallback','lazy','failure','late','mismatch','filtered','blocked','discover','discoverNone','discoverFail','discoverWrong','discoverLate','pending','missingId','refresh'].includes(kind)){
    w.Lampa.Api={sources:{tmdb:{get:(path,params,ok,fail)=>received.push({path,ok,fail})}}};
  }
  w.Lampa.Timeline.view=hash=>({hash,percent:hash.includes('553132')?36:hash.includes('553133')?96:0});
  return {app,received};
}
function rail(app,screen=app.screen){return app.$(screen.render(true)).find('.sv-collection-rail');}
function section(app,screen=app.screen){return app.$(screen.render(true)).find('.sv-collection');}
function checkRail(app){
  const r=rail(app);
  assert.deepEqual(r.children().toArray().map(e=>Number(e.getAttribute('data-movie'))),ids);
  assert.equal(r.find('.sv-current').attr('data-movie'),'553133');
  assert.equal(r.find('[data-movie=553132] .sv-collection-status').text(),'Прогрес 36%');
  assert.equal(r.find('[data-movie=553133] .sv-collection-status').text(),'Переглянуто');
  assert.match(section(app).find('.sv-collection-hint').text(),/Наступна частина: Тест швидкості 4/);
  assert.equal(r.find('[data-movie=553131] .sv-collection-status').text(),'Немає історії');
  assert.equal(section(app).find('.sv-collection-title').text(),'Фільмова колекція · Тестова колекція');
}
function normal(mode){
  const {app,received}=fixture(mode);
  const {$,enter,played,pushes}=app;
  try{
    app.open();assert.equal(received.length,0);checkRail(app);
    assert.equal(rail(app).find('img').first().attr('src'),'https://image.tmdb.org/t/p/w342/test0.jpg');
    assert(!app.calls.some(o=>o.q&&o.q.includes('Тест швидкості 1')));
    assert.equal(played.length,0);
    const prev=app.screen;app.move('down');assert.equal(app.focus.getAttribute('data-movie'),'553131');
    app.move('right');assert.equal(app.focus.getAttribute('data-movie'),'553132');
    $(app.focus).trigger('hover:enter');
    assert.equal(pushes.length,2);assert.equal(pushes[1].movie.id,553132);
    assert.equal(pushes[1].svCollection.id,collection.id);
    assert.equal(app.screen===prev,false);
    assert.equal(rail(app).find('.sv-current').attr('data-movie'),'553132');
    assert.equal(played.length,0);
    $(app.screen.render(true)).find('.sv-tile').first().trigger('hover:enter');app.pick('▶');
    assert.equal(played[0].url,url);
    app.back();assert.equal(app.screen,prev);
    assert.equal(app.focus.getAttribute('data-movie'),'553132');
    checkRail(app);
  }finally{app.close();}
}
function lite(mode,withData){
  const {app,received}=fixture(mode,withData?'lite':'lazy');
  try{
    app.open();
    assert.equal(received.length,0);
    assert.equal(rail(app).children().length,0);assert.notEqual(section(app).css('display'),'none');
    app.move('down');assert(app.focus.classList.contains('sv-collection-toggle'));
    app.$(app.focus).trigger('hover:enter');
    if(!withData){
      assert.equal(received.length,1);assert.equal(received[0].path,'collection/86701');received[0].ok(collection);
    }
    checkRail(app);
    assert.equal(rail(app).find('img').first().attr('src'),'https://image.tmdb.org/t/p/w185/test0.jpg');
    assert.equal(rail(app).find('img').first().attr('decoding'),'async');
    app.enter('.sv-collection-toggle');assert.equal(rail(app).children().length,0);
    app.enter('.sv-collection-toggle');checkRail(app);
    assert.equal(received.length,withData?0:1);
  }finally{app.close();}
}
function fallback(mode,kind){
  const {app,received}=fixture(mode,kind);
  try{
    app.open();assert.equal(received.length,1);assert.equal(received[0].path,'collection/86701');
    if(kind==='late'){
      app.back();received[0].ok(collection);assert.equal(app.$('.sv-collection-item').length,0);
    }else if(kind==='failure'){
      received[0].fail();assert.equal(section(app).css('display'),'none');
      assert.equal(app.$('.sv-tile').length,1);
    }else{
      received[0].ok({...collection,results:undefined,parts:parts});checkRail(app);
    }
  }finally{app.close();}
}
function hidden(mode,kind,override={},raw=collection){
  const {app,received}=fixture(mode,kind,override,raw);
  try{
    app.open();assert.equal(section(app).css('display'),'none');assert.equal(received.length,0);assert.equal(rail(app).children().length,0);
  }finally{app.close();}
}
function problem(mode){
  const {app}=fixture(mode,'problem');
  try{
    app.open();assert.equal(app.$('.sv-problem').length,1);checkRail(app);
    assert.notEqual(section(app).css('display'),'none');
    app.move('down');assert.equal(app.focus.getAttribute('data-movie'),'553131');
  }finally{app.close();}
}
function discover(mode,kind){
  const {app,received}=fixture(mode,kind,{belongs_to_collection:undefined});
  try{
    Object.defineProperty(app.w,'innerWidth',{value:390,configurable:true});
    Object.defineProperty(app.w,'innerHeight',{value:844,configurable:true});
    app.open();
    const button=app.$('.sv-collection-open');
    assert.equal(button.length,1);assert.equal(button.text(),'Колекція');
    assert.equal(received.length,0);
    const before=app.calls.length;
    app.enter('.sv-collection-open');
    assert.equal(received.length,1);assert.equal(received[0].path,'movie/553133');
    app.enter('.sv-collection-open');assert.equal(received.length,1);
    if(kind==='discoverLate'){
      app.back();received[0].ok(card);assert.equal(received.length,1);return;
    }
    if(kind==='discoverNone'){
      received[0].ok({...card,belongs_to_collection:null});
      assert.match(app.notified.at(-1),/не належить до колекції/);
    }else if(kind==='discoverFail'){
      received[0].fail();assert.match(app.notified.at(-1),/Не вдалося отримати метадані/);
    }else if(kind==='discoverWrong'){
      received[0].ok({...card,id:999999});assert.match(app.notified.at(-1),/Не вдалося підтвердити/);
    }else{
      received[0].ok(card);assert.equal(received.length,2);assert.equal(received[1].path,'collection/86701');
      received[1].ok(kind==='missingId'?{...collection,id:undefined}:collection);
      checkRail(app);assert.equal(button.text(),'Колекція · 4');
      assert.equal(app.focus.getAttribute('data-movie'),'553131');
    }
    assert.equal(app.calls.length,before);
    assert.equal(app.played.length,0);
  }finally{app.close();}
}
function direct(mode,kind){
  const {app,received}=fixture(mode,kind);
  try{
    app.open();
    if(kind==='pending'){
      assert.equal(received.length,1);app.enter('.sv-collection-open');assert.equal(received.length,1);
      received[0].ok(collection);
    }else app.enter('.sv-collection-open');
    checkRail(app);assert.equal(app.focus.getAttribute('data-movie'),'553131');
  }finally{app.close();}
}
function refresh(mode){
  const {app,received}=fixture(mode,'refresh',{belongs_to_collection:undefined});
  try{
    app.refresh({movie:card,collection});app.refresh({movie:card});
    assert.equal(app.$('.view--svitlo-beta').length,1);
    app.open();assert.equal(received.length,0);checkRail(app);
  }finally{app.close();}
}
function buttonUnavailable(mode,kind,override,raw){
  const {app,received}=fixture(mode,kind,override,raw);
  try{
    app.open();
    if(['disabled','parental','blocked','series'].includes(kind)){assert.equal(app.$('.sv-collection-open').length,0);return;}
    app.enter('.sv-collection-open');assert.equal(received.length,0);assert(app.notified.at(-1));
  }finally{app.close();}
}
function run(mode,name,fn){try{fn();console.log('PASS collection',mode,name);}catch(e){console.error('FAIL collection',mode,name,e);process.exitCode=1;}}
for(const mode of ['web','android']){
  run(mode,'provided navigate and return',()=>normal(mode));
  run(mode,'lite provided collapse',()=>lite(mode,true));
  run(mode,'lite lazy metadata',()=>lite(mode,false));
  for(const kind of ['fallback','failure','late'])run(mode,kind,()=>fallback(mode,kind));
  run(mode,'disabled',()=>hidden(mode,'disabled'));
  run(mode,'parental control',()=>hidden(mode,'parental'));
  run(mode,'adult current',()=>hidden(mode,'blocked',{adult:true}));
  run(mode,'wrong collection id',()=>hidden(mode,'mismatch',{}, {...collection,id:999}));
  run(mode,'filtered results empty, no raw parts',()=>hidden(mode,'filtered',{}, {...collection,results:[]}));
  run(mode,'non-member',()=>hidden(mode,'provided',{id:777777}));
  run(mode,'series untouched',()=>hidden(mode,'series'));
  run(mode,'no collection or api',()=>hidden(mode,'none',{belongs_to_collection:undefined}));
  run(mode,'available when player fails',()=>problem(mode));
  for(const kind of ['discover','discoverNone','discoverFail','discoverWrong','discoverLate','missingId'])run(mode,kind,()=>discover(mode,kind));
  for(const kind of ['provided','pending'])run(mode,'visible button '+kind,()=>direct(mode,kind));
  run(mode,'full card refresh',()=>refresh(mode));
  for(const kind of ['disabled','parental','series'])run(mode,'button forbidden '+kind,()=>buttonUnavailable(mode,kind));
  run(mode,'button forbidden adult',()=>buttonUnavailable(mode,'blocked',{adult:true}));
  run(mode,'no api explained',()=>buttonUnavailable(mode,'none',{belongs_to_collection:undefined}));
  run(mode,'filtered data not refetched',()=>buttonUnavailable(mode,'filtered',{}, {...collection,results:[]}));
}
