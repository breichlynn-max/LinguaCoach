import {units, phrases} from './catalog.mjs';
export const dayKey = (d=new Date()) => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export const clean = s => String(s??'').normalize('NFKC').toLowerCase().replace(/[’‘']/g,"'").replace(/[؟?!.,;:¿¡]/g,'').replace(/\s+/g,' ').trim();
export const matches = (a,b) => clean(a)===clean(b);
export const emptyProgress = () => ({xp:0, goal:30, days:{}, completed:{}, mistakes:[], attempts:0, correct:0});
export function readProgress(storage,key) {
 try {
  const raw=JSON.parse(storage.getItem(key));
  if(!raw || typeof raw!=='object')return emptyProgress();
  const valid=emptyProgress();
  for(const k of ['xp','attempts','correct']) if(Number.isFinite(raw[k])&&raw[k]>=0)valid[k]=raw[k];
  if([20,30,50,100].includes(raw.goal))valid.goal=raw.goal;
  for(const k of ['days','completed']) if(raw[k]&&typeof raw[k]==='object'&&!Array.isArray(raw[k])) valid[k]=Object.fromEntries(Object.entries(raw[k]).filter(([_,v])=>Number.isFinite(v)&&v>=0));
  if(Array.isArray(raw.mistakes))valid.mistakes=raw.mistakes.filter(x=>typeof x==='string');
  return valid;
 }catch{return emptyProgress();}
}
export function saveProgress(storage,key,p){try{storage.setItem(key,JSON.stringify(p));return true}catch{return false}}
export function streak(days,now=new Date()){
 let d=new Date(now); d.setHours(12,0,0,0);
 if(!days[dayKey(d)])d.setDate(d.getDate()-1);
 let n=0;while(days[dayKey(d)]>0){n++;d.setDate(d.getDate()-1)}return n;
}
export function shuffled(items,rand=Math.random){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a;}
export function questions(language,unit,reviewIds=null,rand=Math.random){
 const all=phrases(language,unit);
 return all.filter(p=>!reviewIds||reviewIds.includes(p.id)).map((p,i)=>{
  const kind=['choice','listen','type','order','choice'][i%5];
  const actual=kind==='order'&&p.text.split(' ').length<2?'type':kind;
  const optionTexts=[p.text,...shuffled(all.filter(x=>x.text!==p.text).map(x=>x.text),rand).slice(0,3)];
  return {...p,kind:actual, options:shuffled(optionTexts,rand), words:shuffled(p.text.split(' ').map((word,id)=>({word,id})),rand)};
 });
}
export function recordAnswer(p,q,ok){
 return {...p,attempts:p.attempts+1,correct:p.correct+(ok?1:0),mistakes:ok?p.mistakes.filter(id=>id!==q.id):[...new Set([...p.mistakes,q.id])]};
}
export function finishLesson(p,unit,correct,total,review=false,date=dayKey()){
 const xp=correct*10+(correct===total?10:0);
 return {...p,xp:p.xp+xp,days:{...p.days,[date]:(p.days[date]||0)+xp},completed:review?p.completed:{...p.completed,[unit]:Math.max(p.completed[unit]||0,Math.round(100*correct/total))}};
}
export function unlocked(p,index){return index===0||((p.completed[units[index-1].id]||0)>=60);}
