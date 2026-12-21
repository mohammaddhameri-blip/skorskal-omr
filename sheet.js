// One geometry definition drives printing, previews and recognition.
export function settings(value={}) {
  return {count:Math.max(1,Math.min(60,Math.round(Number(value.count)||20))),options:Math.max(2,Math.min(5,Math.round(Number(value.options)||4))),shape:value.shape==='oval'?'oval':'circle',layout:['original','fit-v1'].includes(value.layout)?value.layout:'fit'};
}
export function splitCount(n){return n<=5?Math.ceil(n/2):Math.min(n,Math.ceil(n/10)*5);}
export function buildTemplate(base,value){
  const s=settings(value),t=structuredClone(base);t.settings=s;t.split=splitCount(s.count);
  t.format='skorskal_answers_only_v1';t.identification={};
  for(const [key,a] of Object.entries(t.anchors))a.y=t.page.height_pt-(key.startsWith('top')?170:790);
  t.questions={};
  if(s.layout==='original'){
    const step=Math.min(20,540/Math.max(1,t.split-1));
    for(let q=1;q<=s.count;q++){
      const right=q>t.split,row=right?q-t.split-1:q-1;
      const bubbles={};for(let i=0;i<s.options;i++)bubbles['ABCDE'[i]]={x:(right?347:100)+i*34,y:t.page.height_pt-210-row*step,radius_pt:6.2,rx:s.shape==='oval'?10:6.2,ry:6.2};
      t.questions[q]={bubbles};
    }
    return t;
  }
  // Fill the registration rectangle, leaving a safe inset from its four squares.
  // Keep the established column split so left/right marking totals do not change.
  const wide=s.layout==='fit';
  t.format=wide?'skorskal_answers_only_fit_v3':'skorskal_answers_only_fit_v2';
  const left=t.anchors.top_left.x,right=t.anchors.top_right.x;
  const top=t.page.height_pt-t.anchors.top_left.y,bottom=t.page.height_pt-t.anchors.bottom_left.y;
  const middle=(left+right)/2, topY=top+26,bottomY=bottom-26;
  const verticalPitch=(bottomY-topY)/Math.max(1,t.split-1);
  // Give the two groups a clear central gutter without shifting the anchors
  // or changing the left/right question split. The earlier auto-fit geometry
  // remains available for reading papers printed before this change.
  const extraGap=wide?16:0;
  const columnWidth=(right-left)/2-24-extraGap;
  // Keep fully shaded bubbles smaller than the 20pt registration squares and
  // preserve white background samples at the tightest row/column pitch.
  const oval=s.shape==='oval',aspect=oval?1.45:1;
  const optionPitch=(columnWidth-49)/(s.options-1);
  const ry=Math.min(oval?9.1:10.3,verticalPitch/3.5,optionPitch/(3.5*aspect));
  const rx=ry*aspect;
  t.typography={number:Math.min(16,Math.max(9,ry*1.5)),option:Math.min(10,Math.max(5.6,ry*.95))};
  for(let q=1;q<=s.count;q++){
    const onRight=q>t.split,row=onRight?q-t.split-1:q-1;
    const numRows=onRight?s.count-t.split:t.split;
    const start=onRight?middle+12+extraGap:left+12;
    const y=numRows===1?(topY+bottomY)/2:topY+row*(bottomY-topY)/(numRows-1);
    const bubbles={};
    for(let i=0;i<s.options;i++)bubbles['ABCDE'[i]]={x:start+35+i*optionPitch,y:t.page.height_pt-y,radius_pt:ry,rx,ry};
    t.questions[q]={bubbles,number_x:start+16};
  }
  return t;
}
export function sheetSVG(t){
  const h=t.page.height_pt,w=t.page.width_pt,s=t.settings;
  const text=(x,y,v,size=10)=>`<text x="${x}" y="${y}" font-size="${size}" font-family="Times New Roman, Times, serif">${v}</text>`;
  let out=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="210mm" height="297mm"><rect width="100%" height="100%" fill="white"/>`;
  for(const a of Object.values(t.anchors))out+=`<rect x="${a.x-10}" y="${h-a.y-10}" width="20" height="20"/>`;
  out+=`<text x="${w/2}" y="55" text-anchor="middle" font-size="18" font-weight="bold" font-family="Times New Roman, Times, serif">KERTAS JAWAPAN OBJEKTIF</text>`;
  out+=`<text x="${w/2}" y="77" text-anchor="middle" font-size="13" font-family="Times New Roman, Times, serif">OBJECTIVE ANSWER SHEET (OAS)</text>`;
  out+=text(65,112,'NAMA / NAME: __________________________________________________',11);
  out+=text(65,140,'KELAS / CLASS: _________________________________________________',11);
  const fit=s.layout!=='original',numSize=t.typography?.number||10,labelSize=t.typography?.option||6;
  const bubble=(b,label)=>`<ellipse cx="${b.x}" cy="${h-b.y}" rx="${b.rx||b.radius_pt}" ry="${b.ry||b.radius_pt}" fill="none" stroke="black" stroke-width="${fit?Math.min(1.05,b.ry*.12):0.7}"/>`+(fit?`<text x="${b.x}" y="${h-b.y+labelSize*.32}" text-anchor="middle" font-size="${labelSize}" font-family="Times New Roman, Times, serif">${label}</text>`:text(b.x-2.2,h-b.y+2,label,6));
  for(const [q,row] of Object.entries(t.questions)){
    const first=Object.values(row.bubbles)[0];out+=fit?`<text x="${row.number_x}" y="${h-first.y+numSize*.32}" text-anchor="end" font-size="${numSize}" font-family="Times New Roman, Times, serif">${q}.</text>`:text(first.x-30,h-first.y+3,q+'.',numSize);
    for(const [label,b] of Object.entries(row.bubbles))out+=bubble(b,label);
  }
  out+=`<text x="${w/2}" y="815" text-anchor="middle" font-size="10" font-family="Times New Roman, Times, serif">skorskal© by MrDhameri</text>`+'</svg>';return out;
}
export async function sheetCanvas(t){const svg=sheetSVG(t),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));try{const img=new Image();img.src=url;await img.decode();const cv=document.createElement('canvas');cv.width=1191;cv.height=1684;cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);return cv;}finally{URL.revokeObjectURL(url);}}



