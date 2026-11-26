"use strict";
(async()=>{
const slug=document.body.dataset.subject,root=document.getElementById("quiz-root");
if(!root||!["mathe","englisch","franzoesisch"].includes(slug))return;
const KEY="mia-lernen-local-v1:"+slug,DAY=86400000;
let progress={};
try{const saved=JSON.parse(localStorage.getItem(KEY)||"{}");if(saved&&typeof saved==="object"&&!Array.isArray(saved))progress=saved}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(progress))}catch{}}; // ausschließlich lokale Speicherung
let quizzes;
try{const r=await fetch("./quizzes/"+slug+".json",{cache:"no-store"});if(!r.ok)throw Error();quizzes=await r.json();if(!Array.isArray(quizzes))throw Error()}catch{root.textContent="Quizze konnten nicht geladen werden.";return}
const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x};
const id=(q,a)=>slug+"::"+(q.id||q.title)+"::"+(a.id||a.text);
const status=k=>progress[k]||{streak:0,attempts:0,wrong:0,due:0};
const all=()=>quizzes.flatMap(q=>(q.questions||[]).map(a=>({q,a,key:id(q,a)})));
function update(key,correct){const p=status(key);const streak=correct?Math.min(5,p.streak+1):0;const delay=correct?(streak===1?0:streak===2?DAY:streak===3?3*DAY:7*DAY):0;progress[key]={streak,attempts:p.attempts+1,wrong:p.wrong+(correct?0:1),due:Date.now()+delay};save()}

// Freiwilliges, ausschließlich lokales Wochenziel; keine Geldzahlung oder echte Gutscheincodes.
const REWARD_KEY="mia-lernen-weekly-v1",TARGET=100,MIN_RATE=0.7,NEEDED_DAYS=4;
function blankReward(){return {enabled:false,days:{},vouchers:{}}}
function readReward(){try{const r=JSON.parse(localStorage.getItem(REWARD_KEY)||"null");if(r&&r.days&&r.vouchers)return r}catch{}return blankReward()}
function writeReward(r){try{localStorage.setItem(REWARD_KEY,JSON.stringify(r));return true}catch{return false}}
function dateKey(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function weekKey(d){const m=new Date(d.getFullYear(),d.getMonth(),d.getDate());m.setDate(m.getDate()-(m.getDay()+6)%7);return dateKey(m)}
function dayInfo(r,d){return r.days[dateKey(d)]||{week:weekKey(d),answers:{}}}
function dayStats(day){const a=Object.values(day.answers||{}),n=a.length,correct=a.filter(x=>x.first).length,pending=a.filter(x=>!x.first&&!x.corrected).length;return {n,correct,pending,qualified:n>=TARGET&&correct>=Math.ceil(n*MIN_RATE)}}
function weekDays(r,d){const w=weekKey(d);return Object.values(r.days).filter(x=>x.week===w&&dayStats(x).qualified).length}
function recordReward(key,correct,d=new Date()){
 const r=readReward();if(!r.enabled)return;
 const dk=dateKey(d),day=dayInfo(r,d);r.days[dk]=day;
 if(Object.prototype.hasOwnProperty.call(day.answers,key)){if(correct)day.answers[key].corrected=true}
 else if(Object.keys(day.answers).length<TARGET){day.answers[key]={first:correct,corrected:correct}}
 const wk=weekKey(d);if(weekDays(r,d)>=NEEDED_DAYS&&!r.vouchers[wk])r.vouchers[wk]={earned:true,redeemed:false};
 writeReward(r);
}
function shuffledOptions(options){const order=options.map((option,index)=>({option,index}));for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}return order}
function rewardPanel(entries){
 const r=readReward(),d=new Date(),day=dayInfo(r,d),stats=dayStats(day),days=weekDays(r,d);
 const panel=el("section",undefined,"panel overview-card");
 panel.append(el("span","FREIWILLIGES WOCHENZIEL · TEST","eyebrow"),el("h2","Wochenziel & Belohnung"),el("p","Eine optionale Challenge, wenn du sie mit deiner Familie vereinbart hast. Lernen in deinem Tempo; Pausen sind jederzeit möglich.","muted"));
 const toggle=el("button",r.enabled?"Wochenziel pausieren":"Wochenziel einschalten","btn");toggle.onclick=()=>{const v=readReward();v.enabled=!v.enabled;if(!writeReward(v)){panel.append(el("p","Der Browser erlaubt keine lokale Speicherung."));return}overview()};
 if(r.enabled){
  panel.append(el("p","10 € symbolischer Gutschein: an vier unterschiedlichen Tagen (Montag–Sonntag) je 100 verschiedene Fragen, davon mindestens 70 % beim ersten Versuch richtig. Alle drei Fächer zählen gemeinsam."));
  const summary=el("div",undefined,"stats");for(const t of ["Heute: "+stats.n+" / "+TARGET,"Erstversuche richtig: "+(stats.n?Math.round(stats.correct/stats.n*100):0)+" %","Zum Wiederholen: "+stats.pending,"Lerntage: "+Math.min(days,NEEDED_DAYS)+" / "+NEEDED_DAYS])summary.append(el("span",t));panel.append(summary);
  const bar=el("div",undefined,"bar"),fill=el("div");fill.style.width=(Math.min(stats.n,TARGET)/TARGET*100)+"%";bar.append(fill);panel.append(bar);
  const fresh=entries.filter(x=>!Object.prototype.hasOwnProperty.call(day.answers,x.key));
  const retry=entries.filter(x=>day.answers[x.key]&&!day.answers[x.key].first&&!day.answers[x.key].corrected);
  if(stats.n<TARGET){const b=el("button","Weitere Fragen üben (bis zu 8) →","btn");b.disabled=!fresh.length;b.onclick=()=>session(fresh.slice(0,TARGET-stats.n),true);panel.append(b);if(!fresh.length)panel.append(el("p","In diesem Fach sind für heute alle Fragen gezählt. Du kannst bei Bedarf ein anderes Fach wählen.","muted"))}
  else panel.append(el("p",stats.qualified?"Dein Wochenziel zählt heute. Gut gemacht!":"Die 100 Fragen sind bearbeitet. Heute wurde die 70-%-Marke nicht erreicht; der Einsatz zählt trotzdem. Du kannst jetzt pausieren.","muted"));
  if(retry.length){const b=el("button","Fehler freiwillig wiederholen ("+retry.length+")","btn");b.onclick=()=>session(retry,true);panel.append(el("p","Falsch beantwortete Fragen kannst du in einer späteren Runde wiederholen. Sie zählen nicht doppelt."));panel.append(b)}
  panel.append(el("p","Normale Übungsrunden zählen ebenfalls; Wiederholungen derselben Frage erhöhen die Tageszahl nicht. Keine Zeitvorgabe, keine Pflicht zum Weitermachen.","muted"));
 }
 for(const [week,v] of Object.entries(r.vouchers).sort().reverse()){if(!v.earned)continue;const voucher=el("section",undefined,"tip");voucher.append(el("strong",v.redeemed?"Gutschein eingelöst (lokal markiert)":"🎁 10 € Gutschein freigeschaltet"),el("p","Woche ab "+week+". Nur symbolisch; eine echte Belohnung muss vorher privat vereinbart und persönlich bestätigt werden."));if(!v.redeemed){const b=el("button","Als eingelöst markieren","btn");b.onclick=()=>{if(!confirm("Wurde die vereinbarte Belohnung tatsächlich eingelöst?"))return;const latest=readReward();if(latest.vouchers[week]){latest.vouchers[week].redeemed=true;writeReward(latest)}overview()};voucher.append(b)}panel.append(voucher)}
 panel.append(toggle,el("p","Nur lokale Speicherung. Keine Auszahlung, kein echter Code, kein Schutz gegen absichtliche Manipulation des Browsers. Andere Geräte haben getrennte Fortschritte.","privacy"));
 return panel;
}

function overview(){
root.replaceChildren();
const entries=all(),newCount=entries.filter(x=>!status(x.key).attempts).length;
const review=entries.filter(x=>status(x.key).attempts&&status(x.key).due<=Date.now()).length;
const mastered=entries.filter(x=>status(x.key).streak>=3).length;
const box=el("section",undefined,"panel overview-card");box.append(el("span","DEIN KLEINER LERNPLAN · ♡","eyebrow"),el("h2","Deine Lernrunde ♡"),el("p","Du musst nicht alles auf einmal können. Jeder kleine Schritt zählt.","muted"));
const intro=el("ol");for(const line of ["Wähle ein Thema oder starte mit „Jetzt gezielt üben“.","Lies die Erklärung, überlege in Ruhe und wähle deine Antwort. Eine Runde hat bis zu acht Fragen.","Wiederhole schwierige Fragen später. Pausen sind jederzeit möglich."])intro.append(el("li",line));box.append(intro,el("p","Optional: Schalte unten das Wochenziel ein. Alle drei Fächer zählen zusammen; jede Frage zählt pro Tag nur einmal.","muted"),el("p","Du musst nicht perfekt sein, um Fortschritte zu machen.","motto"));
const stats=el("div",undefined,"stats");for(const t of ["Neu: "+newCount,"Jetzt üben: "+review,"Gut gefestigt: "+mastered])stats.append(el("span",t));box.append(stats);
const ready=entries.filter(x=>status(x.key).due<=Date.now());const btn=el("button",ready.length?"Jetzt gezielt üben →":"Für heute alles geschafft ♡","btn");btn.disabled=!ready.length;btn.onclick=()=>session(ready);box.append(btn);root.append(box);
root.append(rewardPanel(entries));
for(const q of quizzes){const items=(q.questions||[]).map(a=>({q,a,key:id(q,a)})).filter(x=>status(x.key).due<=Date.now());const panel=el("section",undefined,"panel topic-card");panel.append(el("span","QUIZ · "+items.length+" Fragen bereit","pill"),el("h2",q.title),el("p",q.description||"Kurzes Übungsquiz.","muted"));const b=el("button",items.length?"Dieses Thema üben":"Gerade nichts zu wiederholen","btn");b.disabled=!items.length;b.onclick=()=>session(items);panel.append(b);root.append(panel)}
root.append(el("p","Der Fortschritt wird nur in diesem Browser gespeichert. Auf anderen Geräten ist er nicht verfügbar. Wird der Browser-Speicher gelöscht, geht er verloren.","privacy"));
}
function session(items,extra=false){
const queue=items.slice().sort((x,y)=>(status(x.key).streak-status(y.key).streak)||(status(y.key).wrong-status(x.key).wrong)).slice(0,8);
let pos=0,correctCount=0,quickSeries=0;
function question(){
root.replaceChildren();
if(pos>=queue.length){const panel=el("section",undefined,"panel center result-card");panel.append(el("span","✨ Geschafft!","pill"),el("h2",correctCount===queue.length?"Stark gemacht! ♡":"Du hast heute dazugelernt! ♡"),el("p",correctCount+" von "+queue.length+" Antworten richtig. Fehler zeigen dir, was du als Nächstes üben kannst."),el("p","Du kannst stolz auf deinen Einsatz sein!","muted"));const b=el("button","Zurück zur Übersicht","btn");b.onclick=overview;panel.append(b);root.append(panel);return}
const {q,a,key}=queue[pos],card=el("section",undefined,"panel question-card");
const kicker=el("div",undefined,"question-kicker");kicker.append(el("span","✦ DEIN LERNMOMENT","eyebrow"),el("span","Frage "+(pos+1)+" von "+queue.length,"pill"));card.append(kicker,el("h2",q.title));
const bar=el("div",undefined,"bar");const fill=el("div");fill.style.width=(pos/queue.length*100)+"%";bar.append(fill);card.append(bar);
const tip=el("div",undefined,"lesson-cards");const explain=el("section",undefined,"lesson-explain");explain.append(el("strong","✦ Kurz erklärt"),el("p",q.explanation||""));const memory=el("section",undefined,"lesson-memory");memory.append(el("strong","♡ Merksatz"),el("p",q.memoryTip||""));tip.append(explain,memory);const prompt=el("div",undefined,"question-prompt");prompt.append(el("span","JETZT BIST DU DRAN","eyebrow"),el("h3",a.text));card.append(tip,prompt);
const fb=el("div"),next=el("button",pos===queue.length-1?"Ergebnis ansehen →":"Nächste Frage →","btn hidden");const buttons=[],shownAt=Date.now();let answered=false;
shuffledOptions(a.options||[]).forEach(({option,index:i})=>{const b=el("button",option,"option");b.onclick=()=>{if(answered)return;answered=true;const right=i===a.correctIndex;update(key,right);recordReward(key,right);if(right)correctCount++;quickSeries=Date.now()-shownAt<400?quickSeries+1:0;buttons.forEach(({button,index})=>{button.disabled=true;if(index===a.correctIndex)button.classList.add("right");if(index===i&&!right)button.classList.add("wrong")});fb.className="feedback praise-card";fb.setAttribute("role","status");fb.replaceChildren(el("strong",right?["Genau richtig! 🌟","Super gemacht! ✨","Klasse, weiter so! ♡"][pos%3]:"Guter Versuch! ♡ Das üben wir nochmal."),el("p",a.feedback||"Die richtige Antwort ist: "+a.options[a.correctIndex]));if(quickSeries>=4){fb.append(el("p","Du kannst dir ruhig Zeit zum Lesen nehmen. Es gibt keinen Zeitdruck.","muted"));quickSeries=0}next.classList.remove("hidden")};buttons.push({button:b,index:i});card.append(b)});
next.onclick=()=>{if(answered){pos++;question()}};const back=el("button","Pause / zur Übersicht","btn");back.onclick=overview;card.append(fb,next,back);root.append(card)
}question();
}
overview();
})();