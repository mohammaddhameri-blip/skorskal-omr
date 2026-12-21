import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{createCanvas,loadImage}=require('@napi-rs/canvas');
import {buildTemplate,sheetSVG,splitCount} from './sheet.js';
import {findAnchors,straighten,analyze} from './vision.js';
globalThis.document={createElement:()=>createCanvas(1,1)};
const base=JSON.parse(readFileSync(new URL('./template.json',import.meta.url)));
assert.equal(splitCount(10),5);assert.equal(splitCount(20),10);assert.equal(splitCount(25),15);
assert.equal(buildTemplate(base,{count:20}).settings.layout,'fit');
let tested=0;
const layout=process.argv[2]||'fit';assert.ok(['fit','fit-v1','original'].includes(layout));
for(const count of [1,10,20,25,40,60])for(const options of [2,3,4,5])for(const shape of ['circle','oval']){
const t=buildTemplate(base,{count,options,shape,layout}),cv=createCanvas(1191,1684),ctx=cv.getContext('2d');
if(layout!=='original'){
  for(const row of Object.values(t.questions))for(const b of Object.values(row.bubbles)){
    assert.ok(b.x-b.rx>t.anchors.top_left.x+10&&b.x+b.rx<t.anchors.top_right.x-10);
    assert.ok(b.y+b.ry<t.anchors.top_left.y-10&&b.y-b.ry>t.anchors.bottom_left.y+10);
  }
  if(count===20){assert.ok(Math.abs(t.questions[10].bubbles.A.y-t.questions[1].bubbles.A.y)>550);assert.ok(t.questions[1].bubbles.A.ry>8);}
}
const svg=sheetSVG(t);
assert.ok(!svg.includes('Auto-fit'),'No extra text in printed footer');
if(layout==='fit' && t.split<count){
  const left=t.questions[t.split].bubbles['ABCDE'[options-1]];
  const right=t.questions[t.split+1];
  // Conservative 2-digit number width is 1.3 times its font size.
  const gutter=right.number_x-t.typography.number*1.3-(left.x+left.rx);
  assert.ok(gutter>45,`clear centre gap ${count}/${options}/${shape}: ${gutter}`);
  const prior=buildTemplate(base,{count,options,shape,layout:'fit-v1'});
  assert.deepEqual(t.anchors,prior.anchors);
  assert.equal(left.y,prior.questions[t.split].bubbles['ABCDE'[options-1]].y);
}
const img=await loadImage(Buffer.from(svg));ctx.drawImage(img,0,0,cv.width,cv.height);
const blank=analyze(straighten(cv,findAnchors(cv).corners,t),t);assert.ok(Object.values(blank.answers).every(a=>a.status==='blank'),`blank ${count}/${options}/${shape}`);
for(const [q,row] of Object.entries(t.questions)){const b=row.bubbles['ABCDE'[(q-1)%options]],scale=cv.width/t.page.width_pt;ctx.beginPath();ctx.ellipse(b.x*scale,(t.page.height_pt-b.y)*scale,(b.rx||b.radius_pt)*scale*.85,(b.ry||b.radius_pt)*scale*.85,0,0,Math.PI*2);ctx.fill();}
const scanned=analyze(straighten(cv,findAnchors(cv).corners,t),t);
for(const [q,a] of Object.entries(scanned.answers))assert.equal(a.answer,'ABCDE'[(q-1)%options],`${count}/${options}/${shape} Q${q}: ${JSON.stringify(a)}`);tested++;
}
console.log(`Passed ${tested} ${layout} sheet configurations: blank + shaded recognition, anchors and legacy geometry.`);


