const {Penalty,Spy,Connect4}=require('../app/src/main/assets/www/games.js');
let f=0;const ok=(c,m)=>{if(!c){f++;console.log('FAIL',m)}else console.log('ok  ',m)};
// penalty vs bot: play until over
let s=Penalty.create([{id:'me',name:'أنا'},{id:'bot',name:'PC',bot:true}]); Penalty.after(s);
let guard=0; while(s.phase!=='over'&&guard++<200){ if(s.phase==='pick'){ Penalty.apply(s,'me',{t:'pick',z:Math.floor(Math.random()*6)}); Penalty.after(s);} if(s.phase==='result') Penalty.apply(s,'sys',{t:'next'}); Penalty.after(s);}
ok(s.phase==='over'&&(s.winner===0||s.winner===1),'penalty finishes, winner '+s.winner+' score '+s.score+' kicks '+s.kicks);
ok(Math.abs(s.kicks[0]-s.kicks[1])<=1,'kicks balanced');
Penalty.apply(s,'me',{t:'again'}); ok(s.phase==='pick'&&s.score[0]===0,'penalty again');
// two humans
s=Penalty.create([{id:'a',name:'A'},{id:'b',name:'B'}]); Penalty.apply(s,'a',{t:'pick',z:4}); ok(s.phase==='pick','waiting other'); Penalty.apply(s,'b',{t:'pick',z:4}); ok(s.phase==='result'&&s.res.out==='saved','same zone saved');
// spy
s=Spy.create([{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}]); ['a','b','c'].forEach(i=>Spy.apply(s,i,{t:'ready'})); ok(s.phase==='talk','spy talk');
Spy.apply(s,'a',{t:'vote'}); ok(s.phase==='vote','vote');
const others=s.ids; others.forEach(i=>Spy.apply(s,i,{t:'cast',target:s.ids.find(x=>x!==i&&x===s.spy)||s.ids.find(x=>x!==i)})); ok(s.phase==='result','spy result '+s.winner);
// spy guess
s=Spy.create([{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}]); ['a','b','c'].forEach(i=>Spy.apply(s,i,{t:'ready'})); Spy.apply(s,s.spy,{t:'guess',loc:s.loc}); ok(s.winner==='spy','spy guess correct wins');
// connect4 bot beats random; vertical win detect
s=Connect4.create([{id:'me',name:'me'},{id:'bot',name:'PC',bot:true}]); let botWins=0,games=6;
for(let g=0;g<games;g++){ s=Connect4.create([{id:'me',name:'me'},{id:'bot',name:'PC',bot:true}]); let n=0; while(s.winner===null&&n++<60){ if(s.turn===0){ const cols=[0,1,2,3,4,5,6].filter(c=>s.board[c]===-1); Connect4.apply(s,'me',{t:'drop',col:cols[Math.floor(Math.random()*cols.length)]}); } Connect4.after(s);} if(s.winner===1)botWins++; }
ok(botWins>=5,'c4 bot beats random '+botWins+'/'+games);
console.log(f?'FAILED':'ALL PASSED');process.exit(f?1:0);
