// Shared film/episode tile rendering on both transports, offline fixtures only.
'use strict';
const assert=require('node:assert/strict');
const {newApp,beta}=require('./test-speed.cjs');
const media='https://media.example.org/';
const image='https://image.tmdb.org/t/p/';
const base={backdrop_path:'/landscape.jpg',poster_path:'/poster.jpg',runtime:102};
const stream='file:"[1080p]'+media+'high.mp4,[720p]'+media+'low.mp4"';
function fixture(mode,scenario,card){
  return newApp(mode,scenario,o=>{
    if(o.path.endsWith('demo.html')){o.ok('<iframe src="https://hdvbua.pro/embed/1"></iframe>');return true;}
    if(o.path==='/embed/1'){
      o.ok(scenario.startsWith('tv')?'file:'+JSON.stringify([{title:'Сезон 1',folder:[1,2].map(n=>({title:'Серія '+n,file:media+n+'.mp4'}))}]):stream);
      return true;
    }
  },card);
}
function movie(mode,variant){
  const app=fixture(mode,'movieLayout',variant==='missing'?{runtime:102}:base);
  const {$,w,prefs,enter,pick,played}=app;
  try {
    if(variant==='lite')prefs.svitlo_beta_lite_mode=true;
    w.Lampa.Timeline.view=hash=>({hash,percent:variant==='resume'?42:variant==='done'?100:0});
    app.open();
    const tile=$('.sv-tile'),cut=tile.find('.sv-cut'),img=cut.find('img');
    assert.equal(tile.length,1);assert.equal($('.sv-single').length,0);
    assert.equal($('.sv-seasons').css('display'),'none');
    assert.equal($('.sv-num').text(),'');
    assert.equal(tile.css('display'),'block');
    assert.equal(cut.find('.sv-play').css('display'),'flex');
    assert.equal(tile.find('.sv-meta').text(),'UASerials · 102 хв');
    assert.equal(tile.find('.sv-badges').text(),'1080p');
    if(variant==='missing'){
      assert(!img.attr('src'));assert.equal(img.css('display'),'none');
    }else{
      assert.equal(img.attr('src'),image+(variant==='lite'?'w780':'w1280')+'/landscape.jpg');
      assert.equal(img.attr('src'),$('.sv-art').attr('src'));
      assert.equal(img.attr('loading'),'lazy');
      if(variant==='lite'){
        assert.equal(img.attr('decoding'),'async');assert($('.sv-screen').hasClass('sv-no-motion'));
      }
      img.trigger('error');
      assert.equal(img.attr('src'),image+(variant==='lite'?'w342':'w500')+'/poster.jpg');
      img.trigger('error');assert.equal(img.css('display'),'none');
    }
    assert.equal(tile.find('.sv-name').text(),variant==='resume'?'Продовжити · 42%':variant==='done'?'Переглянути ще раз':'Дивитися фільм');
    if(variant==='resume')assert.equal(cut.find('.sv-read').css('width'),'42%');
    if(variant==='done')assert.equal(cut.find('.sv-done').length,1);
    assert.equal(played.length,0);assert.equal(app.focus,tile[0]);
    enter('.sv-tile');pick('720p');assert.equal(played[0].url,media+'low.mp4');
    assert.equal(played[0].episode,undefined);assert.equal(played[0].season,undefined);
  }finally{app.close();}
}
function series(mode){
  const app=fixture(mode,'tvLayout',base);
  try{
    const {$,enter,pick,played}=app;
    app.open();
    assert.equal($('.sv-tile').length,2);
    assert.notEqual($('.sv-seasons').css('display'),'none');
    assert.equal($('.sv-tabs .sv-btn').length,1);
    assert.deepEqual($('.sv-num').toArray().map(e=>$(e).text()),['1','2']);
    assert.equal($('.sv-cut img').first().attr('src'),image+'w1280/landscape.jpg');
    enter('[data-episode="2"]');pick('▶');
    assert.equal(played[0].url,media+'2.mp4');assert.equal(played[0].episode,2);assert.equal(played[0].season,1);
  }finally{app.close();}
}
assert(!beta.includes('sv-single'));
assert.match(beta,/\.sv-cut\{position:relative;overflow:hidden;padding-bottom:56\.25%/);
assert.match(beta,/\.sv-tile\{display:block;position:relative;width:25%/);
assert.match(beta,/\.sv-tile\{width:50%/);
for(const mode of ['web','android']){
  for(const variant of ['normal','lite','resume','done','missing']){
    movie(mode,variant);console.log('PASS shared movie tile',mode,variant);
  }
  series(mode);console.log('PASS shared episode tile',mode);
}
