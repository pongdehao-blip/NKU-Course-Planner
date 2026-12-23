export const days=['','周一','周二','周三','周四','周五','周六','周日'];
export function compactWeeks(weeks){
 const w=[...new Set(weeks)].sort((a,b)=>a-b);if(!w.length)return '待定';
 const parts=[];let a=w[0],b=a;for(const n of w.slice(1)){if(n===b+1)b=n;else{parts.push(a===b?String(a):a+'–'+b);a=b=n}}parts.push(a===b?String(a):a+'–'+b);return parts.join(',')+'周';
}
export function overlap(a,b){
 if(a.day!==b.day||a.end<b.start||b.end<a.start)return null;
 const weeks=a.weeks.filter(w=>b.weeks.includes(w));return weeks.length?{day:a.day,start:Math.max(a.start,b.start),end:Math.min(a.end,b.end),weeks}:null;
}
export function conflicts(c,courses){
 const result=[];for(const other of courses){if(other.key===c.key)continue;const overlaps=[];for(const a of c.sessions)for(const b of other.sessions){const o=overlap(a,b);if(o)overlaps.push(o)}if(overlaps.length)result.push({course:other,overlaps})}return result;
}
export function pairs(courses){const out=[];for(let i=0;i<courses.length;i++)for(const x of conflicts(courses[i],courses.slice(i+1)))out.push({a:courses[i],b:x.course,overlaps:x.overlaps});return out}
export function sameCourse(a,b){return a.dept===b.dept&&((a.code&&b.code)?a.code===b.code:a.name.replace(/\s+/g,'')===b.name.replace(/\s+/g,''))}
export function times(c){const m=new Map();for(const s of c.sessions){const k=s.day+'-'+s.start+'-'+s.end;if(!m.has(k))m.set(k,days[s.day]+' '+s.start+(s.end===s.start?'':'–'+s.end)+'节')}return [...m.values()].join(' · ')||'时间待定'}
export function mergedBlocks(c,week=null){
 const map=new Map();for(const s of c.sessions){if(week!==null&&!s.weeks.includes(week))continue;const k=s.day+'-'+s.start+'-'+s.end;let x=map.get(k);if(!x){x={course:c,day:s.day,start:s.start,end:s.end,weeks:[],teachers:[],rooms:[],segments:[]};map.set(k,x)}x.weeks=[...new Set([...x.weeks,...s.weeks])];if(s.teacher&&!x.teachers.includes(s.teacher))x.teachers.push(s.teacher);if(s.location&&!x.rooms.includes(s.location))x.rooms.push(s.location);x.segments.push(s)}return [...map.values()]
}
export function lanes(blocks){
 const out=[];let group=[],end=0;const flush=()=>{const laneEnds=[];for(const b of group){let lane=laneEnds.findIndex(e=>e<b.start);if(lane<0)lane=laneEnds.length;laneEnds[lane]=b.end;b.lane=lane}for(const b of group){b.lanes=laneEnds.length;out.push(b)}group=[];end=0};
 for(const b of [...blocks].sort((a,b)=>a.start-b.start||b.end-a.end)){if(group.length&&b.start>end)flush();group.push(b);end=Math.max(end,b.end)}if(group.length)flush();return out;
}
export function stats(courses,creditOf){
 const credits=courses.map(creditOf),total=credits.filter(x=>typeof x==='number'&&Number.isFinite(x)).reduce((sum,x)=>sum+x,0),unknown=credits.filter(x=>x===null||x===undefined).length;
 let periods=0,free=0;for(let w=1;w<=17;w++){const occupied=new Set();for(const c of courses)for(const s of c.sessions)if(s.weeks.includes(w))for(let p=s.start;p<=s.end;p++)occupied.add(s.day+':'+p);periods+=occupied.size;for(let d=1;d<=5;d++)for(const [a,b] of [[1,6],[7,10]])if(!Array.from({length:b-a+1},(_,i)=>occupied.has(d+':'+(a+i))).some(Boolean))free++}
 return{count:courses.length,total,unknown,periods:Math.round(periods/17*10)/10,free:Math.round(free/17*10)/10,conflicts:pairs(courses).length,evening:courses.filter(c=>c.sessions.some(s=>s.end>=11)).length};
}
export function campusWarnings(c,courses){
 const out=[];for(const x of courses){if(x.key===c.key)continue;for(const a of c.sessions)for(const b of x.sessions){const ba=a.location.includes('八里台')?'八里台':a.location.includes('津南')?'津南':'',bb=b.location.includes('八里台')?'八里台':b.location.includes('津南')?'津南':'';if(!ba||!bb||ba===bb||a.day!==b.day||!a.weeks.some(w=>b.weeks.includes(w)))continue;const gap=Math.max(a.start-b.end,b.start-a.end);if(gap===1)out.push(x.name+' · '+days[a.day])}}return [...new Set(out)]
}

export function validatePlannerState(s,byKey){if(!s||s.version!==1||!Array.isArray(s.plans)||!s.plans.length||s.plans.length>100||!Array.isArray(s.favorites)||typeof s.meta!=='object'||!s.meta)return null;const plans=[];for(const p of s.plans){if(!p||typeof p.id!=='string'||typeof p.name!=='string'||!p.entries||typeof p.entries!=='object'||plans.some(x=>x.id===p.id))return null;const entries={};for(const [k,e] of Object.entries(p.entries))if(byKey.has(k)&&e&&typeof e==='object')entries[k]={locked:!!e.locked,priority:String(e.priority||'').slice(0,30),note:String(e.note||'').slice(0,5000)};plans.push({id:p.id,name:p.name.slice(0,30),entries})}const meta={};for(const [k,v] of Object.entries(s.meta))if(byKey.has(k)&&v&&typeof v==='object'){meta[k]={};if(typeof v.code==='string')meta[k].code=v.code.slice(0,50);if(typeof v.credits==='number'&&v.credits>=0&&v.credits<=30)meta[k].credits=v.credits}return {version:1,curriculumEnabled:typeof s.curriculumEnabled==='boolean'?s.curriculumEnabled:true,active:plans.some(p=>p.id===s.active)?s.active:plans[0].id,plans,favorites:s.favorites.filter(k=>byKey.has(k)),meta}}
