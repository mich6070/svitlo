// Parse installable Lampa scripts with the ES5 grammar used by older TVs.
'use strict';
const fs=require('node:fs'),path=require('node:path'),acorn=require('acorn');
for(const file of ['ua.js','beta.js']){
  acorn.parse(fs.readFileSync(path.join(__dirname,'../docs',file),'utf8'),{ecmaVersion:5});
  console.log('PASS syntax ES5',file);
}
