import {calc} from './hi/calc.js'; // сначала ./prep.sh
import fs from 'fs';
const P={...JSON.parse(fs.readFileSync(new URL('../../sizes.json', import.meta.url))),chop:100/3,n:3,tips:1};
for(const k of [.4,.5,.6,.75,1]) for(const load of [0,300,500,1000]){const c=calc(P,{k,load});console.log(k,load,'L',c.L.toFixed(0),'reach',c.reach.toFixed(0),'arm g',c.arm.toFixed(0),'plastic',(c.graphite+c.cyan).toFixed(0),'h',c.hours.toFixed(0),'cable cm',c.cable.toFixed(0),'torque Nm',c.parts.map(p=>p.torque.toFixed(2)).join('/'),'pullN',c.pull.toFixed(0),'bend',c.parts.map(p=>(p.bend*57.3).toFixed(0)).join('/'))}
