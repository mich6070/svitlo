// Festive icon integration. No provider, external script or video is loaded.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const beta=fs.readFileSync(path.join(__dirname,'../docs/beta.js'),'utf8');
function test(mode){
  const dom=new JSDOM('<main><div class="buttons--container"></div></main><aside></aside>',{runScripts:'outside-only'});
  const w=dom.window,$=w.$=require('jquery')(w),prefs={},listeners={},storage=[],params=[];
  let component;
  const p='svitlo_beta_',html=w.document.documentElement;
  if(mode==='lite')prefs[p+'lite_mode']=true;
  if(mode==='disabled')prefs[p+'holiday_motion']=false;
  if(mode==='android')w.AndroidJS={httpReq(){}};
  w.appready=true;
  w.Lampa={
    Storage:{get:(k,d)=>prefs[k]??d,set:(k,v)=>{prefs[k]=v;storage.forEach(cb=>cb({name:k,value:v}));}},
    Listener:{follow:(type,cb)=>listeners[type]=cb},
    Controller:{enabled:()=>({name:'content'})},
    SettingsApi:{addComponent:c=>component=c,addParam:c=>params.push(c)}
  };
  if(mode!=='legacy')w.Lampa.Storage.listener={follow:(event,cb)=>{assert.equal(event,'change');storage.push(cb);}};
  function card(){
    listeners.full({type:'complite',data:{movie:{title:'Тест'}},object:{activity:{render:()=>$('main')}}});
    return $('.view--svitlo-beta .sv-holiday-icon');
  }
  const active=()=>html.classList.contains('sv-holiday-animate');
  const set=(name,value)=>w.Lampa.Storage.set(p+name,value);
  try{
    w.eval(beta);
    const svg=card();
    assert.equal(svg.length,1);assert.equal(svg.attr('viewBox'),'0 0 32 32');
    assert.equal(svg.find('.sv-holiday-star').length,1);
    assert.equal(svg.find('.sv-holiday-snow-a, .sv-holiday-snow-b').length,2);
    assert.equal(svg.find('image,script,animate,animateTransform').length,0);
    assert.equal(card().length,1,'do not duplicate the button');
    assert.equal(active(),mode!=='lite'&&mode!=='disabled'&&mode!=='android');
    $('aside').html(component.icon);
    assert.equal($('aside .sv-holiday-icon').length,1);
    assert.equal(params.find(x=>x.param.name===p+'holiday_motion').param.default,mode!=='android');
    const css=$('#svitlo-holiday-style').text();
    assert.match(css,/prefers-reduced-motion:reduce/);
    assert.match(css,/html\.sv-holiday-animate .sv-holiday-icon/);
    assert.equal($('#svitlo-holiday-style').length,1);
    // UI no-motion continues to control cards, not the requested festive animation.
    set('no_motion',true);set('holiday_motion',true);set('lite_mode',false);
    if(mode==='legacy')card();
    assert.equal(active(),true);
    set('lite_mode',true);if(mode==='legacy')card();
    assert.equal(active(),false,'Lite disables animation immediately (or next full event on legacy)');
    set('lite_mode',false);if(mode==='legacy')card();
    assert.equal(active(),true);
    set('holiday_motion',false);if(mode==='legacy')card();
    assert.equal(active(),false);
    assert.equal($('.sv-holiday-icon').length,2,'static icon still visible everywhere');
  }finally{w.close();}
}
for(const mode of ['web','android','lite','disabled','legacy']){
  test(mode);console.log('PASS festive icon',mode);
}
