// чертёж позвонка: вид сверху и сбоку, настоящие контуры
import * as SP from './hi/spine.js'; import fs from 'fs'; import {P} from './hi/rig.js'; SP.use(P);
const g=SP.plate(SP.size(0),P.thick,SP.joint(0).rim,false),p=g.attributes.position.array,j=SP.joint(0),E=new Map(),k=(i)=>[0,1,2].map(c=>Math.round(p[i*3+c]*100)/100).join();
// силуэт: вершины с наибольшим радиусом по углу
const pts=new Map();for(let i=0;i<p.length/3;i++){const x=p[i*3],y=p[i*3+1],z=p[i*3+2];if(Math.abs(z)>P.thick*.3/2)continue;pts.set(k(i).split(',').slice(0,2).join(),[x,y])}
const out=SP.outline(SP.size(0),P.chop,true).map(q=>[q.x,q.y]);const d=out.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+(-y).toFixed(2)).join('')+'Z';
const w=P.width/2,hx=Math.max(...out.map(o=>o[0])),hy=Math.max(...out.map(o=>o[1])),T=P.thick/2,e=T*.3,up=T+P.gap/2,cy='#007f94';
const r=j.rim,side=`M${-hx} ${-e}L${-r} ${-T}L${r} ${-T}L${hx} ${-e}L${hx} ${e}L${r} ${T}L${-r} ${T}L${-hx} ${e}Z`;
const sx=26.5,svg=`<svg viewBox="-14 -13.5 53 29" fill="none" stroke="#17181b" stroke-width=".14" stroke-linejoin="round" role="img" aria-label="Чертёж позвонка: вид сверху и сбоку"><path d="${d}"/><circle r="${r.toFixed(2)}"/><circle r="${j.ball.toFixed(2)}" stroke="${cy}" stroke-width=".2"/><circle r="${j.hole.toFixed(2)}" stroke="${cy}" stroke-width=".2"/><g transform="translate(${sx} 0)"><path d="${side}"/><path d="M${-j.ball*.98} ${-T-.0}A${j.ball.toFixed(2)} ${j.ball.toFixed(2)} 0 0 1 ${-j.hole} ${(-up-Math.sqrt(j.ball**2-j.hole**2)).toFixed(2)}H${j.hole}A${j.ball.toFixed(2)} ${j.ball.toFixed(2)} 0 0 1 ${j.ball*.98} ${-T}" stroke="${cy}" stroke-width=".2"/></g><g stroke="#17181b88" stroke-width=".07"><path stroke-dasharray=".8 .3 .15 .3" d="M-13.4 0H37M0 -12.6V12.6M${sx} -7V7"/><path d="M${-hx} ${hy*.6}V13M${hx} ${hy*.6}V13M${-hx} 12.6H${hx}M${sx+hx+.6} ${-T}H38.4M${sx+hx+.6} ${T}H38.4M38 ${-T}V${T}"/></g></svg>`;
console.log(hx,hy,svg.length); fs.writeFileSync('draw.svg',svg);
let h=fs.readFileSync('../site/index.html','utf8');h=h.replace(/<div id="draw">.*?<\/div>/s,()=>`<div id="draw">${svg}</div>`);fs.writeFileSync('../site/index.html',h);
