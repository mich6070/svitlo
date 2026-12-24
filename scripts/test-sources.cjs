// Source selection is local to each release channel. All network calls fail locally.
'use strict';
const assert = require('node:assert/strict');
const {JSDOM} = require('jsdom');
const fs = require('node:fs'), path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,'../docs',name+'.js'),'utf8');
const beta = read('beta'), stable = read('ua');
const restore = 'Увімкнути типові джерела β';
function check(mode,scenario){
  const dom=new JSDOM('<div id="page"><div class="buttons--container"></div></div>',{
    url:'https://app.example.org/',runScripts:'outside-only'
  });
  const w=dom.window,$=w.$=require('jquery')(w);
  const old={svitlo_ua_us:'false',svitlo_ua_kt:false,svitlo_ua_uf:0,svitlo_ua_ua:'off',
    svitlo_ua_host_uf:'old.invalid',svitlo_ua_last:'ua'};
  const prefs={...old,svitlo_beta_last:'kt',svitlo_beta_ask:false,svitlo_beta_season_254630:1};
  const migrated=scenario.startsWith('repair');
  if(migrated)Object.assign(prefs,{
    svitlo_beta_us:false,svitlo_beta_uf:'false',svitlo_beta_at:false,
    svitlo_beta_en:false,svitlo_beta_host_en:'custom.invalid'
  });
  const reads=[],writes=[],listeners=[],components={},hosts=[],parameters=[];
  let select,keys,screen;
  function request(raw){
    const u=new URL(raw);
    hosts.push(u.searchParams.get('site')||u.hostname);
  }
  function openMore(){ $('.sv-opts').trigger('hover:enter');assert.equal(select.title,'Ще'); }
  function find(label){return select.items.find(row=>row.title===label);}
  function choose(label){
    const item=find(label);assert(item,'Missing '+label);
    const menu=select;select=null;menu.onSelect(item);
  }
  w.appready=true;
  w.Lampa={
    Storage:{get:(k,d)=>{reads.push(k);return prefs[k]??d;},set:(k,v)=>{writes.push(k);prefs[k]=v;}},
    SettingsApi:{addComponent(){},addParam:p=>parameters.push(p)},
    Listener:{follow:(_,f)=>listeners.push(f)},Component:{add:(name,c)=>components[name]=c},
    Activity:{push:o=>{
      screen=new components[o.component](o);screen.activity={loader(){}};
      screen.create();$('body').append(screen.render(true));screen.start();
    }},
    Controller:{add:(_,c)=>keys=c,enabled:()=>({name:'content'}),collectionSet(){},
      collectionFocus:e=>$(e).trigger('hover:focus'),toggle:()=>keys.toggle()},
    Select:{show:m=>select=m,hide:()=>select=null,opened:()=>!!select},
    Reguest:function(){
      this.timeout=this.clear=()=>{};
      this.native=(url,ok,fail)=>{request(url);fail({status:403});};
    }
  };
  if(mode==='android')w.AndroidJS={httpReq(){}};
  else w.XMLHttpRequest=function(){
    this.open=(_,u)=>this.url=u;this.abort=()=>{};
    this.send=()=>{request(this.url);this.status=403;this.onload();};
  };
  try{
    const scripts=scenario==='betaOnly'?[beta]:scenario==='betaFirst'?[beta,stable]:[stable,beta];
    for(const script of scripts)w.eval(script);
    const toggles=parameters.filter(p=>p.component==='svitlo_beta'&&/^svitlo_beta_[a-z]{2}$/.test(p.param.name));
    assert.equal(toggles.length,12);assert.equal(toggles.filter(x=>x.param.default).length,10);
    assert.deepEqual(writes,[]);
    const card={id:254630,source:'tmdb',media_type:'tv',name:'12 12 12',original_name:'12 12 12',first_air_date:'2026'};
    for(const fn of listeners)fn({type:'complite',object:{activity:{render:()=>$('#page')}},data:{movie:card}});
    $('.view--svitlo-beta').trigger('hover:enter');
    assert.equal($('.sv-tile').length,migrated?0:8);
    assert.equal(hosts.includes('uaserials.my'),!migrated);
    assert(hosts.includes('kinotron.tv')&&hosts.includes('uafilm.online'));
    assert(!hosts.includes('old.invalid')&&!hosts.includes('custom.invalid'));
    openMore();
    if(scenario!=='repairMore'){
      choose('Джерела й діагностика');
      assert(select.title.includes(w.svitloUaBetaBuild));
      assert(select.title.includes((migrated?'7':'10')+' із 12'));
      assert.equal(select.items.filter(row=>/^[✓○]/.test(row.title)).length,12);
    }
    if(migrated){
      assert.equal(find(restore).subtitle,'UASerials, UAFlix');
      assert.deepEqual(writes,[]);
      choose(restore);
      assert.equal($('.sv-tile').length,8);
      assert(hosts.includes('uaserials.my'));
      assert.deepEqual(writes.sort(),['svitlo_beta_uf','svitlo_beta_us']);
      assert.equal(prefs.svitlo_beta_en,false);assert.equal(prefs.svitlo_beta_host_en,'custom.invalid');
      assert.equal(prefs.svitlo_beta_at,false);assert.equal(prefs.svitlo_beta_ask,false);
      openMore();assert(!find(restore));
    }else{
      assert(!find(restore));assert.deepEqual(writes,[]);
      choose('✓ UAFlix');
      assert.deepEqual(writes,['svitlo_beta_uf']);
      assert.equal(prefs.svitlo_beta_uf,false);
      assert.equal(find(restore).subtitle,'UAFlix');
    }
    assert.equal(prefs.svitlo_beta_last,'kt');assert.equal(prefs.svitlo_beta_season_254630,1);
    assert.deepEqual(reads.filter(k=>k.startsWith('svitlo_ua_')),[]);
    for(const [k,v] of Object.entries(old))assert.equal(prefs[k],v);
  }finally{w.close();}
}
for(const mode of ['web','android'])for(const scenario of ['betaOnly','betaFirst','stableFirst','repairMore','repairDiagnostics']){
  check(mode,scenario);console.log('PASS',mode,scenario);
}
