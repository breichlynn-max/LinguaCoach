import test from 'node:test';
import assert from 'node:assert/strict';
import {languages,units,phrases} from '../frontend/public/studio/catalog.mjs';
import {dayKey,matches,emptyProgress,readProgress,saveProgress,streak,questions,recordAnswer,finishLesson,unlocked} from '../frontend/public/studio/engine.mjs';
test('five distinct languages, five complete units each',()=>{
 for(const language of Object.keys(languages)) for(const unit of units){
  const q=questions(language,unit);
  assert.equal(q.length,5);
  for(const x of q){assert.notEqual(x.text,x.meaning);assert.equal(new Set(x.options).size,x.options.length);assert.ok(x.options.includes(x.text))}
 }
});
test('normalization handles Unicode, apostrophes and punctuation',()=>{
 assert.ok(matches("  J’aime   la musique! ","J'aime la musique"));
 assert.ok(matches('أين المحطة','أين المحطة؟'));
 assert.equal(matches('cafe','café'),false);
});
test('goals, XP, lesson gating and correct mistakes',()=>{
 let p=emptyProgress();
 assert.equal(unlocked(p,1),false);
 const q=questions('French',units[0])[0];
 p=recordAnswer(p,q,false);assert.deepEqual(p.mistakes,[q.id]);
 p=recordAnswer(p,q,true);assert.deepEqual(p.mistakes,[]);
 p=finishLesson(p,'hello',3,5,false,'2026-12-22');
 assert.equal(p.xp,30);assert.equal(p.days['2026-12-22'],30);assert.equal(unlocked(p,1),true);
 p=finishLesson(p,'hello',1,5,false,'2026-12-22');assert.equal(p.completed.hello,60);
 p=finishLesson(p,'cafe',1,1,true,'2026-12-22');assert.equal(p.completed.cafe,undefined);
});
test('streak stays until end of current day and stops at missed day',()=>{
 const days={'2026-12-20':20,'2026-12-21':10,'2026-12-22':10};
 assert.equal(streak(days,new Date(2026,11,23,12)),3);
 assert.equal(streak(days,new Date(2026,11,24,12)),0);
});
test('storage recovery and review subset',()=>{
 const map=new Map(), storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const p=emptyProgress();p.xp=20;assert.equal(saveProgress(storage,'fr',p),true);assert.equal(readProgress(storage,'fr').xp,20);
 map.set('fr','{bad');assert.equal(readProgress(storage,'fr').xp,0);
 assert.equal(saveProgress(null,'fr',p),false);
 assert.equal(questions('French',units[0],['hello-2']).length,1);
 assert.equal(dayKey(new Date(2026,11,22,12)),'2026-12-22');
});
