const storageKey = 'me-first-v1';
const app = document.querySelector('#app');
const status = document.querySelector('#status');
const installButton = document.querySelector('#install');
const weekdays = Array.from({length: 7}, (_, index) => index);
const emptyWeek = () => weekdays.map(() => []);
const emptyPlan = () => ({training: emptyWeek(), meals: emptyWeek(), groceries: [], programs: weekdays.map(() => null)});
const dateFormat = new Intl.DateTimeFormat('de-DE', {weekday: 'short', day: '2-digit', month: '2-digit'});
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function monday(value = new Date()) {
  const d = typeof value === 'string' ? new Date(value + 'T12:00:00') : new Date(value);
  d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return [d.getFullYear(), d.getMonth()+1, d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
}
const level = v => [1,2,3].includes(v) ? v : 2;
const todayIndex = () => (new Date().getDay()+6)%7;
const sports = [{"id":"swim","name":"Schwimmen","plans":[["Technik · 1.600 m","400 m locker, 8 × 50 m Technik, 6 × 100 m locker bis mittel, 200 m ausschwimmen."],["Ausdauer · 2.500 m","400 m einschwimmen, 10 × 100 m in kontrolliertem Tempo, 4 × 200 m locker, 300 m ausschwimmen."],["Intervalle · 2.000 m","400 m locker, 12 × 100 m zügig mit ausreichender Pause, 8 × 50 m locker."]]},{"id":"gym","name":"Barn Gym","plans":[["Oberkörper","Klimmzüge, Liegestütze, Rudern, Dips: je 3 Sätze, sauber und mit Reserve."],["Unterkörper","Kniebeugen, Ausfallschritte, Hüftheben, Wadenheben: je 3 Sätze."],["Ganzkörper","Kniebeugen, Klimmzüge, Liegestütze, Plank: je 3 Sätze."]]},{"id":"yoga","name":"Yoga","plans":[["Yoga · Video 1",""],["Yoga · Video 2",""],["Yoga · Video 3",""]]},{"id":"run","name":"Laufen","plans":[["Locker","25–35 Minuten im Gesprächstempo."],["Ausdauer","40 Minuten locker, bei Bedarf kürzer."],["Intervalle","10 Minuten locker, 4 × 2 Minuten zügig mit 2 Minuten locker, 10 Minuten auslaufen."]]}];
const defaultRoutine = () => ({priorities:Object.fromEntries(sports.map(s=>[s.id,2])), meals:[], variants:{}, history:{}, dailyTasks:{}, dailySport:{}, yogaRestored:true, moves:[], activities:sports.map(s=>({...s}))});
function normalizeRoutine(value, plan) {
 const base=defaultRoutine();
 if(Array.isArray(value?.activities))base.activities=value.activities.filter(s=>isObject(s)&&typeof s.id==='string'&&/^[a-zA-Z0-9-]+$/.test(s.id)&&typeof s.name==='string'&&Array.isArray(s.plans)&&s.plans.length<=5&&s.plans.every(p=>isTextList(p)&&p.length===2));
 for(const s of base.activities) base.priorities[s.id]=level(value?.priorities?.[s.id]);
 base.meals=Array.isArray(value?.meals)&&value.meals.every(isTextList)&&value.meals.every(m=>m.length===3)?value.meals:plan.meals.filter(m=>m.length===3);
 base.variants=Object.fromEntries(base.activities.filter(s=>Array.isArray(value?.variants?.[s.id])&&value.variants[s.id].length<=5&&value.variants[s.id].every(p=>isTextList(p)&&p.length===2)).map(s=>[s.id,value.variants[s.id]]));
 base.history=isObject(value?.history)?Object.fromEntries(Object.entries(value.history).filter(([k,v])=>/^\d+$/.test(k)&&isObject(v)&&typeof v.sport?.id==='string'&&typeof v.sport?.name==='string'&&isTextList(v.plan)&&v.plan.length===2&&typeof v.id==='string'&&Number(k)===v.n)):{};
 base.dailyTasks=isObject(value?.dailyTasks)?Object.fromEntries(Object.entries(value.dailyTasks).filter(([k,v])=>/^\d+$/.test(k)&&Array.isArray(v)&&v.every(t=>isObject(t)&&typeof t.id==='string'&&typeof t.name==='string'&&typeof t.t==='string'))):{};
 base.moves=Array.isArray(value?.moves)?value.moves.filter(m=>isObject(m)&&typeof m.id==='string'&&Number.isInteger(m.target)&&Number.isInteger(m.origin)):[];
 if(Number.isInteger(value?.dailyCapacity?.date)&&Number.isInteger(value?.dailyCapacity?.count)&&value.dailyCapacity.count>=0)base.dailyCapacity=value.dailyCapacity;
 base.dailySport=isObject(value?.dailySport)?value.dailySport:{};
 if(!value?.yogaRestored&&!base.activities.some(s=>s.id==='yoga'||s.name.toLowerCase()==='yoga')){base.activities.push({id:'yoga',name:'Yoga',plans:[]});base.priorities.yoga=2;}
 base.yogaRestored=true;
 base.secondary=isObject(value?.secondary)?value.secondary:{};
 base.foodExtra=typeof value?.foodExtra==='string'?value.foodExtra:'';
 base.dailyMenus=isObject(value?.dailyMenus)?Object.fromEntries(Object.entries(value.dailyMenus).filter(([k,m])=>/^\d+$/.test(k)&&isTextList(m)&&m.length===3)):{};
 base.taskOrder=isTextList(value?.taskOrder)?value.taskOrder:[];
 return base;
}
function emptyState() {
  const start = monday();
  return {projects: Object.create(null), checks: {}, start, plan: emptyPlan(), routine:defaultRoutine()};
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isTextList = value => Array.isArray(value) && value.every(text => typeof text === 'string');
const isWeek = value => Array.isArray(value) && value.length === 7 && value.every(isTextList);
function validate(data, fallbackPlan = emptyPlan()) {
  if (!isObject(data) || !isObject(data.projects) || !isObject(data.checks)
    || typeof data.start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.start)
    || !Number.isFinite(Date.parse(data.start))
    || new Date(data.start).toISOString().slice(0, 10) !== data.start
    || !Object.values(data.checks).every(value => typeof value === 'boolean')) {
    throw new Error('Ungültiger Wochenstand');
  }

  const projects = Object.create(null);
  for (const [name, tasks] of Object.entries(data.projects)) {
    if (!name.trim() || !Array.isArray(tasks)
      || !tasks.every(task => isObject(task) && typeof task.id === 'string' && typeof task.t === 'string'
        && (task.done === undefined || typeof task.done === 'boolean'))
      || new Set(tasks.map(task => task.id)).size !== tasks.length) {
      throw new Error('Ungültige Projektaufgaben');
    }
    projects[name] = tasks.map(({id, t, done, priority, urgency}) => ({id, t, done: Boolean(done), priority: level(priority), urgency: level(urgency)}));
  }

  const plan = data.plan === undefined ? fallbackPlan : data.plan;
  if (!isObject(plan) || !isWeek(plan.training) || !isWeek(plan.meals) || !isTextList(plan.groceries)
    || !Array.isArray(plan.programs) || plan.programs.length !== 7
    || !plan.programs.every(program => program === null || (isObject(program)
      && typeof program.title === 'string' && typeof program.text === 'string'))) {
    throw new Error('Ungültiger Wochenplan');
  }
  // Preserve existing dated check keys when normalizing legacy non-Monday weeks.
  const start = monday(data.start);
  const offset = (new Date(data.start+'T12:00:00').getDay()+6)%7;
  const checks = {...data.checks};
  if (offset) {
    for (const [key,value] of Object.entries(data.checks)) {
      if (!key.startsWith(data.start+':')) continue;
      const id = key.slice(11);
      let index, entry, kind;
      if (/^s[0-6]$/.test(id)) {kind='s';index=Number(id.slice(1));}
      else if (/^t\d+$/.test(id)) {kind='t';index=Math.floor(Number(id.slice(1))/2);entry=Number(id.slice(1))%2;}
      else if (/^t\d+-\d+$/.test(id)) {kind='t';[index,entry]=id.slice(1).split('-').map(Number);}
      else if (/^g\d+$/.test(id)) {checks[start+':'+id]=value;continue;}
      else continue;
      const shifted=index+offset;
      const target=new Date(start+'T12:00:00');target.setDate(target.getDate()+shifted);
      const slot=shifted%7;
      checks[monday(target)+':'+(kind==='s'?'s'+slot:trainingId(slot,entry))]=value;
    }
  }
  const rotate = arr => arr.map((_,i)=>arr[(i-offset+7)%7]);
  const normalizedPlan = offset ? {...plan,training:rotate(plan.training),meals:rotate(plan.meals),programs:rotate(plan.programs)} : plan;
  return {projects, checks, start, plan:normalizedPlan, routine:normalizeRoutine(data.routine,normalizedPlan)};
}

const trainingId = (dayIndex, entry) => entry < 2 ? 't' + (dayIndex * 2 + entry) : `t${dayIndex}-${entry}`;
let state = emptyState();
let page = 'home';
let day = 0;
let windowStart=0;
try {
  const saved = localStorage.getItem(storageKey);
  if (saved !== null) state = validate(JSON.parse(saved));
} catch {
  status.textContent = 'Der gespeicherte Stand konnte nicht geladen werden.';
}

function save(nextState) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextState));
    state = nextState;
    return true;
  } catch {
    alert('Die Änderung konnte nicht gespeichert werden. Prüfe den Browserspeicher.');
    return false;
  }
}

function go(destination) {
  if (['today','training','food'].includes(destination)) {day=0;windowStart=0;}
  page = destination;
  render();
  window.scrollTo(0, 0);
}

function date(index) {
  const value = new Date();
  value.setHours(12,0,0,0);
  value.setDate(value.getDate() + index);
  return dateFormat.format(value);
}

const checkKey = id => {
  if (id.startsWith('r')||id.startsWith('meal-')) return 'routine:'+id;
  if (id.startsWith('g')) return state.start + ':' + id;
  const d = new Date();
  if (['today','training','food'].includes(page)) d.setDate(d.getDate()+day);
  else { const slot = id.startsWith('s') ? Number(id.slice(1)) : id.includes('-') ? Number(id.slice(1).split('-')[0]) : Math.floor(Number(id.slice(1))/2); d.setDate(d.getDate()+(slot-todayIndex()+7)%7); }
  return monday(d)+':'+id;
};
function scheduled(index) {
 const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+index);
 const n=Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
 if(index<=0&&state.routine.history[n])return state.routine.history[n];
 const sports=state.routine.activities;
 if(!sports.length)return {id:'r'+n+'-none',sport:{id:'none',name:'Kein Training'},plan:['',''],n};
 const pool=sports.flatMap(s=>Array(state.routine.priorities[s.id]).fill(s));
 const order=[];const counts=Object.fromEntries(sports.map(s=>[s.id,0]));
 while(order.length<pool.length){const s=sports.filter(s=>counts[s.id]<state.routine.priorities[s.id]).sort((a,b)=>(counts[a.id]/state.routine.priorities[a.id]-counts[b.id]/state.routine.priorities[b.id])||(state.routine.priorities[b.id]-state.routine.priorities[a.id]))[0];order.push(s);counts[s.id]++;}
 const pick=order[((n%order.length)+order.length)%order.length];
 const plans=state.routine.variants[pick.id]||pick.plans;
 const count=plans.length;
 const variant=count?((Math.floor(n/order.length)+order.slice(0,((n%order.length)+order.length)%order.length).filter(s=>s.id===pick.id).length)%count+count)%count:-1;
 return {id:'r'+n+'-'+pick.id+'-'+variant, sport:pick, plan:plans[variant]||['',''], n};
}
function routinePage(){
 return header('Routine')+'<h2>Training</h2>'+state.routine.activities.map(s=>'<div class="panel routine-sport" data-activity-title="'+escapeHtml(s.id)+'"><div class="row"><h2>'+escapeHtml(s.name)+'</h2><button class="rating-button level-'+state.routine.priorities[s.id]+'" data-sport="'+s.id+'">'+levelNames[state.routine.priorities[s.id]]+'</button></div>'+(state.routine.variants[s.id]||s.plans).map((p,i)=>'<details data-variant="'+s.id+':'+i+'"><summary>'+escapeHtml(p[0])+'</summary>'+(p[1]?'<p class="program">'+escapeHtml(p[1])+'</p>':'')+'</details>').join('')+((state.routine.variants[s.id]||s.plans).length<5?'<button class="variant-add" data-add-variant="'+s.id+'" aria-label="Variation hinzufügen">＋</button>':'')+'</div>').join('')+'<button class="variant-add" data-add-activity aria-label="Sportart hinzufügen">＋</button><h2>Ernährung</h2><p class="muted">Erstelle Essenspläne und wähle im Daily für jeden Tag einen davon aus.</p>'+state.routine.meals.map((m,i)=>'<div class="panel meal-card" data-meal-block="'+i+'">'+m.map((meal,j)=>meal.trim()?'<div class="meal-line"><small>'+['Frühstück','Mittagessen','Abendessen'][j]+'</small><span>'+escapeHtml(meal)+'</span></div>':'').join('')+'</div>').join('')+'<button class="variant-add" data-add-menu aria-label="Menü hinzufügen">＋</button><div class="panel food-extra"><h2>Ergänzung</h2><p class="muted">Deine tägliche Ernährungsvorgabe erscheint als Checkbox im Daily.</p><form data-food-extra class="add"><input name="extra" placeholder="z. B. glutenfrei, zuckerfrei" aria-label="Ergänzung" value="'+escapeHtml(state.routine.foodExtra||'')+'"><button class="circle-ok" aria-label="Speichern">✓</button></form></div>';
}
function checklistItem(id, title) {
  return `<label><input type="checkbox" data-check="${escapeHtml(id)}" ${state.checks[checkKey(id)] ? 'checked' : ''}><span>${escapeHtml(title)}</span></label>`;
}

function tile(destination, title, done, total, primary = false) {
  return `<button class="tile ${primary ? 'primary' : ''}" data-go="${escapeHtml(destination)}">
    <strong>${escapeHtml(title)}</strong><small>${done}/${total} erledigt</small>
    <progress value="${done}" max="${total || 1}"></progress></button>`;
}

function applyTheme(dark){document.documentElement.dataset.theme=dark?'dark':'light';document.querySelector('meta[name="theme-color"]').content=dark?'#111b29':'#edf6ff';document.querySelectorAll('[data-theme-toggle]').forEach(b=>{b.textContent=dark?'☀':'☾';b.setAttribute('aria-pressed',String(dark));b.setAttribute('aria-label',dark?'Hellen Modus aktivieren':'Dark Mode aktivieren');});}
const themeButton=()=>'<button type="button" class="theme-toggle" data-theme-toggle aria-label="Darstellung wechseln" aria-pressed="'+(document.documentElement.dataset.theme==='dark')+'">'+(document.documentElement.dataset.theme==='dark'?'☀':'☾')+'</button>';
function syncTheme() {
  try {
    applyTheme(localStorage.getItem('my-coach-theme') === 'dark');
  } catch {
    // The chosen theme still applies for the current page.
  }
}
window.addEventListener('storage', event => {
  if (event.key === 'my-coach-theme' || event.key === null) syncTheme();
});
window.addEventListener('pageshow', syncTheme);
syncTheme();
document.addEventListener('click',e=>{if(!e.target.closest('[data-theme-toggle]'))return;const dark=document.documentElement.dataset.theme!=='dark';applyTheme(dark);try{localStorage.setItem('my-coach-theme',dark?'dark':'light');}catch{}});

const header = title => `<div class="row"><h1>${escapeHtml(title)}</h1><div class="header-actions">${themeButton()}<button class="home-back" data-go="home">Home</button></div></div>`;


function dayNumber(index){const d=new Date();d.setDate(d.getDate()+index);return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);}
function todayCapacity(){
 const setting=state.routine.dailyCapacity;
 return setting?.date===dayNumber(0)?Math.max(0,setting.count):3;
}
function pruneDeletedTasks(projects){
 const dailyTasks=Object.fromEntries(Object.entries(state.routine.dailyTasks||{}).map(([date,tasks])=>[date,tasks.filter(t=>projects[t.name]?.some(x=>x.id===t.id))]));
 const ids=new Set(Object.values(projects).flat().map(t=>t.id));
 return {...state.routine,dailyTasks,taskOrder:(state.routine.taskOrder||[]).filter(id=>ids.has(id)),moves:(state.routine.moves||[]).filter(m=>ids.has(m.id))};
}
function dailyTasks(index){
 const today=dayNumber(0);
 const completedFor=n=>(state.routine.dailyTasks[n]||[]).map(t=>{const live=state.projects[t.name]?.find(x=>x.id===t.id);return live?{...live,name:t.name}:null;}).filter(t=>t?.done);
 if(index<0)return completedFor(today+index);
 const ranked=rankedTasks();
 let offset=0,result=[];
 for(let i=0;i<=index;i++){
  const completed=completedFor(today+i);
  const count=Math.max(0,(i===0?todayCapacity():3)-completed.length);
  result=[...completed,...ranked.slice(offset,offset+count)];
  offset+=count;
 }
 return result;
}
function moveDaily(id,delta){
 const open=dailyTasks(day).filter(t=>!t.done);
 const valid=day===0&&delta===1&&open.at(-1)?.id===id||day===1&&delta===-1&&open[0]?.id===id;
 if(!valid)return;
 const count=Math.max(0,todayCapacity()-delta);
 if(save({...state,routine:{...state.routine,moves:[],dailyCapacity:{date:dayNumber(0),count}}}))render();
}
function ensureDaily(){
 if(page!=='today'||day<0)return;
 const n=dayNumber(day),tasks=dailyTasks(day);
 if(JSON.stringify(state.routine.dailyTasks[n])!==JSON.stringify(tasks))save({...state,routine:{...state.routine,dailyTasks:{...state.routine.dailyTasks,[n]:tasks}}});
}
function dailySessions(index){
 const n=dayNumber(index),s=scheduled(index),custom=state.routine.dailySport?.[n]||{};
 return [...(s.sport.id!=='none'&&!custom.removed?.includes(s.id)?[s]:[]),...(custom.extra||[])];
}
async function editDailySport(id){
 const n=dayNumber(day),session=dailySessions(day).find(s=>s.id===id);
 if(session){if(!await ask(session.sport.name+' aus diesem Tagesplan löschen?','Training löschen'))return;const dailySport={...state.routine.dailySport},old=dailySport[n]||{};dailySport[n]={extra:(old.extra||[]).filter(s=>s.id!==id),removed:[...(old.removed||[]),id]};if(save({...state,routine:{...state.routine,dailySport}}))render();return;}
 const dialog=document.querySelector('#daily-sport-dialog');if(dialog.open)return;
 const select=dialog.querySelector('[data-sport-options]'),input=dialog.querySelector('input');let selected='',variant=-1;const variants=dialog.querySelector('[data-daily-variants]');
 const showVariants=()=>{const sport=state.routine.activities.find(s=>s.id===selected);const plans=sport?(state.routine.variants[sport.id]||sport.plans):[];variant=plans.length?0:-1;variants.hidden=!plans.length||!!session;variants.innerHTML='<small>Trainingsvariation auswählen</small>'+plans.map((p,i)=>'<button type="button" data-variant-choice="'+i+'" aria-pressed="'+(i===variant)+'">'+escapeHtml(p[0])+'</button>').join('');};
 variants.onclick=e=>{const b=e.target.closest('[data-variant-choice]');if(!b)return;variant=Number(b.dataset.variantChoice);variants.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));};showVariants();
 dialog.querySelector('h2').textContent=session?'Training entfernen':'Training hinzufügen';
 select.innerHTML=state.routine.activities.map(s=>'<button type="button" data-choice="'+escapeHtml(s.id)+'" aria-pressed="false">'+escapeHtml(s.name)+'</button>').join('');select.onclick=e=>{const b=e.target.closest('[data-choice]');if(!b)return;selected=b.dataset.choice;input.value='';select.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));showVariants();};input.oninput=()=>{selected='';select.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed','false'));showVariants();};
 select.hidden=!!session;dialog.querySelector('[data-custom-sport]').hidden=!!session;input.value='';dialog.querySelector('[data-session-name]').textContent=session?session.sport.name:'';
 dialog.querySelector('[value=delete]').hidden=!session;dialog.querySelector('[value=save]').hidden=!!session;dialog.returnValue='';
 dialog.addEventListener('close',()=>{const dailySport={...state.routine.dailySport};const old=dailySport[n]||{};let extra=[...(old.extra||[])],removed=[...(old.removed||[])];
 if(dialog.returnValue==='delete'&&session){extra=extra.filter(s=>s.id!==id);removed.push(id);}
 else if(dialog.returnValue==='save'&&!session){const sport=state.routine.activities.find(s=>s.id===selected)||{id:'custom',name:input.value.trim()};if(!sport.name)return;extra.push({id:'r'+n+'-extra-'+crypto.randomUUID(),sport:{id:sport.id,name:sport.name},plan:(state.routine.variants[sport.id]||sport.plans||[])[variant]||['',''],n});}
 else return;dailySport[n]={extra,removed};if(save({...state,routine:{...state.routine,dailySport}}))render();
 },{once:true});dialog.showModal();
}
let sportHold,sportTarget,sportX,sportY,sportSuppressUntil=0;
app.addEventListener('click',e=>{if(Date.now()<sportSuppressUntil&&e.target.closest('[data-daily-sport]')){e.preventDefault();e.stopImmediatePropagation();}},true);
function cancelSportHold(){clearTimeout(sportHold);sportTarget=null;}
app.addEventListener('pointerdown',e=>{cancelSportHold();const el=e.target.closest('[data-daily-sport]');if(!el||e.button!==0)return;sportTarget=el;sportX=e.clientX;sportY=e.clientY;sportHold=setTimeout(()=>{if(sportTarget===el){cancelSportHold();sportSuppressUntil=Date.now()+800;editDailySport(el.dataset.dailySport);}},550);});
app.addEventListener('pointermove',e=>{if(sportTarget&&Math.hypot(e.clientX-sportX,e.clientY-sportY)>10)cancelSportHold();});
window.addEventListener('pointerup',cancelSportHold);window.addEventListener('pointercancel',cancelSportHold);
app.addEventListener('contextmenu',e=>{const el=e.target.closest('[data-daily-sport]');if(el){e.preventDefault();cancelSportHold();editDailySport(el.dataset.dailySport);}});
app.addEventListener('click',e=>{if(e.target.closest('[data-add-daily-sport]'))editDailySport(null);});
function secondaryTasks(index){const a=state.routine.secondary?.[dayNumber(index)];return Array.isArray(a)?a:[];}
function selectedMenu(index){return state.routine.dailyMenus?.[dayNumber(index)]||[];}
function dayProgress(index){const n=dayNumber(index),session=scheduled(index),tasks=dailyTasks(index);const meals=selectedMenu(index);const d=new Date();d.setDate(d.getDate()+index);const slot=((todayIndex()+index)%7+7)%7;const ids=meals.flatMap((meal,i)=>meal.trim()?['routine:meal-'+n+'-'+i]:[]);if(state.routine.foodExtra?.trim())ids.push(monday(d)+':s'+slot);ids.push(...dailySessions(index).map(s=>'routine:'+s.id));const secondary=secondaryTasks(index);const done=tasks.filter(t=>t.done).length+ids.filter(id=>state.checks[id]).length+secondary.filter(t=>t.done).length;return {done,total:tasks.length+ids.length+secondary.length};}
function progressPanel(index){const p=dayProgress(index);return `<div class="panel daily-progress"><small>${date(index)}</small><h2>${Math.round(p.done/Math.max(1,p.total)*100)} %</h2><progress value="${p.done}" max="${p.total||1}"></progress><p>${p.done}/${p.total} Tagespunkte erledigt</p></div>`;}
function home() {
  const daily=dayProgress(0);
  return `<div class="row"><h1 class="app-title">MyCoach <span>Life Plan</span></h1>${themeButton()}</div>
    <div class="panel home-progress" data-go="today" role="button" tabindex="0" style="cursor:pointer"><small>${date(0)}</small>
      <h2>${Math.round(daily.done / Math.max(1,daily.total) * 100)} %</h2>
      <progress value="${daily.done}" max="${daily.total||1}"></progress>
      <p>${daily.done}/${daily.total} Tagespunkte erledigt</p>
      <div class="day-link"><strong>Tagesplan</strong></div></div>
    <h2>Gesundheit</h2>
    <div class="grid"><button class="tile primary health-tile" data-go="training"><strong>Training</strong></button>
    <button class="tile primary health-tile" data-go="food"><strong>Ernährung</strong></button></div>
    <h2>Projekte</h2>
    <div class="grid">${Object.entries(state.projects).map(([name, tasks]) =>
      `<div class="project-tile">${tile('project:' + name, name, tasks.filter(task => task.done).length, tasks.length)}<button type="button" class="project-x" hidden data-delete-project="${escapeHtml(name)}" aria-label="${escapeHtml(name)} löschen">×</button></div>`).join('')}</div>
    <form class="add" data-form="project"><input name="name" type="text" aria-label="Neues Projekt" placeholder="Neues Projekt" required><button>Hinzufügen</button></form>
    ${Object.keys(state.projects).length ? '' : '<p><button data-go="settings">Vorhandenes Backup importieren</button></p>'}`;
}

const levelNames = ['','Niedrig','Mittel','Hoch'];
function rankedTasks() {
  const order=new Map((state.routine.taskOrder||[]).map((id,i)=>[id,i]));
  return Object.entries(state.projects).flatMap(([name,tasks])=>tasks.filter(t=>!t.done).map(t=>({...t,name})))
    .sort((a,b)=>(b.priority*b.urgency-a.priority*a.urgency)||(b.priority-a.priority)||(b.urgency-a.urgency)||((order.get(a.id)??Infinity)-(order.get(b.id)??Infinity)));
}
function ratings(task,name) {
  return '<div class="ratings" style="display:grid;grid-template-columns:90px 90px;justify-content:end;width:100%;margin:2px 0 12px;gap:12px">'+['priority','urgency'].map(k=>`<div class="rating-label">${k==='priority'?'Priorität':'Dringlichkeit'}<button type="button" class="rating-button level-${level(task[k])}" data-rate="${k}" data-project="${escapeHtml(name)}" data-id="${escapeHtml(task.id)}">${levelNames[level(task[k])]}</button></div>`).join('')+'</div>';
}
function sameRank(a,b){return !!a&&!!b&&!a.done&&!b.done&&a.priority===b.priority&&a.urgency===b.urgency;}
function reorderDaily(id,delta){
 if(day<0)return;
 const list=dailyTasks(day),i=list.findIndex(t=>t.id===id),a=list[i],b=list[i+delta];
 if(!sameRank(a,b))return;
 const order=rankedTasks().map(t=>t.id),x=order.indexOf(a.id),y=order.indexOf(b.id);
 if(x<0||y<0)return;[order[x],order[y]]=[order[y],order[x]];
 if(save({...state,routine:{...state.routine,taskOrder:order}}))render();
}
function reorderButtons(top,i){return '';}
let taskDrag=null,dragClickUntil=0;
function clearTaskDrag(commit=false){
 const d=taskDrag;if(!d)return;taskDrag=null;clearTimeout(d.timer);
 if(!d.active)return;
 d.ghost.remove();d.rows.forEach(r=>{r.classList.remove('drag-source','drag-target');});
 dragClickUntil=Date.now()+450;
 if(!commit||d.target===d.index)return;
 const list=dailyTasks(day),a=list[d.index],b=list[d.target];
 if(!sameRank(a,b)||a.id!==d.id)return;
 const order=rankedTasks().map(t=>t.id),from=order.indexOf(a.id),to=order.indexOf(b.id);
 if(from<0||to<0)return;order.splice(from,1);order.splice(to,0,a.id);
 if(save({...state,routine:{...state.routine,taskOrder:order}}))render();
}
function beginTaskDrag(e){
 const row=e.target.closest('[data-drag-task]');if(!row||e.target.closest('button,input')||e.button!==0||day<0)return;
 if(taskDrag)clearTaskDrag();
 const list=dailyTasks(day),index=list.findIndex(t=>t.id===row.dataset.dragTask);
 if(!sameRank(list[index],list[index-1])&&!sameRank(list[index],list[index+1]))return;
 const rows=[...row.parentElement.querySelectorAll('[data-drag-task]')],rect=row.getBoundingClientRect();
 const d={row,rows,index,target:index,id:row.dataset.dragTask,x:e.clientX,y:e.clientY,offset:e.clientY-rect.top,pointer:e.pointerId,active:false,touch:!!e.touch};taskDrag=d;
 d.timer=setTimeout(()=>{if(taskDrag!==d)return;d.active=true;d.ghost=row.cloneNode(true);d.ghost.removeAttribute('data-drag-task');d.ghost.classList.add('task-ghost');d.ghost.setAttribute('aria-hidden','true');Object.assign(d.ghost.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px'});document.body.append(d.ghost);row.classList.add('drag-source');if(!d.touch)try{row.setPointerCapture(d.pointer);}catch{}},350);
}
function moveTaskDrag(e){const d=taskDrag;if(!d||e.pointerId!==d.pointer)return;if(!d.active){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>10)clearTaskDrag();return;}e.preventDefault();d.ghost.style.top=(e.clientY-d.offset)+'px';const list=dailyTasks(day);let target=d.index,best=Infinity;d.rows.forEach((row,i)=>{if(i!==d.index&&!sameRank(list[d.index],list[i]))return;const r=row.getBoundingClientRect(),dist=Math.abs(e.clientY-(r.top+r.height/2));if(dist<best){best=dist;target=i;}});d.target=target;d.rows.forEach((r,i)=>r.classList.toggle('drag-target',i===target&&i!==d.index));}
window.addEventListener('pointerup',e=>{if(!taskDrag?.touch&&taskDrag?.pointer===e.pointerId)clearTaskDrag(true);});
window.addEventListener('pointercancel',e=>{if(taskDrag?.pointer===e.pointerId)clearTaskDrag();});
app.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')beginTaskDrag(e);});
window.addEventListener('pointermove',e=>{if(!taskDrag?.touch)moveTaskDrag(e);},{passive:false});
app.addEventListener('touchstart',e=>{if(e.touches.length!==1){clearTaskDrag();return;}const t=e.changedTouches[0];beginTaskDrag({target:e.target,button:0,clientX:t.clientX,clientY:t.clientY,pointerId:t.identifier,touch:true});},{passive:true});
app.addEventListener('touchmove',e=>{const d=taskDrag;if(!d?.touch)return;const t=Array.from(e.changedTouches).find(t=>t.identifier===d.pointer);if(!t)return;if(!e.cancelable){clearTaskDrag();return;}moveTaskDrag({pointerId:t.identifier,clientX:t.clientX,clientY:t.clientY,preventDefault:()=>e.preventDefault()});},{passive:false});
app.addEventListener('touchend',e=>{if(taskDrag?.touch&&Array.from(e.changedTouches).some(t=>t.identifier===taskDrag.pointer)){if(taskDrag.active&&e.cancelable)e.preventDefault();clearTaskDrag(true);}},{passive:false});
app.addEventListener('touchcancel',()=>{if(taskDrag?.touch)clearTaskDrag();});
app.addEventListener('click',e=>{if(Date.now()<dragClickUntil&&e.target.closest('.top-task')){e.preventDefault();e.stopImmediatePropagation();}},true);
app.addEventListener('contextmenu',e=>{if(e.target.closest('[data-drag-task]'))e.preventDefault();});
function topTasks() {
  const ranked=rankedTasks();
  const offset=day;
  const top=dailyTasks(offset);
  const matrix='<details><summary>Prioritätenliste anzeigen</summary><table class="matrix"><thead><tr><th>P / D</th><th>Niedrig</th><th>Mittel</th><th>Hoch</th></tr></thead><tbody>'+[3,2,1].map(p=>'<tr><th>'+levelNames[p]+'</th>'+[1,2,3].map(d=>'<td>'+ranked.filter(t=>t.priority===p&&t.urgency===d).length+'</td>').join('')+'</tr>').join('')+'</tbody></table><small>Priorität × Dringlichkeit · Anzahl offener Aufgaben</small></details>';
  return '<div class="panel"><h2>To-dos primär</h2>'+ (top.length?top.map((t,i)=>`<div class="top-task" data-drag-task="${escapeHtml(t.id)}" ${day>=0&&(sameRank(t,top[i-1])||sameRank(t,top[i+1]))?'data-draggable':''}><label><input type="checkbox" data-task="${escapeHtml(t.id)}" data-project="${escapeHtml(t.name)}" ${t.done?'checked':''} ${state.projects[t.name]?.some(x=>x.id===t.id)?'':'disabled'}><span><strong>${i+1}. ${escapeHtml(t.t)}</strong><br><small>${escapeHtml(t.name)} · P: ${levelNames[t.priority]} · D: ${levelNames[t.urgency]}</small></span></label>${reorderButtons(top,i)}${!t.done&&((day===0&&top.filter(x=>!x.done).at(-1)?.id===t.id)||(day===1&&top.find(x=>!x.done)?.id===t.id))?`<div class="day-move"><button data-move-id="${escapeHtml(t.id)}" data-move-delta="${day===0?1:-1}" aria-label="${day===0?'Auf morgen verschieben':'Auf heute vorziehen'}">${day===0?'→':'←'}</button></div>`:''}</div>`).join(''):'<p>Für diesen Tag sind keine weiteren Projektaufgaben eingeplant.</p>')+matrix+'</div>';
}
function week() {
  const selection = Array.from({length:21},(_,i)=>windowStart+i-7).map(index => `<button data-day="${index}" class="${index === day ? 'selected' : ''}">${index === 0 ? 'Heute' : date(index)}</button>`).join('');
  const slot = ((todayIndex()+day)%7+7)%7;
  const session=scheduled(day);
  const program=session.plan[0]?{title:session.plan[0],text:session.plan[1]}:null;
  const training=dailySessions(day).map(s=>'<div class="daily-sport" data-daily-sport="'+escapeHtml(s.id)+'">'+checklistItem(s.id,s.sport.name+(s.plan[0]?' · '+s.plan[0]:''))+(s.plan[0]?'<details><summary>'+escapeHtml(s.plan[0])+'</summary><p class="program">'+escapeHtml(s.plan[1])+'</p></details>':'')+'</div>').join('');
  const menus=state.routine.meals;
  const meals = selectedMenu(day).map((meal, index) =>
    meal.trim()?`<div class="meal-check"><label><input type="checkbox" data-check="meal-${session.n}-${index}" ${state.checks[checkKey('meal-'+session.n+'-'+index)]?'checked':''}><span class="meal-line"><small>${['Frühstück','Mittagessen','Abendessen'][index]}</small><span>${escapeHtml(meal)}</span></span></label></div>`:'').join('');
  return header({today: 'Tagesplan', training: 'Training', food: 'Ernährung'}[page]) + `<div class="timeline-viewport" data-swipe-week><div class="timeline-track">${selection}</div></div><p class="muted">${date(day)}</p>`
    + (page === 'today' ? progressPanel(day)+topTasks()+secondaryPanel() : '')
    + (page === 'food' ? '' : `<div class="panel"><h2>Training</h2>${training || '<p>Für diesen Tag ist kein Training hinterlegt.</p>'}
      <button class="variant-add" data-add-daily-sport aria-label="Training hinzufügen">＋</button></div>`)
    + (page === 'training' ? '' : `<div class="panel"><h2>Ernährung</h2><p class="muted">Wähle deinen Essensplan für diesen Tag.</p><button class="choose-menu" data-choose-menu>${selectedMenu(day).length?'Essensplan wechseln':'Essensplan auswählen'}</button>${meals || '<p>Noch kein Essensplan ausgewählt.</p>'}
      ${state.routine.foodExtra?.trim()?'<div class="daily-food-extra"><small>Ergänzung</small>'+checklistItem('s'+slot,state.routine.foodExtra)+'</div>':''}<p><button data-go="shop">Einkaufsliste</button></p></div>`);
}

function project(name) {
  const tasks = state.projects[name];
  if (!tasks) return home();
  const done = tasks.filter(task => task.done).length;
  return header(name).replace('<h1>','<h1 data-project-title>') + `<div class="panel">${done}/${tasks.length} erledigt
    <progress value="${done}" max="${tasks.length || 1}"></progress></div>`
    + tasks.map(task => `<div class="task"><label>
      <input type="checkbox" data-task="${escapeHtml(task.id)}" ${task.done ? 'checked' : ''}><span data-rename="${escapeHtml(task.id)}" data-project="${escapeHtml(name)}" style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:pan-y">${escapeHtml(task.t)}</span></label>
      <button class="del" data-delete="${escapeHtml(task.id)}" aria-label="Aufgabe löschen">×</button></div>${ratings(task,name)}`).join('')
    + '<form class="add" data-form="task"><input name="name" type="text" aria-label="Neue Aufgabe" placeholder="Neue Aufgabe" required><button>Hinzufügen</button></form>';
}

function settings() {
 return header('Daten') + `<div class="panel data-panel"><h2>Backup</h2><p class="muted">Sichere deine Aufgaben, Routinen und Fortschritte als Datei.</p><button id="export">Backup exportieren</button></div>
 <div class="panel data-panel"><h2>Wiederherstellen</h2><p class="muted">Importiere eine Backup-Datei. Deine aktuellen App-Daten werden dabei ersetzt.</p><label class="backup-import">Backup importieren<input type="file" id="import" accept=".json,application/json"></label></div>
 <div class="panel data-panel"><h2>Lokaler Speicher</h2><p class="muted">Deine Daten bleiben auf diesem Gerät. Ein Backup schützt vor Datenverlust.</p><button id="persist">Dauerhaften Speicher aktivieren</button><p id="storage-result" role="status"></p></div>`;
}

function render() {
  if (page === 'home') app.innerHTML = home();
  else if (['today', 'training', 'food'].includes(page)) app.innerHTML = week();
  else if (page === 'routine') app.innerHTML = routinePage();
  else if (page === 'shop') app.innerHTML = header('Einkaufsliste')
    + (state.plan.groceries.map((title,index)=>`<div class="task"><label><input type="checkbox" data-check="g${index}" ${state.checks[checkKey('g'+index)]?'checked':''}><span data-rename-grocery="${index}" style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:pan-y">${escapeHtml(title)}</span></label><button class="del" data-delete-grocery="${index}" aria-label="Eintrag löschen">×</button></div>`).join('') || '<p>Keine Einträge hinterlegt.</p>')
    + '<form class="add" data-form="grocery"><input name="name" type="text" placeholder="Neuer Einkauf" aria-label="Neuer Einkauf" required><button>Hinzufügen</button></form>';
  else if (page.startsWith('project:')) app.innerHTML = project(page.slice(8));
  else app.innerHTML = settings();
  if(page==='today'){const selected=day;requestAnimationFrame(()=>{if(page==='today'&&day===selected)ensureDaily();});}
}

function exportBackup() {
  const exportedAt = new Date();
  const url = URL.createObjectURL(new Blob([JSON.stringify({...state,exportedAt:exportedAt.toISOString()}, null, 2)], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  const stamp = [exportedAt.getFullYear(),String(exportedAt.getMonth()+1).padStart(2,'0'),String(exportedAt.getDate()).padStart(2,'0')].join('-')+'_'+[exportedAt.getHours(),exportedAt.getMinutes(),exportedAt.getSeconds()].map(n=>String(n).padStart(2,'0')).join('-');
  link.download = 'MyCoach-Life-Plan-Backup_'+stamp+'.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function requestPersistence() {
  let granted = false;
  try {
    granted = await navigator.storage.persisted() || await navigator.storage.persist();
  } catch {
    // The browser may not support persistent storage.
  }
  const message = document.querySelector('#storage-result');
  if (message) message.textContent = granted
    ? 'Dauerhafter Browserspeicher ist aktiv. Ein Backup schützt auch beim Löschen der Browserdaten.'
    : 'Der Browser hat dauerhaften Speicher nicht freigegeben. Du kannst deinen Stand als Backup sichern.';
}

function editActivity(id){
 const activity=state.routine.activities.find(s=>s.id===id);
 const dialog=document.querySelector('#activity-dialog');if(dialog.open)return;
 dialog.querySelector('h2').textContent=activity?'Sportart bearbeiten':'Sportart hinzufügen';
 dialog.querySelector('input').value=activity?.name||'';
 dialog.querySelector('[value=delete]').hidden=!activity;dialog.returnValue='';
 dialog.addEventListener('close',async()=>{
 const name=dialog.querySelector('input').value.trim();let routine=state.routine;
 if(dialog.returnValue==='delete'&&activity){if(!await ask('Sportart und ihre Variationen entfernen?','Sportart löschen'))return;routine={...routine,activities:routine.activities.filter(s=>s.id!==id)};}
 else if(dialog.returnValue==='save'&&name){if(activity)routine={...routine,activities:routine.activities.map(s=>s.id===id?{...s,name}:s)};else{const key=crypto.randomUUID();routine={...routine,activities:[...routine.activities,{id:key,name,plans:[]}],priorities:{...routine.priorities,[key]:2}};}}
 else return;if(save({...state,routine}))render();
 },{once:true});dialog.showModal();
}
function editProjectTitle(){
 const old=page.slice(8);if(!page.startsWith('project:')||!Object.hasOwn(state.projects,old))return;
 const dialog=document.querySelector('#rename-dialog');if(dialog.open)return;
 dialog.querySelector('h2').textContent='Projekt umbenennen';const field=dialog.querySelector('input');field.value=old;dialog.returnValue='';
 dialog.addEventListener('close',()=>{const name=field.value.trim();if(dialog.returnValue!=='save'||!name||name===old)return;if(Object.hasOwn(state.projects,name)){alert('Dieses Projekt gibt es bereits.');return;}const projects=Object.fromEntries(Object.entries(state.projects).map(([k,v])=>[k===old?name:k,v]));const dailyTasks=Object.fromEntries(Object.entries(state.routine.dailyTasks).map(([k,ts])=>[k,ts.map(t=>t.name===old?{...t,name}:t)]));if(save({...state,projects,routine:{...state.routine,dailyTasks}}))go('project:'+name);},{once:true});dialog.showModal();field.focus();field.select();
}
let titleHold,titleTarget,titleX,titleY;
function cancelTitle(){clearTimeout(titleHold);titleTarget=null;}
function editTitle(el){if(el.hasAttribute('data-project-title'))editProjectTitle();else editActivity(el.dataset.activityTitle);}
app.addEventListener('pointerdown',e=>{cancelTitle();const el=e.target.closest('[data-variant],button,input')?null:e.target.closest('[data-project-title],[data-activity-title]');if(!el||e.button!==0)return;titleTarget=el;titleX=e.clientX;titleY=e.clientY;titleHold=setTimeout(()=>{if(titleTarget===el){cancelTitle();editTitle(el);}},550);});
app.addEventListener('pointermove',e=>{if(titleTarget&&Math.hypot(e.clientX-titleX,e.clientY-titleY)>10)cancelTitle();});
window.addEventListener('pointerup',cancelTitle);window.addEventListener('pointercancel',cancelTitle);
app.addEventListener('contextmenu',e=>{const el=e.target.closest('[data-variant],button,input')?null:e.target.closest('[data-project-title],[data-activity-title]');if(el){e.preventDefault();cancelTitle();editTitle(el);}});
let variantTimer,variantTarget,variantX,variantY,variantSuppress=false;
function editVariant(el){
 const [id,raw]=el.dataset.variant.split(':');const i=Number(raw);const s=state.routine.activities.find(s=>s.id===id);if(!s)return;
 const plans=state.routine.variants[id]||s.plans;const adding=i===-1;
 if(adding?plans.length>=5:!plans[i])return;
 const dialog=document.querySelector('#variant-dialog');
 if(dialog.open)return;
 dialog.querySelector('h2').textContent=adding?'Variation hinzufügen':'Variation bearbeiten';
 dialog.querySelector('[value=delete]').hidden=adding;
 dialog.querySelector('[name=title]').value=adding?'':plans[i][0];dialog.querySelector('[name=description]').value=adding?'':plans[i][1];dialog.returnValue='';
 dialog.addEventListener('close',async()=>{
 const title=dialog.querySelector('[name=title]').value.trim();
 let updated;
 if(dialog.returnValue==='delete'&&!adding){if(!await ask('Diese Trainingsvariation löschen?','Variation löschen'))return;updated=plans.filter((_,j)=>j!==i);}
 else if(dialog.returnValue==='save'&&title){const p=[title,dialog.querySelector('[name=description]').value.trim()];updated=adding?[...plans,p]:plans.map((old,j)=>j===i?p:old);}
 else return;
 if(save({...state,routine:{...state.routine,variants:{...state.routine.variants,[id]:updated}}}))render();
 },{once:true});dialog.showModal();
}
function cancelVariant(){clearTimeout(variantTimer);variantTarget=null;}
app.addEventListener('pointerdown',e=>{cancelVariant();variantSuppress=false;const el=e.target.closest('[data-variant]');if(!el||e.button!==0)return;variantTarget=el;variantX=e.clientX;variantY=e.clientY;variantTimer=setTimeout(()=>{if(variantTarget===el){variantSuppress=true;editVariant(el);cancelVariant();}},550);});
app.addEventListener('pointermove',e=>{if(variantTarget&&Math.hypot(e.clientX-variantX,e.clientY-variantY)>10)cancelVariant();});
window.addEventListener('pointerup',cancelVariant);window.addEventListener('pointercancel',cancelVariant);
app.addEventListener('contextmenu',e=>{const el=e.target.closest('[data-variant]');if(el){e.preventDefault();cancelVariant();variantSuppress=true;editVariant(el);}});
app.addEventListener('click',e=>{if(variantSuppress&&e.target.closest('[data-variant]')){e.preventDefault();e.stopPropagation();variantSuppress=false;}},true);
let swipe=null, suppressDayClick=false;
app.addEventListener('pointerdown',e=>{
 const viewport=e.target.closest('[data-swipe-week]');if(!viewport||e.button!==0)return;
 suppressDayClick=false;
 swipe={x:e.clientX,y:e.clientY,id:e.pointerId,viewport,track:viewport.querySelector('.timeline-track'),width:viewport.clientWidth,drag:false,dx:0};
});
app.addEventListener('pointermove',e=>{
 if(!swipe||swipe.id!==e.pointerId)return;
 const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
 if(!swipe.drag&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)){swipe.drag=true;swipe.viewport.setPointerCapture(e.pointerId);}
 if(!swipe.drag)return;
 swipe.dx=Math.max(-swipe.width,Math.min(swipe.width,dx));
 swipe.track.style.transition='none';
 swipe.track.style.transform='translateX(calc(-33.333333% + '+swipe.dx+'px))';
});
function finishSwipe(e,cancel=false){
 if(!swipe||swipe.id!==e.pointerId)return;
 const s=swipe;swipe=null;if(!s.drag)return;
 suppressDayClick=true;
 const shift=cancel?0:Math.round(-s.dx/(s.width/7));
 s.track.style.transition='transform 180ms ease-out';
 s.track.style.transform='translateX(calc(-33.333333% - '+(shift*s.width/7)+'px))';
 setTimeout(()=>{if(!s.viewport.isConnected)return;windowStart+=shift;if(day<windowStart||day>windowStart+6)day=windowStart;render();},190);
}
app.addEventListener('pointerup',e=>finishSwipe(e));
app.addEventListener('pointercancel',e=>finishSwipe(e,true));
app.addEventListener('click',e=>{if(suppressDayClick&&e.target.closest('[data-swipe-week]')){e.preventDefault();e.stopImmediatePropagation();suppressDayClick=false;}},true);
let renameTimer, renameTarget, renameX, renameY, suppressRename;
function renameTask(el) {
  const name=el.dataset.project, id=el.dataset.rename;
  const grocery=el.dataset.renameGrocery!==undefined;
  const index=Number(el.dataset.renameGrocery);
  const task=grocery?{t:state.plan.groceries[index]}:state.projects[name]?.find(t=>t.id===id);
  if (!task || typeof task.t!=='string') return;
  const dialog=document.querySelector('#rename-dialog');
  const field=dialog.querySelector('input');
  if(dialog.open)return;
  dialog.querySelector('h2').textContent=grocery?'Einkauf bearbeiten':'Aufgabe umbenennen';
  field.value=task.t;
  dialog.returnValue='';
  dialog.showModal();
  field.focus();field.select();
  dialog.addEventListener('close',()=>{
    const value=field.value.trim();
    if(dialog.returnValue!=='save'||!value||value===task.t)return;
    if(grocery){const groceries=state.plan.groceries.map((t,i)=>i===index?value:t);if(save({...state,plan:{...state.plan,groceries}}))render();return;}
    const tasks=state.projects[name]?.map(t=>t.id===id?{...t,t:value}:t);
    if(tasks&&save({...state,projects:{...state.projects,[name]:tasks}}))render();
  },{once:true});
}
function cancelRename(){clearTimeout(renameTimer);renameTarget=null;}
app.addEventListener('pointerdown',e=>{
  cancelRename();suppressRename=false;
  const el=e.target.closest('[data-rename], [data-rename-grocery]');
  if(!el||e.button!==0||!e.isPrimary)return;
  renameTarget=el;renameX=e.clientX;renameY=e.clientY;
  renameTimer=setTimeout(()=>{if(renameTarget===el){suppressRename=true;cancelRename();renameTask(el);}},550);
});
app.addEventListener('pointermove',e=>{if(renameTarget&&Math.hypot(e.clientX-renameX,e.clientY-renameY)>10)cancelRename();});
window.addEventListener('pointerup',cancelRename);
window.addEventListener('pointercancel',cancelRename);
app.addEventListener('contextmenu',e=>{const el=e.target.closest('[data-rename], [data-rename-grocery]');if(!el)return;e.preventDefault();cancelRename();if(!suppressRename){suppressRename=true;renameTask(el);}});
document.addEventListener('click',e=>{if(suppressRename&&e.target.closest('[data-rename], [data-rename-grocery]')){e.preventDefault();e.stopImmediatePropagation();suppressRename=false;}},true);
app.addEventListener('keydown',e=>{if(e.target.matches('[data-go="today"][role="button"]')&&['Enter',' '].includes(e.key)){e.preventDefault();go('today');}});
let holdTimer, holdTarget, holdX, holdY, suppressTile;
function cancelHold() { clearTimeout(holdTimer); holdTarget = null; }
function hideProjectX() { app.querySelectorAll('.project-x').forEach(x => x.hidden = true); }
function revealProjectX(tile) {
  hideProjectX();
  tile.parentElement.querySelector('.project-x').hidden = false;
}
app.addEventListener('pointerdown', event => {
  cancelHold();
  suppressTile = null;
  const tile = event.target.closest('.project-tile > .tile');
  if (!tile || event.button !== 0 || !event.isPrimary) return;
  holdTarget = tile; holdX = event.clientX; holdY = event.clientY;
  holdTimer = setTimeout(() => {
    if (holdTarget !== tile) return;
    revealProjectX(tile);
    suppressTile = tile;
  }, 550);
});
app.addEventListener('pointermove', event => {
  if (holdTarget && Math.hypot(event.clientX - holdX, event.clientY - holdY) > 10) cancelHold();
});
window.addEventListener('pointerup', cancelHold);
window.addEventListener('pointercancel', cancelHold);
app.addEventListener('contextmenu', event => {
  const tile = event.target.closest('.project-tile > .tile');
  if (!tile) return;
  event.preventDefault();
  cancelHold();
  revealProjectX(tile);
  suppressTile = tile;
});
app.addEventListener('keydown', event => {
  const tile = event.target.closest('.project-tile > .tile');
  if (tile && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
    event.preventDefault(); revealProjectX(tile); tile.parentElement.querySelector('.project-x').focus();
  }
  if (event.key === 'Escape') hideProjectX();
});
document.addEventListener('click', event => {
  const tile = event.target.closest('.project-tile > .tile');
  if (tile && suppressTile === tile) {
    suppressTile = null;
    event.preventDefault(); event.stopImmediatePropagation(); return;
  }
  if (!event.target.closest('.project-tile')) hideProjectX();
}, true);

function ask(message, title='Bitte bestätigen') {
  const dialog=document.querySelector('#confirm-dialog');
  dialog.querySelector('h2').textContent=title;
  dialog.querySelector('p').textContent=message;
  if(dialog.open)return Promise.resolve(false);
  dialog.returnValue='';
  return new Promise(resolve=>{dialog.addEventListener('close',()=>resolve(dialog.returnValue==='save'),{once:true});dialog.showModal();});
}
document.addEventListener('click', async event => {
  const button = event.target.closest('button, [data-go]');
  if (!button) return;
  if(button.dataset.addActivity!==undefined){editActivity(null);}
 else if(button.dataset.addVariant){editVariant({dataset:{variant:button.dataset.addVariant+':-1'}});}
 else if(button.dataset.sport){
 const id=button.dataset.sport;
 const dialog=document.querySelector('#rating-dialog');
 dialog.querySelector('h2').textContent='Trainingspriorität';
 dialog.querySelectorAll('[data-level]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.level)===state.routine.priorities[id])));
 dialog.returnValue='';
 dialog.addEventListener('close',()=>{if(['1','2','3'].includes(dialog.returnValue)&&save({...state,routine:{...state.routine,priorities:{...state.routine.priorities,[id]:Number(dialog.returnValue)}}}))render();},{once:true});
 dialog.showModal();
 } else if(button.dataset.removeMeal!==undefined){
 if(await ask('Dieses Menü entfernen?')&&save({...state,routine:{...state.routine,meals:state.routine.meals.filter((_,i)=>i!==Number(button.dataset.removeMeal))}}))render();
 } else if(button.dataset.rate){
    const {rate:k,project:name,id}=button.dataset;
    const task=state.projects[name]?.find(t=>t.id===id);
    if(!task||!['priority','urgency'].includes(k))return;
    const dialog=document.querySelector('#rating-dialog');
    dialog.querySelector('h2').textContent=k==='priority'?'Priorität setzen':'Dringlichkeit setzen';
    dialog.querySelectorAll('[data-level]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.level)===level(task[k]))));
    dialog.returnValue='';
    dialog.addEventListener('close',()=>{
      if(!['1','2','3'].includes(dialog.returnValue))return;
      const tasks=state.projects[name]?.map(t=>t.id===id?{...t,[k]:Number(dialog.returnValue)}:t);
      if(tasks&&save({...state,projects:{...state.projects,[name]:tasks}}))render();
    },{once:true});
    dialog.showModal();
  } else if (button.dataset.go) go(button.dataset.go);
  else if (button.dataset.deleteProject !== undefined) {
    const name = button.dataset.deleteProject;
    if (!Object.hasOwn(state.projects, name)) return;
    if (!await ask(`Projekt „${name}“ und alle ${state.projects[name].length} Aufgaben löschen?`,'Projekt löschen')) return;
    const projects = {...state.projects};
    delete projects[name];
    if (save({...state, projects,routine:pruneDeletedTasks(projects)})) go('home');
  } else if (button.dataset.deleteGrocery !== undefined) {
    const index=Number(button.dataset.deleteGrocery);
    if(!await ask('Diesen Einkauf entfernen?','Einkauf löschen'))return;
    const groceries=state.plan.groceries.filter((_,i)=>i!==index);
    const checks={...state.checks};
    for(const key of Object.keys(state.checks)){
      const match=key.match(/^(.*):g(\d+)$/);
      if(!match)continue;
      const i=Number(match[2]);if(i>=index)delete checks[key];
    }
    for(const [key,value] of Object.entries(state.checks)){
      const match=key.match(/^(.*):g(\d+)$/);
      if(match&&Number(match[2])>index)checks[match[1]+':g'+(Number(match[2])-1)]=value;
    }
    if(save({...state,checks,plan:{...state.plan,groceries}}))render();
  } else if(button.dataset.shift!==undefined){
 const shift=Number(button.dataset.shift);windowStart=shift?windowStart+shift:0;day=windowStart;render();
 } else if (button.dataset.day !== undefined) {
    day = Number(button.dataset.day);
    render();
  } else if (button.dataset.delete !== undefined && await ask('Diese Aufgabe entfernen?','Aufgabe löschen')) {
    const name = page.slice(8);
    const projects = {...state.projects, [name]: state.projects[name].filter(task => task.id !== button.dataset.delete)};
    if (save({...state, projects,routine:pruneDeletedTasks(projects)})) render();
  } else if (button.id === 'export') exportBackup();
  else if (button.id === 'persist') void requestPersistence();
});

app.addEventListener('change', async event => {
  const field = event.target;
  let next = state;
  if (field.dataset.check !== undefined) {
    next = {...state, checks: {...state.checks, [checkKey(field.dataset.check)]: field.checked}};
    if(field.dataset.check.startsWith('r')&&field.checked){const session=scheduled(day);next.routine={...state.routine,history:{...state.routine.history,[session.n]:session}};}
  } else if (field.dataset.rating !== undefined) {
    const name = field.dataset.project;
    const k = field.dataset.rating;
    if (!['priority','urgency'].includes(k) || !Object.hasOwn(state.projects,name)) return;
    const tasks = state.projects[name].map(t=>t.id===field.dataset.id?{...t,[k]:level(Number(field.value))}:t);
    next = {...state,projects:{...state.projects,[name]:tasks}};
  } else if (field.dataset.task !== undefined) {
    const name = field.dataset.project ?? page.slice(8);
    const tasks = state.projects[name].map(task => task.id === field.dataset.task ? {...task, done: field.checked} : task);
    const dailyTasks=Object.fromEntries(Object.entries(state.routine.dailyTasks).map(([k,ts])=>[k,ts.filter(t=>t.name!==name||t.id!==field.dataset.task||field.checked&&Number(k)===dayNumber(page==='today'?day:0)).map(t=>t.name===name&&t.id===field.dataset.task?{...t,done:true}:t)]));
    next = {...state, projects: {...state.projects, [name]: tasks},routine:{...state.routine,dailyTasks}};
  } else if (field.id === 'start' && field.value && field.validity.valid) {
    next = {...state, start: monday(field.value)};
    day = 0;
  } else if (field.id === 'import' && field.files[0]) {
    const file = field.files[0];
    field.value = '';
    try {
      next = validate(JSON.parse(await file.text()), state.plan);
    } catch {
      alert('Ungültiges Backup. Der bisherige Stand bleibt erhalten.');
      return;
    }
    const hasData = Object.keys(state.projects).length || Object.keys(state.checks).length
      || state.plan.groceries.length || state.plan.training.some(entries => entries.length)
      || state.plan.meals.some(entries => entries.length) || state.plan.programs.some(Boolean);
    if (hasData && !await ask('Der Import ersetzt den aktuellen Stand. Backup jetzt importieren?','Backup importieren')) return;
    if (save(next)) go('home');
    return;
  } else return;
  save(next);
  render();
});

app.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const title = new FormData(form).get('name').trim();
  if (!title) return;
  if(form.dataset.form==='meal'){const f=new FormData(form);const m=[title,f.get('lunch').trim(),f.get('dinner').trim()];if(m.every(Boolean)&&save({...state,routine:{...state.routine,meals:[...state.routine.meals,m]}}))render();return;}
  if(form.dataset.form==='grocery'){if(save({...state,plan:{...state.plan,groceries:[...state.plan.groceries,title]}}))render();return;}
  if (form.dataset.form === 'project') {
    if (Object.hasOwn(state.projects, title)) {
      alert('Dieses Projekt gibt es bereits.');
      return;
    }
    if (save({...state, projects: {...state.projects, [title]: []}})) go('project:' + title);
  } else {
    const name = page.slice(8);
    const tasks = [...state.projects[name], {id: crypto.randomUUID(), t: title, done: false, priority: 2, urgency: 2}];
    if (save({...state, projects: {...state.projects, [name]: tasks}})) render();
  }
});

let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener('click', async () => {
  if (!installPrompt) return;
  const prompt = installPrompt;
  installPrompt = null;
  installButton.hidden = true;
  await prompt.prompt();
});
window.addEventListener('appinstalled', () => { installButton.hidden = true; });

render();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => { status.textContent = 'Offline verfügbar'; })
    .catch(() => { status.textContent = 'Offline-Funktion konnte nicht eingerichtet werden.'; });
}

app.addEventListener('click',event=>{const button=event.target.closest('[data-move-id]');if(button&&!button.disabled)moveDaily(button.dataset.moveId,Number(button.dataset.moveDelta));});

function secondaryPanel(){
 return '<div class="panel"><h2>To-dos sekundär</h2>'+secondaryTasks(day).map(t=>'<div class="secondary-row" data-secondary-row="'+escapeHtml(t.id)+'"><label><input type="checkbox" data-secondary-check="'+escapeHtml(t.id)+'" '+(t.done?'checked':'')+'><span>'+escapeHtml(t.t)+'</span></label><button type="button" class="circle-delete" data-secondary-delete="'+escapeHtml(t.id)+'" hidden aria-label="Aufgabe löschen">×</button></div>').join('')+'<form class="secondary-form" data-secondary-form><input name="task" placeholder="Aufgabe hinzufügen" required autocomplete="off"><button type="submit" class="circle-ok" aria-label="Hinzufügen">✓</button></form></div>';
}
function saveSecondary(tasks){if(save({...state,routine:{...state.routine,secondary:{...state.routine.secondary,[dayNumber(day)]:tasks}}}))render();}
app.addEventListener('submit',e=>{if(!e.target.matches('[data-secondary-form]'))return;e.preventDefault();e.stopPropagation();const t=new FormData(e.target).get('task').trim();if(t)saveSecondary([...secondaryTasks(day),{id:crypto.randomUUID(),t,done:false}]);});
app.addEventListener('change',e=>{if(e.target.dataset.secondaryCheck)saveSecondary(secondaryTasks(day).map(t=>t.id===e.target.dataset.secondaryCheck?{...t,done:e.target.checked}:t));});
let secondaryHold,secondaryStart;
function cancelSecondaryHold(){clearTimeout(secondaryHold);secondaryStart=null;}
function revealSecondary(row){app.querySelectorAll('[data-secondary-delete]').forEach(b=>b.hidden=b.parentElement!==row);}
function editSecondary(row){const id=row.dataset.secondaryRow,t=secondaryTasks(day).find(t=>t.id===id);if(!t)return;const d=document.querySelector('#secondary-dialog');if(d.open)return;const input=d.querySelector('input');input.value=t.t;d.returnValue='';d.addEventListener('close',async()=>{if(d.returnValue==='save'&&input.value.trim())saveSecondary(secondaryTasks(day).map(x=>x.id===id?{...x,t:input.value.trim()}:x));else if(d.returnValue==='delete'&&await ask('Diese Aufgabe löschen?','Aufgabe löschen'))saveSecondary(secondaryTasks(day).filter(x=>x.id!==id));},{once:true});d.showModal();}
app.addEventListener('pointerdown',e=>{cancelSecondaryHold();const row=e.target.closest('[data-secondary-row]');if(!row||e.target.closest('input,button'))return;secondaryStart=[e.clientX,e.clientY];secondaryHold=setTimeout(()=>editSecondary(row),500);});
app.addEventListener('pointermove',e=>{if(secondaryStart&&Math.hypot(e.clientX-secondaryStart[0],e.clientY-secondaryStart[1])>10)cancelSecondaryHold();});
window.addEventListener('pointerup',cancelSecondaryHold);window.addEventListener('pointercancel',cancelSecondaryHold);
app.addEventListener('contextmenu',e=>{const row=e.target.closest('[data-secondary-row]');if(row){e.preventDefault();editSecondary(row);}});
app.addEventListener('click',e=>{const b=e.target.closest('[data-secondary-delete]');if(b){saveSecondary(secondaryTasks(day).filter(t=>t.id!==b.dataset.secondaryDelete));}else if(!e.target.closest('[data-secondary-row]'))revealSecondary(null);});

 document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close('cancel');}));

let menuHold,menuStart;
function cancelMenuHold(){clearTimeout(menuHold);menuStart=null;}
async function removeMenu(index){const menu=state.routine.meals[index];if(!menu)return;if(await ask('Diesen Essensplan löschen?','Essensplan löschen')&&save({...state,routine:{...state.routine,meals:state.routine.meals.filter((_,i)=>i!==index)}}))render();}
app.addEventListener('pointerdown',e=>{cancelMenuHold();const row=e.target.closest('[data-meal-block]');if(!row||e.button!==0)return;menuStart=[e.clientX,e.clientY];menuHold=setTimeout(()=>{cancelMenuHold();editMenu(Number(row.dataset.mealBlock));},550);});
app.addEventListener('pointermove',e=>{if(menuStart&&Math.hypot(e.clientX-menuStart[0],e.clientY-menuStart[1])>10)cancelMenuHold();});
window.addEventListener('pointerup',cancelMenuHold);window.addEventListener('pointercancel',cancelMenuHold);
app.addEventListener('contextmenu',e=>{const row=e.target.closest('[data-meal-block]');if(row){e.preventDefault();cancelMenuHold();editMenu(Number(row.dataset.mealBlock));}});
function editMenu(index=-1){const d=document.querySelector('#menu-dialog');if(d.open)return;const old=state.routine.meals[index];if(index>=0&&!old)return;d.querySelector('h2').textContent=old?'Essensplan bearbeiten':'Essensplan hinzufügen';d.querySelector('[value=delete]').hidden=!old;const inputs=[...d.querySelectorAll('input')];inputs.forEach((input,i)=>input.value=old?.[i]||'');d.returnValue='';d.addEventListener('close',async()=>{if(d.returnValue==='delete'&&old){await removeMenu(index);return;}if(d.returnValue!=='save')return;const menu=inputs.map(i=>i.value.trim());if(!menu.some(Boolean))return;const meals=[...state.routine.meals];if(old)meals[index]=menu;else meals.push(menu);const dailyMenus={...state.routine.dailyMenus};const checks={...state.checks};if(old)for(const [n,m] of Object.entries(dailyMenus)){if(Number(n)>=dayNumber(0)&&JSON.stringify(m)===JSON.stringify(old)){dailyMenus[n]=[...menu];for(let i=0;i<3;i++)if(old[i]!==menu[i])delete checks['routine:meal-'+n+'-'+i];}}if(save({...state,checks,routine:{...state.routine,meals,dailyMenus}}))render();},{once:true});d.showModal();}
app.addEventListener('click',e=>{if(e.target.closest('[data-add-menu]'))editMenu();});

app.addEventListener('click',e=>{if(!e.target.closest('[data-choose-menu]'))return;const d=document.querySelector('#choose-menu-dialog');if(d.open)return;const n=dayNumber(day),menus=state.routine.meals;d.querySelector('[data-menu-choices]').innerHTML=menus.map((m,i)=>'<button value="'+i+'" class="menu-choice" aria-pressed="'+(JSON.stringify(m)===JSON.stringify(selectedMenu(day)))+'"><strong>Essensplan '+(i+1)+'</strong>'+m.map((v,j)=>v.trim()?'<span>'+['Frühstück','Mittagessen','Abendessen'][j]+': '+escapeHtml(v)+'</span>':'').join('')+'</button>').join('')||'<p>Erstelle zuerst einen Essensplan unter Routine.</p>';d.returnValue='';d.addEventListener('close',()=>{const v=d.returnValue;if(v===''||v==='cancel')return;const dailyMenus={...state.routine.dailyMenus};if(v==='none')delete dailyMenus[n];else if(menus[Number(v)])dailyMenus[n]=[...menus[Number(v)]];else return;const checks={...state.checks};for(let i=0;i<3;i++)if((state.routine.dailyMenus?.[n]?.[i]||'')!==(dailyMenus[n]?.[i]||''))delete checks['routine:meal-'+n+'-'+i];if(save({...state,checks,routine:{...state.routine,dailyMenus}}))render();},{once:true});d.showModal();});

app.addEventListener('submit',e=>{const f=e.target.closest('[data-food-extra]');if(!f)return;e.preventDefault();const foodExtra=f.elements.extra.value.trim();if(foodExtra===(state.routine.foodExtra||''))return;const checks=Object.fromEntries(Object.entries(state.checks).filter(([k])=>!/^\d{4}-\d{2}-\d{2}:s[0-6]$/.test(k)));if(save({...state,checks,routine:{...state.routine,foodExtra}}))render();});
