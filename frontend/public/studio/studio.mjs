import {languages,units,phrases} from './catalog.mjs';
import {dayKey,matches,readProgress,saveProgress,streak,questions,recordAnswer,finishLesson,unlocked} from './engine.mjs';
const root=document.querySelector('#app');
const params=new URLSearchParams(location.hash.slice(1));
const scope=params.get('profile')||'guest';
const embedded=params.get('embedded')==='1';
const learnerName=params.get('name')||'';
if(embedded)document.body.classList.add('embedded');
const userLanguage=params.get('language');
let language=Object.hasOwn(languages,userLanguage)?userLanguage:'French';
let view='path', p, quiz=null, notices='', phraseQuery='', studyUnit=null;
const key=()=> 'linguacoach-studio-v1:'+scope+':'+language;
const getStorage=()=>{try{return window.localStorage}catch{return null}};
const load=()=>{p=readProgress(getStorage(),key())};
const save=()=>{if(!saveProgress(getStorage(),key(),p))notices='Progress cannot be saved in this browser.'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=(a,b)=>Math.min(100,Math.round(a/Math.max(1,b)*100));
const label=()=>language==='English'?'French':'English';
const speak=(text,code=languages[language].code)=>{if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return false;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=code;u.rate=.85;speechSynthesis.speak(u);return true}catch{return false}};
const stopAudio=()=>{try{window.speechSynthesis?.cancel()}catch{}};
load();
const button=(action,text,cls='primary',value='',disabled=false)=>`<button class="${cls}" data-action="${action}" data-value="${esc(value)}" ${disabled?'disabled':''}>${text}</button>`;
const stats=()=>`<div class="stat-grid"><div class="stat"><strong>${p.xp}</strong><span>Total XP</span></div><div class="stat"><strong>${streak(p.days)} <small>day</small></strong><span>Streak</span></div><div class="stat"><strong>${Math.floor(p.xp/150)+1}</strong><span>Level</span></div><div class="stat"><strong>${p.attempts?pct(p.correct,p.attempts):0}%</strong><span>Accuracy</span></div></div>`;
function week(){
 const now=new Date(), days=[];
 for(let i=6;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);const done=p.days[dayKey(d)]>0;days.push(`<div class="day ${done?'done':''}"><span>${d.toLocaleDateString('en',{weekday:'short'})}</span><b>${done?'✓':d.getDate()}</b></div>`)}
 return days.join('');
}
function dashboard(){
 const current=units.findIndex((u,i)=>unlocked(p,i)&&(p.completed[u.id]||0)<60);
 const next=units[current<0?0:current];
 const passed=units.filter(u=>(p.completed[u.id]||0)>=60).length;
 const today=p.days[dayKey()]||0, level=Math.floor(p.xp/150)+1;
 return `<div class="journey-top"><div><p class="greeting">${learnerName?'Welcome, '+esc(learnerName):'Your language journey'} <span>✳</span></p><h1>Ready to speak ${esc(language)}?</h1></div><div class="quick-stats"><span class="stat-chip"><b>⚡</b> ${p.xp} XP</span><span class="stat-chip"><b>🔥</b> ${streak(p.days)} days</span><span class="stat-chip"><b>★</b> Level ${level}</span></div></div>
 <div class="hero journey-hero"><div class="hero-copy"><p class="mission-label">CONTINUE YOUR COURSE</p><h2>${esc(next.title)}</h2><p>${esc(next.description)}. Build the skills to use ${esc(language)} outside the classroom.</p><div class="hero-actions">${button('start',current<0?'Practice again ↗':'Start lesson →','primary hero-start',next.id)}${button('study','Preview phrases','hero-quiet',next.id)}</div><p class="hero-duration">5 exercises · about 3 minutes · up to 60 XP</p></div><img class="editorial-art" src="./artwork.png" alt="Young adults conversing in a contemporary café"></div>
 <div class="skill-grid"><button class="skill-card skill-violet" data-action="challenge"><span class="skill-symbol">↗</span><strong>Quick challenge</strong><small>Test your skills across available topics</small><span class="skill-arrow">→</span></button>${embedded?'<a class="skill-card skill-peach" href="/ai-chat" target="_parent"><span class="skill-symbol">✦</span><strong>Talk with Lina</strong><small>Personal conversation coaching</small><span class="skill-arrow">→</span></a>':`<button class="skill-card skill-peach" data-action="nav" data-value="phrasebook"><span class="skill-symbol">Aa</span><strong>Explore vocabulary</strong><small>Read and listen to phrases</small><span class="skill-arrow">→</span></button>`}<button class="skill-card skill-lime" data-action="nav" data-value="review"><span class="skill-symbol">↻</span><strong>Smart review</strong><small>${p.mistakes.length} phrases to revisit</small><span class="skill-arrow">→</span></button></div>
 <div class="layout"><section class="trail-panel"><div class="row trail-heading"><div><h2 class="section-title">Your learning trail</h2><p class="muted">${passed} of ${units.length} topics mastered</p></div><div class="course-ring" style="--pct:${pct(passed,units.length)}%"><span>${pct(passed,units.length)}%</span></div></div>
 <div class="topic-grid">${units.map((u,i)=>{const ready=unlocked(p,i),score=p.completed[u.id]||0,done=score>=60;return `<article class="topic-card ${i===current?'current':''} ${done?'mastered':''} ${ready?'':'locked'}"><div class="topic-top"><span class="topic-icon" aria-hidden="true">${done?'✓':u.icon}</span><span class="lesson-status">${done?'MASTERED':ready?'AVAILABLE':'LOCKED'}</span></div><h3>${u.title}</h3><p>${u.description}</p>${done?`<span class="pill">Best: ${score}%</span>`:''}${button('start',!ready?'Locked':done?'Replay':'Begin →',ready&&i===current?'primary':'secondary',u.id,!ready)}</article>`}).join('')}</div></section>
 <aside class="aside"><div class="card goal-card"><div class="row"><h3>Daily goal</h3><span class="goal-emoji">⚡</span></div><strong class="goal-number">${today}<small> / ${p.goal} XP</small></strong><div class="bar"><span style="width:${pct(today,p.goal)}%"></span></div><p class="muted">${today>=p.goal?'Mission complete!':(p.goal-today)+' XP left to reach today’s goal'}</p><div class="week">${week()}</div><label class="goal-setting">Daily target <select aria-label="Daily XP goal" id="goal">${[20,30,50,100].map(n=>`<option ${n===p.goal?'selected':''} value="${n}">${n} XP</option>`).join('')}</select></label></div>
 <div class="card badge-card"><h3>Achievements</h3><div class="medals">${[['✦','First mission',passed>0],['⚡','100 XP',p.xp>=100],['🔥','3-day streak',streak(p.days)>=3]].map(([icon,name,done])=>`<div class="medal ${done?'earned':''}"><span>${icon}</span><small>${name}</small></div>`).join('')}</div>${button('nav','View all progress →','secondary','profile')}</div><div class="card review-card"><h3>Mistake notebook</h3><p class="muted">${p.mistakes.length} phrases to revisit</p>${button('nav','Review mistakes →','secondary','review')}</div>
 ${embedded?'<a class="coach-card" href="/conversations" target="_parent"><span>◉</span><div><strong>Practice real conversations</strong><small>Use your language with Lina.</small></div><b>↗</b></a>':''}</aside></div>`;
}
function review(){
 const entries=units.flatMap(u=>phrases(language,u).filter(x=>p.mistakes.includes(x.id)));
 return `<div class="hero"><div><h1>Practice your mistakes</h1><p>Turn difficult phrases into confident answers.</p></div><div class="hero-art">↻</div></div><div class="review-list">${entries.length?units.filter(u=>entries.some(e=>e.id.startsWith(u.id+'-'))).map(u=>`<div class="card"><div class="grow"><h3>${u.title}</h3><p class="muted">${entries.filter(e=>e.id.startsWith(u.id+'-')).length} phrases to review</p></div>${button('review-start','Review','primary',u.id)}</div>`).join(''):'<div class="card"><h2>No mistakes yet</h2><p>Complete a lesson to start building your notebook.</p>'+button('nav','Go to lessons','primary','path')+'</div>'}</div>`;
}
function phraseResults(){
 const query=phraseQuery.trim().toLocaleLowerCase();
 const entries=units.flatMap(u=>phrases(language,u).map(x=>({...x,unit:u.title}))).filter(x=>!query||[x.text,x.meaning,x.unit].some(t=>t.toLocaleLowerCase().includes(query)));
 return entries.length?entries.map(x=>`<article class="card phrase-item"><div class="grow"><p class="muted">${esc(x.unit)}</p><h3 dir="auto">${esc(x.text)}</h3><p dir="auto">${esc(x.meaning)}</p></div>${button('phrase-play','▶ Listen','secondary',x.id)}</article>`).join(''):'<div class="card">No matching phrases. Try a different search.</div>';
}
function phrasebook(){
 return `<div class="hero"><div><h1>Your phrasebook</h1><p>Explore all ${language} course phrases, read translations and listen before starting a lesson.</p></div><div class="hero-art">Aa</div></div><label for="phrase-search" class="muted">Search phrases or topics</label><input class="type" id="phrase-search" placeholder="Search the course…" value="${esc(phraseQuery)}" style="margin:10px 0 20px"><div class="phrase-grid" id="phrase-results">${phraseResults()}</div>`;
}
function profile(){
 return `<div class="hero"><div><h1>Your progress</h1><p>Every practice attempt contributes to your learning journey.</p></div><div class="hero-art">★</div></div><div class="layout"><div class="card"><h2>Learning statistics</h2>${stats()}<h3 style="margin-top:24px">Course mastery</h3>${units.map(u=>`<p>${u.title} — ${p.completed[u.id]||0}%</p><div class="bar"><span style="width:${p.completed[u.id]||0}%"></span></div>`).join('')}</div><div class="card"><h2>Achievements</h2>${[['First lesson',Object.values(p.completed).some(v=>v>=60)],['100 XP',p.xp>=100],['Three-day streak',streak(p.days)>=3],['All units passed',units.every(u=>(p.completed[u.id]||0)>=60)]].map(([name,done])=>`<p class="pill">${done?'✓ Earned':'○ Locked'} — ${name}</p>`).join('<br>')}<p class="muted" style="margin-top:15px">Progress is stored in this browser, separately for each language.</p></div></div>`;
}
function start(id,reviewMode=false){
 const unit=units.find(u=>u.id===id);
 if(!unit||(!reviewMode&&!unlocked(p,units.indexOf(unit))))return;
 const qs=questions(language,unit,reviewMode?p.mistakes:null);
 if(!qs.length)return;
 quiz={unit,qs,index:0,correct:0,selected:'',chosen:[],checked:false,answerOk:false,review:reviewMode};view='quiz';render();if(embedded)parent.scrollTo(0,0);else window.scrollTo(0,0);
}
function study(){
 return `<section class="quiz"><div class="row">${button('nav','← Back to course','secondary','path')}<span class="muted">Lesson preview</span></div><div class="card"><h1>${esc(studyUnit.title)}</h1><p class="muted">Get familiar with the phrases before testing yourself.</p></div><div class="review-list">${phrases(language,studyUnit).map(x=>`<div class="card"><div class="grow"><h3 dir="auto">${esc(x.text)}</h3><p class="muted">${esc(x.meaning)}</p></div>${button('phrase-play','▶ Listen','secondary',x.id)}</div>`).join('')}</div><div class="study-action">${button('start','Start lesson →','primary',studyUnit.id)}</div></section>`;
}
function challenge(){
 const available=units.filter((u,i)=>unlocked(p,i));
 const pool=available.flatMap(u=>questions(language,u));
 const qs=pool.map(q=>({q,r:Math.random()})).sort((a,b)=>a.r-b.r).slice(0,5).map(x=>x.q);
 if(!qs.length)return;
 quiz={unit:{id:'challenge',title:'Quick challenge'},qs,index:0,correct:0,selected:'',chosen:[],checked:false,answerOk:false,review:true,challenge:true};view='quiz';render();if(embedded)parent.scrollTo(0,0);else window.scrollTo(0,0);
}
function quizView(){
 const q=quiz.qs[quiz.index];
 const heading={choice:'Choose the correct translation',listen:'Listen and choose the phrase',type:'Type the translation',order:'Put the words in order'}[q.kind];
 let options='';
 if(q.kind==='choice'||q.kind==='listen'){
 options=q.options.map((o,i)=>`<button class="option ${quiz.selected===o?'selected':''} ${quiz.checked&&o===q.text?'correct':quiz.checked&&quiz.selected===o?'wrong':''}" data-action="choose" data-value="${i}" dir="auto" ${quiz.checked?'disabled':''}>${esc(o)}</button>`).join('');
 }else if(q.kind==='type'){
 options=`<input class="type" id="answer" dir="auto" autocomplete="off" placeholder="Write your answer…" value="${esc(quiz.selected)}" ${quiz.checked?'disabled':''}>`;
 }else{
 options=`<div class="answerline" dir="auto">${quiz.chosen.map(id=>button('remove-word',esc(q.words.find(w=>w.id===id).word),'word',id,quiz.checked)).join('')||'<span class="muted">Select words below</span>'}</div><div class="wordbank" dir="auto">${q.words.filter(w=>!quiz.chosen.includes(w.id)).map(w=>button('word',esc(w.word),'word',w.id,quiz.checked)).join('')}</div>`;
 }
 return `<section class="quiz"><div class="row">${button('exit','← Leave lesson','secondary')}<span class="muted">${quiz.unit.title} · ${quiz.index+1} of ${quiz.qs.length}</span></div><div class="bar"><span style="width:${pct(quiz.index,quiz.qs.length)}%"></span></div><div class="card"><h1>${heading}</h1><p class="muted">${q.kind==='listen'?'Play the phrase, then choose what you heard.':`Translate from ${label()} into ${language}.`}</p>${q.kind==='listen'?`<div class="listen">${button('play','▶ Play audio','secondary')}${button('hint','Show meaning','secondary')}</div><div id="hint" class="muted"></div>`:`<div class="phrase" dir="auto">${esc(q.meaning)}</div>`}<div class="options">${options}</div>${quiz.checked?`<div class="feedback ${quiz.answerOk?'':'bad'}" role="status"><strong>${quiz.answerOk?'Correct!':'Not quite. Keep practicing.'}</strong><p dir="auto">${esc(q.text)} — ${esc(q.meaning)}</p>${button('play','▶ Hear phrase','secondary')}</div>`:''}<div class="row quiz-footer"><span class="muted">${quiz.correct} correct</span>${quiz.checked?button('next',quiz.index===quiz.qs.length-1?'Finish':'Continue'):button('check','Check answer','primary','',!quiz.selected&&quiz.chosen.length===0)}</div></div></section>`;
}
function result(){const n=quiz.qs.length,score=pct(quiz.correct,n),xp=quiz.correct*10+(quiz.correct===n?10:0);return `<section class="quiz result"><div class="card"><div style="font-size:64px;color:#167d74">✦</div><h1>${quiz.challenge?'Challenge complete!':quiz.review?'Review complete':score>=60?'Lesson complete!':'Keep going!'}</h1><p class="muted">${score>=60||quiz.review?'Nice work! Your practice is paying off.':'Score at least 60% to unlock the next lesson. You can try again anytime.'}</p><div class="stat-grid"><div class="stat"><strong>+${xp}</strong><span>XP earned</span></div><div class="stat"><strong>${score}%</strong><span>Lesson accuracy</span></div></div>${button('nav','Return to journey →','primary','path')} ${quiz.challenge?button('challenge','Try another challenge','secondary'):button(quiz.review?'review-start':'start','Try again','secondary',quiz.unit.id)}</div></section>`}
function render(){
 root.innerHTML=`<header>${embedded?'':'<div class="brand"><span class="mark">✳</span>linguacoach.</div>'}<nav class="nav" aria-label="Studio navigation">${[['path','Learn'],['review','Review'],['phrasebook','Phrasebook'],['profile','Progress']].map(([id,title])=>button('nav',title,view===id?'active':'',id)).join('')}</nav><select aria-label="Course language" id="lang">${Object.entries(languages).map(([name,l])=>`<option value="${name}" ${name===language?'selected':''}>${l.flag} · ${l.native}</option>`).join('')}</select></header><main class="wrap">${view==='study'?study():view==='quiz'?quizView():view==='result'?result():view==='review'?review():view==='profile'?profile():view==='phrasebook'?phrasebook():dashboard()}<p class="foot">${esc(notices||'Learning Studio · Progress saved on this device. Speaking uses your browser’s available voices.')}</p></main>`;
}
function leave(){if(view==='quiz'&&!confirm('Leave this lesson? Completed answers stay in your review history, but lesson XP will not be awarded.'))return false;stopAudio();return true}
root.addEventListener('click',e=>{
 const b=e.target.closest('button[data-action]');if(!b||b.disabled)return;
 const a=b.dataset.action,v=b.dataset.value;
 if(a==='nav'||a==='exit'){if(leave()){view=a==='exit'?'path':v;quiz=null;render()}return}
 if(a==='phrase-play'){const item=units.flatMap(u=>phrases(language,u)).find(x=>x.id===v);if(item&&!speak(item.text))alert('Audio is not available in this browser.');return}
 if(a==='study'){studyUnit=units.find(u=>u.id===v);if(studyUnit){view='study';render();if(embedded)parent.scrollTo(0,0);else window.scrollTo(0,0)}return}
 if(a==='challenge'){challenge();return}
 if(a==='start'||a==='review-start'){start(v,a==='review-start');return}
 if(!quiz||view!=='quiz')return;
 const q=quiz.qs[quiz.index];
 if(a==='play'){if(!speak(q.text)){notices='Audio unavailable; use the meaning hint or read the phrase.';const h=document.querySelector('#hint');if(h)h.textContent=q.meaning;else alert(notices)}return}
 if(a==='hint'){document.querySelector('#hint').textContent=q.meaning;return}
 if(a==='choose'&&!quiz.checked){quiz.selected=q.options[Number(v)];render()}
 if(a==='word'&&!quiz.checked){quiz.chosen.push(Number(v));render()}
 if(a==='remove-word'&&!quiz.checked){quiz.chosen=quiz.chosen.filter(id=>id!==Number(v));render()}
 if(a==='check'&&!quiz.checked){const answer=q.kind==='order'?quiz.chosen.map(id=>q.words.find(w=>w.id===id).word).join(' '):quiz.selected;if(!answer.trim())return;quiz.answerOk=matches(answer,q.text);quiz.checked=true;quiz.correct+=quiz.answerOk?1:0;p=recordAnswer(p,q,quiz.answerOk);save();render()}
 if(a==='next'&&quiz.checked){stopAudio();if(quiz.index===quiz.qs.length-1){p=finishLesson(p,quiz.unit.id,quiz.correct,quiz.qs.length,quiz.review);save();view='result'}else{quiz.index++;quiz.selected='';quiz.chosen=[];quiz.checked=false;quiz.answerOk=false}render()}
});
root.addEventListener('input',e=>{if(e.target.id==='phrase-search'){phraseQuery=e.target.value;document.querySelector('#phrase-results').innerHTML=phraseResults();return}if(e.target.id==='answer'&&quiz&&!quiz.checked){quiz.selected=e.target.value;root.querySelector('[data-action=check]').disabled=!quiz.selected.trim()}});
root.addEventListener('keydown',e=>{if(e.target.id==='answer'&&e.key==='Enter')root.querySelector('[data-action=check]')?.click()});
root.addEventListener('change',e=>{
 if(e.target.id==='lang'){if(!leave()){e.target.value=language;return}language=e.target.value;phraseQuery='';load();view='path';quiz=null;render()}
 if(e.target.id==='goal'){p.goal=Number(e.target.value);save();render()}
});
window.addEventListener('pagehide',stopAudio);
if(embedded&&window.ResizeObserver){new ResizeObserver(()=>parent.postMessage({type:'linguacoach-height',height:Math.ceil(root.getBoundingClientRect().height)+6},location.origin)).observe(root);}
render();
