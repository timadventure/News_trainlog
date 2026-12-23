'use strict';
const APP_VERSION='0.5.1';
const $=id=>document.getElementById(id), uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), enc=v=>encodeURIComponent(v).replace(/'/g,'%27'), day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const defaultParts=['腿部','背部','胸部','肩部','核心','二頭','三頭'];
const defaults=['重量訓練','計時訓練','關節活動度','自由訓練'];
const fields={kg:'公斤',reps:'次數',sec:'秒數'};const seed=[['胸部','槓鈴臥推,啞鈴臥推,上斜啞鈴推,滑輪夾胸'],['背部','槓鈴划船,滑輪下拉,坐姿划船,單臂啞鈴划船'],['腿部','深蹲,腿推,腿伸展,腿彎舉'],['腿部','硬舉,羅馬尼亞硬舉,臀推,保加利亞分腿蹲'],['肩部','肩推,側平舉,反向飛鳥,面拉'],['二頭','槓鈴彎舉,啞鈴彎舉,槌式彎舉,牧師椅彎舉'],['三頭','滑輪下壓,過頭三頭伸展,窄握臥推,仰臥三頭伸展'],['核心','滑輪捲腹,負重捲腹,負重俄羅斯轉體,負重側彎']];
function initial(){let exercises=seed.flatMap(([muscle,names])=>names.split(',').map(name=>({id:uid(),name,muscle,category:defaults[0],fields:['kg','reps'],sides:false})));for(const [name,category,muscle,f,sides] of [['伏地挺身',3,'胸部',['reps'],false],['引體向上',3,'背部',['reps'],false],['棒式',1,'核心',['sec','reps'],false],['靠牆深蹲',1,'腿部',['sec','reps'],false],['單腳平衡',1,'腿部',['sec','reps'],true],['髖屈肌伸展',1,'腿部',['sec','reps'],true],['腿後肌伸展',1,'腿部',['sec','reps'],true],['90/90 髖關節旋轉',2,'腿部',['reps'],true],['腳踝膝碰牆',2,'腿部',['reps'],true],['胸椎旋轉',2,'背部',['reps'],true],['貓牛式',2,'核心',['reps'],false],['肩關節環繞',2,'肩部',['reps'],false],['滾筒放鬆',2,'腿部',['reps'],false],['箱跳',3,'腿部',['reps'],false],['負重棒式',3,'核心',['kg','sec'],false]])exercises.push({id:uid(),name,category:defaults[category],muscle,fields:f,sides});return {version:2,parts:[...defaultParts],categories:[...defaults],exercises,workouts:[],plans:[],draft:null,theme:'light'}}
let state, page='home', filter='', editingPlan=null, pickerMode='workout', analysisId='', analysisCategory='', analysisPart='', period='week', customStart='', customEnd='', timer=null, timerInterval=null, saveQueue=Promise.resolve();
let viewMode='order', trainFilter='', expanded=new Set();
const clone=x=>JSON.parse(JSON.stringify(x));
function previous(e){return [...state.workouts].filter(w=>w.id!==state.draft?.id).sort((a,b)=>b.date.localeCompare(a.date)||b.start-a.start).flatMap(w=>w.items.filter(x=>x.id===e.id&&JSON.stringify(keys(x))===JSON.stringify(keys(e))))[0]}
function suggested(e,s={}){return Object.fromEntries(keys(e).filter(k=>s[k]!=null).map(k=>[k,s[k]]))}
function fmt(n){return Number(n.toFixed(2)).toLocaleString('zh-TW')}
function summary(w){let x=stats(w);return `${x.sets} 組 · ${fmt(x.volume)} kg · ${fmt(x.sec)} 秒 · ${fmt(x.reps)} 次`}
function countCats(w){return state.categories.filter(c=>w.items.some(e=>e.category===c)).map(c=>`${esc(c)} ${w.items.filter(e=>e.category===c).length}`).join(' · ')}

function save(){const snap=clone(state);saveQueue=saveQueue.catch(()=>{}).then(()=>writeDB(snap)).catch(e=>{console.error(e);alert('本機儲存失敗，請勿關閉頁面，並嘗試匯出備份。')});return saveQueue}
function go(p){page=p;render();window.scrollTo(0,0)}
function modal(html){$('modal').classList.remove('pickerDialog');$('modal').innerHTML=html;if(!$('modal').open)$('modal').showModal()}
function closeModal(){if(timerInterval){clearInterval(timerInterval);timerInterval=null}timer=null;$('modal').close()}
function btn(t,code,cls=''){return `<button class="${cls}" data-act-click="${esc(code)}">${t}</button>`}
function stats(w){return w.items.reduce((a,e)=>{for(const s of e.sets){if(!valid(e,s))continue;a.sets++;for(const side of e.sides?['L','R']:['']){const kg=+s['kg'+side]||0,r=+s['reps'+side]||0,t=+s['sec'+side]||0;a.reps+=r;a.sec+=t*(e.fields.includes('reps')?r:1);a.volume+=kg*r;a.maxKg=Math.max(a.maxKg,kg);a.maxSec=Math.max(a.maxSec,t);a.loadTime+=kg*t*(e.fields.includes('reps')?r:1)}}return a},{sets:0,reps:0,sec:0,volume:0,maxKg:0,maxSec:0,loadTime:0})}
function keys(e){return e.fields.flatMap(f=>e.sides?[f+'L',f+'R']:[f])}
function valid(e,s){return keys(e).every(k=>s[k]!=null&&String(s[k]).trim()!==''&&Number.isFinite(+s[k])&&+s[k]<=1e12&&+s[k]>=0&&(k.startsWith('kg')||+s[k]>0)&&(!k.startsWith('reps')||Number.isInteger(+s[k])))}
function makeItem(e,n=1){const p=previous(e);return {...clone(e),sets:Array.from({length:n},(_,i)=>({...suggested(e,p?.sets[0]||{}),done:false}))}}
function start(category='混合訓練',plan){if(state.draft){if(!confirm('已有未完成訓練，是否捨棄並開始新的訓練？')){go('train');return}}trainFilter='';expanded.clear();state.draft={id:uid(),date:day(),category:'混合訓練',name:plan?.name||'今日訓練',start:Date.now(),items:plan?plan.items.map(plannedItem):[],note:''};save();go('train')}
function render(){if(!state)return;refreshDailyQuote();document.documentElement.dataset.theme=state.theme||'light';$('nav').innerHTML=[['home','⌂','首頁'],['train','＋','訓練'],['history','◷','歷史'],['analysis','▥','分析'],['plans','▤','課表'],['evolution','♙','角色']].map(([p,i,n])=>btn(`<b>${i}</b>${n}`,`go('${p}')`,(page===p||(page==='collection'&&p==='evolution'))?'active':'')).join('');const views={home,train,history,analysis,plans,evolution,collection};$('app').innerHTML=views[page]()}
function dateRange(period,now=new Date()){const today=day(now);if(period==='all')return null;const start=new Date(now.getFullYear(),now.getMonth(),period==='month'?1:now.getDate()-6);return {start:day(start),end:today};}
function inRange(w,range){return !range||(w.date>=range.start&&w.date<=range.end);}
function home(){const week=state.workouts.filter(w=>inRange(w,dateRange('week')));return `<small>${day()} · YOUR TRAINING</small><h2>今天，開始訓練。</h2><div class="grid"><div class="card"><small>近 7 日訓練</small><div class="stat">${week.length} <small>次</small></div></div><div class="card"><small>近 7 日總重量</small><div class="stat">${fmt(week.reduce((a,w)=>a+stats(w).volume,0))} <small>kg</small></div></div></div>${state.draft?`<div class="card"><b>尚未完成的訓練</b><p>${esc(state.draft.name)}</p>${btn('繼續訓練',"go('train')",'primary full')}</div>`:btn('＋ 開始今日訓練',"start()",'primary full hero')}<h3 class="quickManageTitle">快速管理</h3><div class="quickManageGrid">${btn('<span aria-hidden="true">＋</span><b>自訂動作</b>',"openHomeManagement('exercise')",'quickManage')}${btn('<span aria-hidden="true">▤</span><b>動作資料庫</b>',"openHomeManagement('library')",'quickManage')}${btn('<span aria-hidden="true">▦</span><b>部位管理</b>',"openHomeManagement('parts')",'quickManage')}</div><h3 style="margin-top:24px">我的課表</h3>${state.plans.map(p=>`<div class="card row spread"><div class="grow"><b>${esc(p.name)}</b><br><small>${countCats(p)}</small></div>${btn('開始',`startPlan('${p.id}')`,'primary')}</div>`).join('')||'<p class="muted">完成訓練後即可另存課表。</p>'}<h3>最近訓練</h3>${[...state.workouts].sort((a,b)=>b.date.localeCompare(a.date)||b.start-a.start).slice(0,3).map(w=>`<div class="card"><b>${esc(w.name)}</b><p class="muted">${esc(w.date)} · ${summary(w)}</p></div>`).join('')||'<p class="muted">尚無紀錄</p>'}`}
function openTrainPlans(){modal(`<h3>帶入已儲存課表</h3><p class="muted">${state.draft?.items.length?'保留目前訓練，依課表順序追加尚未加入的動作。已存在的動作不重複新增。':'依課表順序帶入動作、組數及建議值。'}</p>${state.plans.map(p=>`<div class="card"><h3>${esc(p.name)}</h3><small>${countCats(p)} · ${p.items.reduce((n,e)=>n+e.sets.length,0)} 組</small><p>${p.items.map(e=>esc(e.name)).join(' ＞ ')}</p>${btn('帶入課表',`importTrainPlan('${p.id}')`,'primary full')}</div>`).join('')||'<p>尚未儲存課表。可將今日訓練另存為課表。</p>'}${btn('關閉','closeModal()','full')}`)}
function importTrainPlan(id){const p=state.plans.find(x=>x.id===id);if(!p)return;const w=state.draft;if(!w){closeModal();start('混合訓練',p);return}const existing=new Set(w.items.map(e=>e.id));const added=[];for(const e of p.items){if(existing.has(e.id))continue;existing.add(e.id);added.push(plannedItem(e))}if(!added.length){alert('課表動作已全部加入，未重複新增。');return}if(!w.items.length&&w.name==='今日訓練')w.name=p.name;w.items.push(...added);trainFilter='';save();closeModal();go('train')}
function train(){const w=state.draft;if(!w)return `<h2>今日訓練</h2>${btn('開始今日訓練','start()','primary full')}${btn('▤ 帶入已儲存課表','openTrainPlans()','full')}`;const list=w.items.map((e,i)=>({e,i})).filter(({e})=>!trainFilter||e.category===trainFilter);return `<small class="accent">TODAY'S WORKOUT</small><h2>今日訓練總覽</h2>${btn('▤ 帶入已儲存課表','openTrainPlans()','full')}<label>訓練名稱<input value="${esc(w.name)}" data-act-input="state.draft.name=this.value;save()"></label><label>訓練日期<input type="date" value="${esc(w.date)}" data-act-change="state.draft.date=this.value;save()"></label><div class="grid">${state.categories.map(c=>`<button class="tile ${trainFilter===c?'active':''}" data-act-click="trainFilter=decodeURIComponent('${enc(c)}');render()"><small>${esc(c)}</small><b>${w.items.filter(e=>e.category===c).length} 個動作</b></button>`).join('')}</div><div class="sticky"><div class="row">${btn('全部',"trainFilter='';render()",!trainFilter?'active':'')}${btn('依分類',"viewMode='group';render()",viewMode==='group'?'active':'')}${btn('依順序',"viewMode='order';render()",viewMode==='order'?'active':'')}${btn('計時',"openTimer(-1,-1,'',90)")}${btn('調整順序','openReorder()')}</div><small id="sessionTotal">${summary(w)}</small><div class="row spread cardViewTools"><small>今日動作 · ${list.length} 個</small>${list.length?btn(list.every(({e})=>expanded.has(e))?'全部收合':'全部展開','toggleAllCards()'): ''}</div></div>${viewMode==='group'?state.categories.map(c=>{const a=list.filter(x=>x.e.category===c);return a.length?`<h3 class="groupTitle">${esc(c)} · ${a.length}</h3>${a.map(({e,i})=>exerciseCard(e,i)).join('')}`:''}).join(''):list.map(({e,i})=>exerciseCard(e,i)).join('')}${btn('＋ 新增動作',"openPicker('workout')",'full primary')}<div class="row spread noteHead"><label for="workoutNote">訓練備註</label>${btn('帶入動作名稱','insertWorkoutNames()')}</div><textarea id="workoutNote" placeholder="記錄訓練感受及注意事項…" data-act-input="state.draft.note=this.value;save()">${esc(w.note)}</textarea><small id="noteStatus" aria-live="polite"></small><div class="row">${btn('另存為課表','saveDraftPlan()')}${btn('捨棄草稿','discard()','danger')}</div><div class="trainbar">${btn('＋ 動作',"openPicker('workout')",'grow')}${btn(w.editing?'儲存修改':'結束訓練','finish()','primary grow')}</div>`}
const ITEM_NOTE_MAX=20000;
function itemNote(e){return typeof e?.note==='string'?e.note:''}
function noteDisplay(value,label='動作備註'){
 return value&&value.trim()? `<div class="itemNoteRead"><small>${esc(label)}</small><div class="noteText">${esc(value)}</div></div>`:'';
}
function previousItemNote(e){
 const w=[...state.workouts].filter(w=>w.id!==state.draft?.id&&w.items.some(x=>x.id===e.id)).sort((a,b)=>b.date.localeCompare(a.date)||b.start-a.start)[0];
 return w?{date:w.date,note:itemNote(w.items.find(x=>x.id===e.id))}:null;
}
function itemNoteEditor(e,i,plan=false){
 const prev=plan?null:previousItemNote(e);
 return `<div class="itemNoteEditor"><label for="${plan?'plan':'workout'}Note${i}">動作備註</label>${prev?.note.trim()?`<div class="previousNote"><small>前次備註 · ${esc(prev.date)}</small><div class="noteText">${esc(prev.note)}</div>${btn('帶入前次備註',`copyPreviousNote(${i})`,'full')}</div>`:''}<textarea id="${plan?'plan':'workout'}Note${i}" rows="3" maxlength="${ITEM_NOTE_MAX}" placeholder="${plan?'設定課表的動作技巧、注意事項…':'記錄姿勢、發力感受、下次注意事項…'}" data-act-input="${plan?'updatePlanNote':'updateWorkoutNote'}(${i},this.value)">\n${esc(itemNote(e))}</textarea>${plan?'<small class="muted">儲存課表後，開始訓練時將帶入此備註。</small>':''}</div>`;
}
function updateWorkoutNote(i,value){const e=state.draft?.items[i];if(e){e.note=String(value).slice(0,ITEM_NOTE_MAX);save()}}
function updatePlanNote(i,value){const e=editingPlan?.items[i];if(e)e.note=String(value).slice(0,ITEM_NOTE_MAX)}
function copyPreviousNote(i){const e=state.draft?.items[i];if(!e)return;const p=previousItemNote(e);if(!p?.note.trim())return;if(itemNote(e).trim()&&itemNote(e)!==p.note&&!confirm('要以之前的備註取代目前的動作備註嗎？'))return;updateWorkoutNote(i,p.note);const input=$('workoutNote'+i);if(input)input.value=e.note}
function analysisItemNotes(workouts,id){
 const notes=workouts.flatMap(w=>w.items.filter(e=>e.id===id&&itemNote(e).trim()).map(e=>({date:w.date,name:w.name,note:e.note,start:w.start||0}))).sort((a,b)=>b.date.localeCompare(a.date)||b.start-a.start);
 return `<div class="card"><h3>動作備註紀錄</h3>${notes.map(n=>`<div class="historyNoteRow"><small>${esc(n.date)} · ${esc(n.name)}</small><div class="noteText">${esc(n.note)}</div></div>`).join('')||'<small>此期間沒有動作備註。</small>'}</div>`;
}

function exerciseCard(e,i){const ks=keys(e),prev=previous(e),st=stats({items:[e]});return `<section class="card workoutCard" data-sort-index="${i}"><div class="row spread">${viewMode==='order'&&!trainFilter?dragHandle(i):''}<div class="grow"><small class="tag">${i+1} · ${esc(e.category)} · ${esc(e.muscle)}</small><h3>${esc(e.name)}</h3></div>${btn(expanded.has(e)?'收合':'展開',`toggleCard(${i})`)}</div><div class="row"><small id="subtotal${i}">${cardSummary(e)}</small></div>${!expanded.has(e)?'':`<div class="row">${btn('前次紀錄',`showPrevious(${i})`)}${btn('歷史分析',`openExerciseAnalysis('${e.id}')`)}${btn('↑',`moveItem(${i},-1)`)}${btn('↓',`moveItem(${i},1)`)}${btn('編輯欄位',`editWorkoutFields(${i})`)}${btn('左右設定',`toggleSides(${i})`)}${btn('移除',`removeItem(${i})`,'danger')}</div>${prev?`<small>前次：${summary({items:[prev]})}</small>`:'<small>尚無前次紀錄</small>'}${e.sets.map((s,j)=>`<div class="setblock"><div class="row spread"><b>第 ${j+1} 組</b><small>${valid(e,s)?'':'尚未完整填寫'}</small>${btn('×',`removeSet(${i},${j})`)}</div><div class="setline"><div class="fields">${ks.map(k=>`<label>${fields[k.replace(/[LR]$/,'')]}${k.endsWith('L')?' 左':k.endsWith('R')?' 右':''}<input aria-label="${esc(k)} 第${j+1}組" type="number" min="0" step="${k.startsWith('reps')?'1':'any'}" inputmode="${k.startsWith('reps')?'numeric':'decimal'}" value="${esc(s[k])}" placeholder="—" data-act-input="updateSet(${i},${j},'${k}',this.value)"></label>`).join('')}</div>${j===e.sets.length-1?`<button class="setplus" aria-label="新增下一組" data-act-click="advanceSet(${i},${j})">＋</button>`:''}</div><div class="row">${ks.filter(k=>k.startsWith('sec')).map(k=>btn(`計時${k.endsWith('L')?' 左':k.endsWith('R')?' 右':''}`,`openTimer(${i},${j},'${k}',30)`)).join('')}${e.sides?btn('左→右',`copySide(${i},${j})`):''}</div><small id="setTotal${i}_${j}">${setPreview(e,s)}</small></div>`).join('')}${e.sets.length?'':btn('＋ 新增一組',`addSet(${i})`,'full')}${itemNoteEditor(e,i)}`}</section>`}
function toggleSides(i){const e=state.draft.items[i];if(e.sets.some(s=>s.done||keys(e).some(k=>s[k]!==undefined&&s[k]!==''))&&!confirm('切換左右欄位將清空此動作目前的數值，繼續？'))return;e.sides=!e.sides;e.sets=e.sets.map(()=>({done:false}));save();render()}
function toggleCard(i){const e=state.draft.items[i];expanded.has(e)?expanded.delete(e):expanded.add(e);render()}
function toggleAllCards(){const a=visibleItems();if(a.length&&a.every(e=>expanded.has(e)))a.forEach(e=>expanded.delete(e));else a.forEach(e=>expanded.add(e));render()}
function visibleItems(){return state.draft.items.filter(e=>!trainFilter||e.category===trainFilter)}
function cardSummary(e){return '共 '+e.sets.length+' 組 · 已計入 '+summary({items:[e]})}
function setPreview(e,s){return valid(e,s)?'已計入：'+summary({items:[{...e,sets:[s]}]}):'尚未完整填寫'}
function showPrevious(i){let e=state.draft.items[i],p=previous(e);modal(`<h3>${esc(e.name)} · 前次紀錄</h3>${p?p.sets.map((s,j)=>'<p>第 '+(j+1)+' 組：'+keys(p).map(k=>esc(s[k])+' '+fields[k.replace(/[LR]$/,'')]+(k.endsWith('L')?'左':k.endsWith('R')?'右':'')).join(' / ')+'</p>').join('')+'<b>'+summary({items:[p]})+'</b>':'尚無紀錄'}<p>${btn('關閉','closeModal()','full')}</p>`)}

function copySide(i,j){const e=state.draft.items[i],s=e.sets[j];for(const f of e.fields)s[f+'R']=s[f+'L']??'';s.done=false;save();render()}

function updateSet(i,j,k,v){const e=state.draft.items[i],s=e.sets[j];s[k]=v;save();const el=$('setTotal'+i+'_'+j);if(el){el.textContent=setPreview(e,s);el.closest('.setblock').querySelector('.row small').textContent=valid(e,s)?'':'尚未完整填寫'}if($('subtotal'+i))$('subtotal'+i).textContent=cardSummary(e);if($('sessionTotal'))$('sessionTotal').textContent=summary(state.draft)}
function addSet(i){const e=state.draft.items[i];e.sets.push({...suggested(e,e.sets.at(-1)||previous(e)?.sets[0]||{}),done:false});save();render()}
function removeSet(i,j){state.draft.items[i].sets.splice(j,1);save();render()}function removeItem(i){if(confirm('移除此動作？')){expanded.delete(state.draft.items[i]);state.draft.items.splice(i,1);save();render()}}function moveItem(i,d){const a=state.draft.items,j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];save();render()}
function discard(){if(confirm('確定捨棄草稿？')){state.draft=null;save();go('home')}}
function finish(){const w=clone(state.draft);if(!w.date||!w.name.trim())return alert('請填寫日期與名稱');const pending=w.items.reduce((a,e)=>a+e.sets.filter(s=>!valid(e,s)).length,0);w.items=w.items.map(e=>({...e,sets:e.sets.filter(s=>valid(e,s)).map(s=>({...s,done:true}))})).filter(e=>e.sets.length);if(!w.items.length)return alert('請至少填寫一組有效訓練數值。');w.minutes=w.editing?w.minutes:Math.max(1,Math.round((Date.now()-w.start)/60000));delete w.editing;modal(`<h3>完成訓練確認</h3><p>${esc(w.name)}</p><p>${summary(w)}</p><p>所有有效組數（含自動帶入的數值及最後一組）均已計入。若有未實際完成的組數，請返回刪除。</p>${pending?`<p class="warn">${pending} 組數值不完整或無效，不計入歷史。</p>`:''}${w.items.map(e=>`<p>${esc(e.name)} · ${summary({items:[e]})}</p>`).join('')}<label>另存課表名稱（選填）<input id="finishPlan" placeholder="不填則僅儲存紀錄" value=""></label><div class="row">${btn('返回修正','closeModal()')}${btn('確認儲存','commitWorkout()','primary grow')}</div>`);pendingWorkout=w}
let pendingWorkout=null;
function commitWorkout(){const w=pendingWorkout;if(!w)return;const before=evoCurrent();const name=$('finishPlan').value.trim();if(name)createPlan(w,name,true);state.workouts=state.workouts.filter(x=>x.id!==w.id);state.workouts.push(w);state.draft=null;pendingWorkout=null;save();closeModal();go('history');evoReward(before,evoCurrent())}

function openPicker(mode){pickerMode=mode;modal(`<h3>選擇動作</h3><div id="pickedSummary" class="pickedSummary" aria-live="polite"></div><input id="search" type="text" inputmode="search" placeholder="搜尋動作" data-act-input="if(!event.isComposing)pickerList()" data-act-compositionend="pickerList()"><div class="grid"><select id="catFilter" data-act-change="pickerList()"><option value="">所有類型</option>${state.categories.map(c=>`<option>${esc(c)}</option>`).join('')}</select><select id="muscleFilter" data-act-change="pickerList()"><option value="">所有部位</option>${state.parts.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div><div id="picklist" class="scroll"></div><div class="row">${btn('自訂動作','exerciseForm()')}${btn('管理部位','manageParts()')}<button id="pickerFinish" class="primary grow" data-act-click="closeModal();render()">完成選擇</button></div>`);$('modal').classList.add('pickerDialog');pickerList()}
function pickerList(){const q=$('search').value.toLowerCase(),c=$('catFilter').value,m=$('muscleFilter').value;const selected=pickerItems();$('pickedSummary').innerHTML='<b>已新增 '+selected.length+' 個動作</b><div>'+ (selected.map((e,i)=>`${i+1}. ${esc(e.name)}`).join(' ＞ ')||'尚未選擇動作')+'</div><div class="pickedChips">'+selected.map((e,i)=>`<div class="pickedChip"><span>${i+1}. ${esc(e.name)}</span><button aria-label="移除 ${esc(e.name)}" data-act-click="unpick(${i})">×</button></div>`).join('')+'</div>';$('pickerFinish').textContent='完成選擇（'+selected.length+' 個動作）';const a=state.exercises.filter(e=>(!c||e.category===c)&&(!m||e.muscle===m)&&e.name.toLowerCase().includes(q));$('picklist').innerHTML=a.map(e=>{const i=selected.findIndex(x=>x.id===e.id);return `<div class="item pickerItem ${i>=0?'picked':''}"><div class="row pickerMain"><div class="grow"><b>${esc(e.name)}</b><br><small>${esc(e.category)} · ${esc(e.muscle)}</small></div>${i>=0?`<button class="pickedButton" disabled>✓ ${i+1}</button>`:btn('＋',`pick('${e.id}')`,'pickButton')}</div><div class="row pickerActions">${btn('編輯',`exerciseForm('${e.id}')`)}${btn('刪除',`deleteExercise('${e.id}')`,'danger')}</div></div>`}).join('')||'<p>沒有符合的動作</p>'}
function pick(id){const e=state.exercises.find(x=>x.id===id),a=pickerItems();if(!e||a.some(x=>x.id===id))return;a.push(pickerMode==='plan'?makePlanItem(e):makeItem(e));if(pickerMode==='workout'){trainFilter='';save()}const old=$('picklist').scrollTop;pickerList();$('picklist').scrollTop=old}
function unpick(i){const a=pickerItems();if(!a[i])return;if(pickerMode==='workout'&&a[i].sets.some(s=>valid(a[i],s))&&!confirm('移除此動作及目前數值？'))return;expanded.delete(a[i]);planExpanded.delete(a[i]);a.splice(i,1);if(pickerMode==='workout')save();pickerList()}
function exerciseForm(id=''){const e=state.exercises.find(x=>x.id===id);modal(`<h3>${e?'編輯':'自訂'}動作</h3><label>訓練分類（必填）<select id="ecat" data-act-change="syncFields(false);clearError(this)"><option value="">請先選擇分類</option>${state.categories.map(c=>`<option ${e?.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select><small class="errorText" id="ecatError"></small></label><label>動作名稱（必填）<input id="ename" maxlength="80" value="${esc(e?.name)}" data-act-input="clearError(this)"><small class="errorText" id="enameError"></small></label><label>肌群／部位（必填）<select id="emuscle" data-act-change="clearError(this)"><option value="">請選擇部位</option>${state.parts.map(c=>`<option ${e?.muscle===c?'selected':''}>${esc(c)}</option>`).join('')}</select><small class="errorText" id="emuscleError"></small></label><p>紀錄欄位（可複選）</p><small class="muted">所有分類皆可自由搭配重量、次數及秒數。</small><div id="fieldChoices" data-act-change="validateFieldsUI()">${Object.entries(fields).map(([k,v])=>`<label><input type="checkbox" id="f${k}" ${e?.fields.includes(k)?'checked':''}> ${v}</label>`).join('')}</div><small class="errorText" id="fieldError"></small><label><input type="checkbox" id="esides" ${e?.sides?'checked':''}> 左右側獨立紀錄</label><div class="row">${btn('取消','returnLibrary()')}${btn(e?'儲存動作':'僅儲存動作',`createExercise('${id}')`,e?'primary grow':'grow')}</div>${!e?`<div class="customAddAction">${pickerMode==='plan'?btn('儲存並加入課表','createExercise(\'\',true)','primary full'):pickerMode==='workout'||managementEntry==='home-direct'?btn('儲存並加入今日訓練','createExercise(\'\',true)','primary full'):''}</div>`:''}`);syncFields(!!e)}
function validateFieldsUI(){if(Object.keys(fields).some(k=>$('f'+k).checked)){$('fieldChoices').classList.remove('invalid');$('fieldError').textContent=''}}
function syncFields(preserve=false){const c=$('ecat').value,fs=c===defaults[0]?['kg','reps']:c===defaults[1]?['sec','reps']:c===defaults[2]?['reps']:['reps'];const had=Object.keys(fields).some(k=>$('f'+k).checked);for(const k in fields){$('f'+k).disabled=!c;if(c&&!preserve&&!had)$('f'+k).checked=fs.includes(k)}$('ename').disabled=!c;$('emuscle').disabled=!c;validateFieldsUI()}
function createExercise(id='',addToday=false){const name=$('ename').value.trim(),muscle=$('emuscle').value,category=$('ecat').value,f=Object.keys(fields).filter(k=>$('f'+k).checked);let ok=true;for(const [key,value,msg] of [['ecat',category,'請選擇訓練分類'],['ename',name,'請輸入動作名稱'],['emuscle',muscle,'請選擇肌群／部位']]){if(!value){$(key).classList.add('invalid');$(key+'Error').textContent=msg;ok=false}else clearError($(key))} $('fieldChoices').classList.toggle('invalid',!f.length);$('fieldError').textContent=f.length?'':'請至少選擇一個紀錄欄位';if(!ok||!f.length)return;if(state.exercises.some(e=>e.id!==id&&e.name===name&&e.category===category&&e.muscle===muscle)){ $('ename').classList.add('invalid');$('enameError').textContent='此分類及部位已有同名動作';return}if(addToday&&id)return;const addToPlan=addToday&&pickerMode==='plan';if(addToPlan&&!editingPlan)return;if(addToPlan&&editingPlan.items.some(e=>e.name===name&&e.category===category&&e.muscle===muscle)){ $('ename').classList.add('invalid');$('enameError').textContent='課表已有此動作';return}if(addToday&&!addToPlan&&state.draft?.items.some(e=>e.name===name&&e.category===category&&e.muscle===muscle)){ $('ename').classList.add('invalid');$('enameError').textContent='今日訓練已有此動作，請勿重複新增';return}if(addToday&&!addToPlan&&state.draft&&state.draft.date!==day()&&!confirm('目前訓練草稿的日期不是今天，仍要加入這份訓練嗎？'))return;const oldFields=state.exercises.find(x=>x.id===id)?.fields||[];const ordered=[...oldFields.filter(k=>f.includes(k)),...f.filter(k=>!oldFields.includes(k))];const e={id:id||uid(),name,muscle,category,fields:ordered,sides:$('esides').checked};if(id){state.exercises=state.exercises.map(x=>x.id===id?e:x)}else state.exercises.push(e);if(addToPlan){editingPlan.items.push(makePlanItem(e));save();page='plans';render();openPicker('plan');return}if(addToday){addCreatedExerciseToToday(e);return}save();returnLibrary()}
function addCreatedExerciseToToday(e){
 if(!state.draft){expanded.clear();state.draft={id:uid(),date:day(),category:'混合訓練',name:'今日訓練',start:Date.now(),items:[],note:''}}
 if(!state.draft.items.some(x=>x.id===e.id||x.name===e.name&&x.category===e.category&&x.muscle===e.muscle)){state.draft.items.push(makeItem(e))}
 trainFilter='';save();page='train';render();openPicker('workout');
}

function history(){const a=[...state.workouts].filter(w=>(!historyMonth||w.date.slice(0,7)===historyMonth)&&(!filter||w.items.some(e=>e.category===filter))).sort((a,b)=>b.date.localeCompare(a.date)||b.start-a.start);return `<h2>訓練歷史</h2><label>月份<select data-act-change="historyMonth=this.value;render()"><option value="">全部月份</option>${[...new Set([...state.workouts.map(w=>w.date.slice(0,7)),...(historyMonth?[historyMonth]:[])])].sort().reverse().map(m=>`<option value="${esc(m)}" ${m===historyMonth?'selected':''}>${esc(m)}</option>`).join('')}</select></label><select data-act-change="filter=this.value;render()"><option value="">所有訓練類型</option>${[...new Set([...state.categories,...state.workouts.map(w=>w.category)])].map(c=>`<option ${filter===c?'selected':''}>${esc(c)}</option>`).join('')}</select>${a.map(w=>{const s=stats(w);return `<div class="card"><small>${esc(w.date)} · ${esc(w.minutes||0)} 分鐘</small><h3>${esc(w.name)}</h3><small>${countCats(w)}</small><p>${w.items.length} 動作 · ${s.sets} 組${s.volume?' · '+Math.round(s.volume)+' kg':''}${s.sec?' · '+s.sec+' 秒':''}</p><details><summary>查看詳細紀錄</summary>${w.items.map(e=>`<p><b>${esc(e.name)}</b><br>${e.sets.map((s,i)=>`${i+1}. ${keys(e).map(k=>`${esc(s[k])} ${fields[k.replace(/[LR]$/,'')]}${k.endsWith('L')?'左':k.endsWith('R')?'右':''}`).join(' / ')}`).join('<br>')}</p>${noteDisplay(itemNote(e))}`).join('')}${noteDisplay(w.note||'','整體訓練備註')}</details><div class="row">${btn('另存課表',`historyPlan('${w.id}')`)}${btn('修改',`editWorkout('${w.id}')`)}${btn('刪除',`deleteWorkout('${w.id}')`,'danger')}</div></div>`}).join('')||'<p class="muted">沒有訓練紀錄</p>'}`}
function editWorkout(id){if(state.draft&&!confirm('修改將取代目前草稿，是否繼續？'))return;trainFilter='';expanded.clear();state.draft={...clone(state.workouts.find(w=>w.id===id)),editing:true};save();go('train')}function deleteWorkout(id){if(confirm('永久刪除這筆訓練？')){state.workouts=state.workouts.filter(w=>w.id!==id);save();render()}}
function trend(entries,k){if(!entries.length)return '';const max=Math.max(1,...entries.map(e=>e[k])),pts=entries.map((e,i)=>[20+(entries.length===1?140:i*280/(entries.length-1)),112-90*e[k]/max]);return `<svg viewBox="0 0 320 130" width="100%" role="img" aria-label="歷史趨勢"><path d="M20 12V112H300" fill="none" stroke="var(--line)"/><polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>${pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.5" fill="var(--accent)"/>`).join('')}</svg>`}
function analysisAvailable(){return [...new Map([...state.workouts.flatMap(w=>w.items),...state.exercises].map(e=>[e.id,e])).values()]}
function openExerciseAnalysis(id){const e=analysisAvailable().find(x=>x.id===id);analysisCategory=e?.category||'';analysisPart=e?.muscle||'';analysisId=id;go('analysis')}
function changeAnalysisCategory(v){analysisCategory=v;analysisPart='';analysisId='';render()}
function changeAnalysisPart(v){analysisPart=v;analysisId='';render()}
function selectCustomPeriod(){const r=dateRange('week');if(!customStart)customStart=r.start;if(!customEnd)customEnd=r.end;period='custom';render()}
function applyCustomPeriod(){const start=$('analysisStart').value,end=$('analysisEnd').value;const bad=!start||!end||start>end;$('analysisDateError').textContent=bad?'請填寫起訖日期，且開始日期不得晚於結束日期。':'';$('analysisStart').setAttribute('aria-invalid',String(!start||start>end));$('analysisEnd').setAttribute('aria-invalid',String(!end||start>end));if(bad)return;customStart=start;customEnd=end;render()}
function changeSummary(entries,k,u){if(entries.length<2)return '<small class="muted">至少需要兩筆區間紀錄才能比較</small>';const first=entries[0],last=entries[entries.length-1],base=first[k],final=last[k];const diff=final-base;const pct=base===0?(final===0?'0.0%':'無法計算百分比（起始值為 0）'):(diff>0?'+':'')+(100*diff/base).toFixed(1)+'%';const color=diff>0?'#25834f':diff<0?'#c52b35':'var(--muted)';return `<div class="trendChange"><div><small>區間首末紀錄變化</small><div style="font-size:24px;font-weight:800;color:${color}">${diff>0?'↑ ':diff<0?'↓ ':''}${pct}</div></div><small>${esc(first.date)}：${fmt(base)} ${u} → ${esc(last.date)}：${fmt(final)} ${u}<br>增減量：${diff>0?'+':''}${fmt(diff)} ${u}</small></div>`}
function analysis(){const range=period==='custom'?{start:customStart,end:customEnd}:dateRange(period),a=state.workouts.filter(w=>inRange(w,range)),tot=a.reduce((a,w)=>{const s=stats(w);for(const k in a)a[k]+=s[k];return a},{sets:0,reps:0,sec:0,volume:0});const available=analysisAvailable(), cats=[...new Set([...state.categories,...available.map(e=>e.category)])], inCategory=available.filter(e=>!analysisCategory||e.category===analysisCategory), parts=[...new Set([...state.parts,...inCategory.map(e=>e.muscle)])].filter(p=>inCategory.some(e=>e.muscle===p)), visible=inCategory.filter(e=>!analysisPart||e.muscle===analysisPart);const ex=visible.find(e=>e.id===analysisId);const entries=a.flatMap(w=>w.items.filter(e=>e.id===analysisId&&e.sets.some(s=>valid(e,s))).map(e=>({date:w.date,start:w.start||0,...stats({items:[e]})}))).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start);const metrics=ex?[['sets','總組數','組'],...(ex.fields.includes('kg')&&ex.fields.includes('reps')?[['volume','總重量訓練量','kg'],['maxKg','最高重量','kg']]:[]),...(ex.fields.includes('reps')?[['reps','總次數','次']]:[]),...(ex.fields.includes('sec')?[['sec','總時間','秒'],['maxSec','最長單次時間','秒']]:[])]:[];return `<h2>訓練分析</h2><div class="row">${btn('近 7 日',"period='week';render()",period==='week'?'active':'')}${btn('本月至今',"period='month';render()",period==='month'?'active':'')}${btn('全部歷史',"period='all';render()",period==='all'?'active':'')}${btn('自訂日期','selectCustomPeriod()',period==='custom'?'active':'')}</div>${period==='custom'?`<div class="card"><div class="datePair"><label>開始日期<input type="date" id="analysisStart" value="${esc(customStart)}"></label><label>結束日期<input type="date" id="analysisEnd" value="${esc(customEnd)}"></label></div><small id="analysisDateError" style="color:#c52b35" role="alert"></small>${btn('套用日期','applyCustomPeriod()','full')}</div>`:''}<p class="muted">統計期間：${range?esc(range.start)+' ～ '+esc(range.end):'全部日期（含未來日期）'}</p><div class="grid">${[['訓練次數',a.length],['完成組數',tot.sets],['總次數',fmt(tot.reps)+' 次'],['重量訓練量',Math.round(tot.volume)+' kg'],['計時總量',tot.sec+' 秒']].map(([n,v])=>`<div class="card"><small>${n}</small><div class="stat" style="font-size:24px">${v}</div></div>`).join('')}</div><h3>單一動作趨勢（依上方日期篩選）</h3><div class="card"><label>① 訓練分類<select data-act-change="changeAnalysisCategory(this.value)"><option value="">全部訓練分類</option>${cats.map(c=>`<option value="${esc(c)}" ${analysisCategory===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label><label>② 肌群／部位<select data-act-change="changeAnalysisPart(this.value)"><option value="">全部部位</option>${parts.map(p=>`<option value="${esc(p)}" ${analysisPart===p?'selected':''}>${esc(p)}</option>`).join('')}</select></label><label>③ 選擇動作（${visible.length} 個）<select data-act-change="analysisId=this.value;render()"><option value="">選擇動作</option>${visible.map(e=>`<option value="${esc(e.id)}" ${analysisId===e.id?'selected':''}>${esc(e.name)} · ${esc(e.muscle)}</option>`).join('')}</select></label>${visible.length?'':'<small>此分類尚無動作</small>'}</div>${metrics.map(([k,n,u])=>`<div class="card"><h3>${n}</h3>${changeSummary(entries,k,u)}${trend(entries,k)}${entries.map(e=>`<div class="item"><div class="row spread"><small>${esc(e.date)}</small><b>${Math.round(e[k]*100)/100} ${u}</b></div><div class="bar" style="width:${100*e[k]/Math.max(1,...entries.map(x=>x[k]))}%"></div></div>`).join('')||'<small>尚無紀錄</small>'}</div>`).join('')}${ex?analysisItemNotes(a,analysisId):''}`}
let planExpanded=new Set();
function newPlan(){planExpanded.clear();editingPlan={id:uid(),name:'',items:[]};render()}
function cancelPlan(){editingPlan=null;planExpanded.clear();render()}
function makePlanItem(e){return {...clone(e),sets:[{done:false}]}}
function hasPlannedValue(v){return v!=null&&String(v).trim()!==''}
function plannedItem(e){
 const p=previous(e);
 const sets=(e.sets.length?e.sets:[{}]).map((s,j)=>{
  const result={done:false};
  for(const k of keys(e)){
   const v=hasPlannedValue(s[k])?s[k]:[p?.sets[j]?.[k],p?.sets[0]?.[k]].find(hasPlannedValue);
   if(hasPlannedValue(v))result[k]=v;
  }
  return result;
 });
 return {...clone(e),sets};
}
function planCard(e,i){
 const open=planExpanded.has(e);
 return `<section class="card planCard"><div class="row spread"><div class="grow"><small class="tag">${i+1} · ${esc(e.category)} · ${esc(e.muscle)}</small><h3>${esc(e.name)}</h3><small>${e.sets.length} 組 · ${e.fields.map(f=>fields[f]).join('、')}${e.sides?' · 左右側':''}</small></div>${btn(open?'收合':'展開',`togglePlanCard(${i})`)}</div>${open?`<div class="row planTools">${btn('編輯欄位',`editPlanFields(${i})`)}${btn('↑',`movePlan(${i},-1)`)}${btn('↓',`movePlan(${i},1)`)}${btn('移除動作',`removePlanItem(${i})`,'danger')}</div>${e.sets.map((s,j)=>`<div class="setblock"><div class="row spread"><b>第 ${j+1} 組</b>${e.sets.length>1?btn('刪除',`removePlanSet(${i},${j})`,'danger'):''}</div><div class="fields">${keys(e).map(k=>`<label>${fields[k.replace(/[LR]$/,'')]}${k.endsWith('L')?' 左':k.endsWith('R')?' 右':''}<input type="number" aria-label="第${j+1}組 ${esc(fields[k.replace(/[LR]$/,'')])}${k.endsWith('L')?' 左':k.endsWith('R')?' 右':''}" min="${k.startsWith('kg')?0:k.startsWith('reps')?1:0}" step="${k.startsWith('reps')?'1':'any'}" inputmode="${k.startsWith('reps')?'numeric':'decimal'}" placeholder="上次紀錄" value="${esc(s[k])}" data-act-input="updatePlanSet(${i},${j},'${k}',this.value)"></label>`).join('')}</div></div>`).join('')}${btn('＋ 新增一組',`addPlanSet(${i})`,'full planAddSet')}${itemNoteEditor(e,i,true)}`:''}</section>`;
}
function togglePlanCard(i){const e=editingPlan?.items[i];if(!e)return;planExpanded.has(e)?planExpanded.delete(e):planExpanded.add(e);render()}
function toggleAllPlanCards(){const a=editingPlan.items;if(a.every(e=>planExpanded.has(e)))planExpanded.clear();else a.forEach(e=>planExpanded.add(e));render()}
function planValueOK(k,v){return !hasPlannedValue(v)||(numericSetValue(v)&&+v>=0&&(k.startsWith('kg')||+v>0)&&(!k.startsWith('reps')||Number.isInteger(+v)))}
function updatePlanSet(i,j,k,v){const e=editingPlan?.items[i],s=e?.sets[j];if(!s||!keys(e).includes(k))return;s[k]=v;s.done=false}
function addPlanSet(i){const e=editingPlan?.items[i];if(!e)return;if(e.sets.length>=10000)return alert('已達組數上限');e.sets.push({...suggested(e,e.sets.at(-1)||{}),done:false});render()}
function removePlanSet(i,j){const e=editingPlan?.items[i];if(!e||e.sets.length<=1)return;e.sets.splice(j,1);render()}
function removePlanItem(i){const e=editingPlan?.items[i];if(!e||!confirm('從此課表移除動作？'))return;planExpanded.delete(e);editingPlan.items.splice(i,1);render()}
function editPlanFields(i){
 const e=editingPlan?.items[i];if(!e)return;
 modal(`<h3>編輯課表紀錄欄位</h3><b>${esc(e.name)}</b><p class="muted">只變更這份課表，不影響動作資料庫或歷史紀錄。</p><div id="workoutFieldChoices" class="workoutFieldChoices">${Object.entries(fields).map(([k,v])=>`<label><input type="checkbox" id="wf${k}" ${e.fields.includes(k)?'checked':''} data-act-change="validateWorkoutFields()"> ${v}</label>`).join('')}</div><small id="workoutFieldError" class="errorText"></small><label><input type="checkbox" id="planSides" ${e.sides?'checked':''}> 左右側獨立規劃</label><div class="row">${btn('取消','closeModal()')}${btn('儲存欄位',`commitPlanFields(${i})`,'primary grow')}</div>`);
}
function commitPlanFields(i){
 const e=editingPlan?.items[i];if(!e||!validateWorkoutFields())return;
 const chosen=Object.keys(fields).filter(k=>$('wf'+k).checked),next=[...e.fields.filter(k=>chosen.includes(k)),...chosen.filter(k=>!e.fields.includes(k))],sides=$('planSides').checked;
 const removed=keys(e).filter(k=>!keys({...e,fields:next,sides}).includes(k));
 if(e.sets.some(s=>removed.some(k=>hasPlannedValue(s[k])))&&!confirm('變更欄位會移除不再使用的數值，是否繼續？'))return;
 e.fields=next;e.sides=sides;e.sets=e.sets.map(s=>({...suggested(e,s),done:false}));closeModal();render();
}

function plans(){if(editingPlan)return `<h2>編輯課表</h2><label>課表名稱<input value="${esc(editingPlan.name)}" data-act-input="editingPlan.name=this.value"></label><div class="grid"><div class="card planCount"><small>訓練動作</small><div class="stat">${editingPlan.items.length} 個</div></div><div class="card planCount"><small>預計組數</small><div class="stat">${editingPlan.items.reduce((n,e)=>n+e.sets.length,0)} 組</div></div></div><p class="muted">每組可設定不同數值；空白欄位在開始訓練時帶入前次紀錄。</p><div class="row spread">${btn('調整順序','openPlanReorder()')}${btn(editingPlan.items.length&&editingPlan.items.every(e=>planExpanded.has(e))?'全部收合':'全部展開','toggleAllPlanCards()')}</div>${editingPlan.items.map(planCard).join('')}${btn('＋ 新增動作',"openPicker('plan')",'full primary')}<div class="row planSaveBar">${btn('取消','cancelPlan()')}${btn('儲存課表','commitPlan()','primary grow')}</div>`;return `<h2>我的課表</h2>${btn('＋ 建立混合課表','newPlan()','primary full')}${state.plans.map(p=>`<div class="card"><h3>${esc(p.name)}</h3><p class="muted">${p.items.map(e=>esc(e.name)+' × '+e.sets.length+' 組').join('、')}</p><div class="row">${btn('開始',`startPlan('${p.id}')`,'primary')}${btn('編輯',`editPlan('${p.id}')`)}${btn('複製',`copyPlan('${p.id}')`)}${btn('刪除',`deletePlan('${p.id}')`,'danger')}</div></div>`).join('')}`}
function planSets(i,n){n=Math.max(1,Math.min(50,Math.floor(+n)||1));const e=editingPlan.items[i];e.sets=Array.from({length:n},(_,j)=>({...suggested(e,e.sets[j]||e.sets.at(-1)||{}),done:false}));render()}function commitPlan(){if(!editingPlan.name.trim()||!editingPlan.items.length)return alert('請填寫名稱並新增動作');for(const e of editingPlan.items){if(!e.sets.length)e.sets=[{done:false}];if(e.sets.some(s=>keys(e).some(k=>!planValueOK(k,s[k])))){planExpanded.add(e);render();return alert(e.name+'：請填寫有效數值，或將欄位留空。')}}state.plans=state.plans.filter(p=>p.id!==editingPlan.id);state.plans.push(clone(editingPlan));editingPlan=null;planExpanded.clear();save();render()}function editPlan(id){planExpanded.clear();editingPlan=clone(state.plans.find(p=>p.id===id));go('plans')}function deletePlan(id){if(confirm('刪除課表？')){state.plans=state.plans.filter(p=>p.id!==id);save();render()}}function startPlan(id){start('自由混合訓練',state.plans.find(p=>p.id===id))}function createPlan(w,name,keep){state.plans.push({id:uid(),name,items:w.items.map(e=>({...clone(e),sets:e.sets.map(s=>({...keep?suggested(e,s):{},done:false}))}))})}
function saveDraftPlan(){saveAsPlan(state.draft)}
function historyPlan(id){saveAsPlan(state.workouts.find(w=>w.id===id))}
function saveAsPlan(w){if(!w?.items.length)return alert('請先新增動作');const name=prompt('課表名稱',w.name);if(!name?.trim())return;const keep=confirm('保留重量、次數、秒數作為下次建議值？按取消則只保留動作與組數。');createPlan(w,name.trim(),keep);save();alert('課表已建立');render()}
function copyPlan(id){const p=state.plans.find(p=>p.id===id);createPlan(p,p.name+' 副本',true);save();render()}
function movePlan(i,d){const a=editingPlan.items,j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];render()}

function openTimer(i,j,k,seconds){if(timerInterval)clearInterval(timerInterval);timer={i,j,k,mode:'down',target:seconds,elapsed:0,started:null,done:false};modal(`<div class="row spread"><h3>${i<0?'計時':'動作計時'}</h3><button data-act-click="closeModal()" aria-label="關閉計時">×</button></div><div class="timerModes" role="group" aria-label="計時模式"><button id="modeUp" data-act-click="changeTimerMode('up')">正向計時</button><button id="modeDown" data-act-click="changeTimerMode('down')">倒數計時</button></div><div id="countdownOptions"><label>倒數秒數<input id="target" type="number" min="1" step="1" value="${seconds}" inputmode="numeric" data-act-change="resetTimer()"></label><div class="grid timerPresets">${[30,60,90,120].map(n=>btn(n+' 秒',`setTimerTarget(${n})`)).join('')}</div></div><div class="timerFace"><small id="timerStatus" aria-live="polite">準備開始</small><div class="clock" id="clock">00:00</div><small id="timerHint"></small></div><div class="row"><button class="primary grow" id="timerToggle" data-act-click="toggleTimer()">開始</button>${btn('歸零','resetTimer()')}</div>${i>=0?`<div style="margin-top:10px">${btn('套用實際秒數','applyTimer()','full')}</div>`:''}`);syncTimerMode();tick();timerInterval=setInterval(tick,100)}
function changeTimerMode(mode){if(timer.mode===mode)return;if(elapsed()>0&&!confirm('切換模式會重設目前計時，確定？'))return;timer.mode=mode;resetTimer();syncTimerMode()}
function syncTimerMode(){const up=timer.mode==='up';$('modeUp').classList.toggle('primary',up);$('modeDown').classList.toggle('primary',!up);$('modeUp').setAttribute('aria-pressed',up);$('modeDown').setAttribute('aria-pressed',!up);$('countdownOptions').hidden=up;$('timerHint').textContent=up?'從 0 秒開始累計':(state.timerSound===false?'倒數至 0 秒時提醒（聲音已關閉）':'倒數至 0 秒時播放三聲提示音')}

function setTimerTarget(n){$('target').value=n;resetTimer()}
function elapsed(){return timer.elapsed+(timer.started===null?0:Date.now()-timer.started)}function tick(){if(!timer||!$('clock'))return;let s=Math.floor(elapsed()/1000);if(timer.mode==='down'&&s>=timer.target){if(!timer.done){timer.done=true;timer.elapsed=timer.target*1000;timer.started=null;try{navigator.vibrate?.([180,100,180,100,180])}catch{};playTimerChime()}s=timer.target}const value=timer.mode==='down'?Math.max(0,timer.target-s):s;$('clock').textContent=`${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}${timer.done?' ✓':''}`;$('timerToggle').textContent=timer.done?'重新開始':timer.started!==null?'暫停':timer.elapsed>0?'繼續':'開始';$('timerStatus').textContent=timer.done?'倒數完成':timer.started!==null?'計時中':timer.elapsed>0?'已暫停':'準備開始'}
function toggleTimer(){if(timer.done)resetTimer();if(timer.started===null){if(state.timerSound!==false)unlockTimerAudio();timer.started=Date.now();}else{timer.elapsed=elapsed();timer.started=null}tick()}function resetTimer(){timer.target=Math.max(1,Math.floor(+$('target').value)||1);timer.elapsed=0;timer.started=null;timer.done=false;tick()}function applyTimer(){const s=Math.floor(elapsed()/1000);if(s<1)return alert('尚未計時');const e=state.draft.items[timer.i],j=timer.j,k=timer.k;updateSet(timer.i,j,k,String(s));const side=k.slice(3);if(e.fields.includes('reps')&&!e.sets[j]['reps'+side])updateSet(timer.i,j,'reps'+side,'1');closeModal();render()}
function settings(){managementEntry='settings';modal(`<h3>資料與設定</h3><small>TrainLog+ · v0.5.1</small><p>${btn('切換深色／淺色','toggleTheme()')}</p><div class="card soundSettings"><b>倒數計時提示</b><label><input type="checkbox" ${state.timerSound!==false?'checked':''} data-act-change="state.timerSound=this.checked;save()"> 啟用三聲提示音</label><small class="muted">原創電子音效，支援離線；震動依裝置支援。</small><p>${btn('試聽提示音','testTimerChime()')}</p><small id="soundStatus" aria-live="polite"></small></div><p>訓練資料儲存在此裝置的瀏覽器資料庫。</p><div class="card"><b>資料備份管理</b><p id="backupStatus" class="muted" role="status">${esc(backupMessage())}</p><label>備份提醒頻率<select id="backupFrequency" data-act-change="setBackupFrequency(this.value)">${[["7","每 7 天"],["14","每 14 天"],["30","每 30 天（預設）"],["off","關閉提醒"]].map(([v,t])=>`<option value="${v}" ${backupMeta().freq===v?'selected':''}>${t}</option>`).join('')}</select></label><small>匯出後請確認檔案已儲存；備份檔未加密。</small></div><div class="row">${btn('JSON 備份','backup()')}${btn('CSV 匯出','csv()')}</div><label>還原 JSON 備份<input type="file" accept=".json,application/json" data-act-change="restore(this.files[0])"></label><h3>動作與部位</h3><div class="row">${btn('動作資料庫','library()')}${btn('管理部位',"pickerMode='library';manageParts()")}</div><h3>自訂訓練分類</h3><div>${state.categories.map(c=>`<p>${esc(c)}</p>`).join('')}</div><div class="row"><input class="grow" id="newcat" placeholder="新分類名稱">${btn('新增','addCategory()')}</div><h3>關於 TrainLog+</h3><div class="row">${btn('隱私權與資料安全','privacyPage()')}${btn('使用說明及免責聲明','usagePage()')}</div><h3>離線與版本更新</h3><p id="offlineStatus" class="muted" role="status"></p><p>${btn('檢查版本更新','checkPWAUpdate()')}</p>${btn('關閉','closeModal()','full')}`);showPWAStatus()}
function toggleTheme(){state.theme=state.theme==='dark'?'light':'dark';save();render()}
function addCategory(){const c=$('newcat').value.trim();if(!c||state.categories.includes(c)||c==='自由混合訓練')return alert('名稱空白或已存在');state.categories.push(c);save();settings();render()}
function download(name,type,data){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}function backup(){download('TrainLogPlus-'+day()+'.json','application/json',JSON.stringify(state,null,2));setBackupMeta({last:day()});if($('backupStatus'))$('backupStatus').textContent=backupMessage();}function csv(){const cell=v=>'"'+String(v??'').replace(/^(?:[\t\r\n]|\s*[=+\-@])/,"'$&").replace(/"/g,'""')+'"';const rows=[['日期','訓練','分類','動作','組','側','公斤','次數','秒數','備註','動作備註']];for(const w of state.workouts)for(const e of w.items)e.sets.forEach((s,i)=>{for(const side of e.sides?['L','R']:[''])rows.push([w.date,w.name,e.category,e.name,i+1,side,s['kg'+side],s['reps'+side],s['sec'+side],w.note,itemNote(e)])});download('TrainLogPlus-'+day()+'.csv','text/csv;charset=utf-8','\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n'))}
// Import is bounded and schema-checked before touching IndexedDB.
const MAX_BACKUP_BYTES=25*1024*1024;
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const textOK=(s,max=1000000)=>typeof s==='string'&&s.length<=max;
const arrayOK=(a,max=100000)=>Array.isArray(a)&&a.length<=max;
const idOK=s=>typeof s==='string'&&/^[a-zA-Z0-9-]{1,128}$/.test(s);
const uniqueById=a=>new Set(a.map(x=>x.id)).size===a.length;
const finiteNonnegative=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;
function numericSetValue(v){
 if(v==='')return true; // unfinished sets and suggestions remain compatible
 return (typeof v==='number'||typeof v==='string'&&v.length<=64&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v))&&Number.isFinite(+v)&&Math.abs(+v)<=1e12;
}
function isExercise(e,withSets=false){
 return plain(e)&&idOK(e.id)&&textOK(e.name)&&textOK(e.category)&&textOK(e.muscle)&&typeof e.sides==='boolean'&&arrayOK(e.fields,3)&&e.fields.length>0&&new Set(e.fields).size===e.fields.length&&e.fields.every(f=>typeof f==='string'&&own(fields,f))&&(!withSets||((!own(e,'note')||textOK(e.note,ITEM_NOTE_MAX))&&arrayOK(e.sets,10000)&&e.sets.every(s=>plain(s)&&Object.entries(s).every(([k,v])=>k==='done'?typeof v==='boolean':keys(e).includes(k)&&numericSetValue(v)))));
}
function isRecord(w,plan=false,draft=false){
 return plain(w)&&idOK(w.id)&&textOK(w.name)&&arrayOK(w.items,10000)&&w.items.every(e=>isExercise(e,true))&&uniqueById(w.items)&&(plan||draft||w.items.every(e=>e.sets.every(s=>valid(e,s))))&&(plan||(typeof w.date==='string'&&(evoDateOK(w.date)||(draft&&w.date===''))&&textOK(w.category)&&finiteNonnegative(w.start)&&(!own(w,'minutes')||finiteNonnegative(w.minutes))&&(!own(w,'note')||textOK(w.note))&&(!own(w,'editing')||typeof w.editing==='boolean')));
}
function backupShape(x){
 if(!plain(x)||x.version!==2)throw Error('備份版本不相容（僅支援 TrainLog+ v2 資料）');
 const list=a=>arrayOK(a,10000)&&a.every(v=>textOK(v))&&new Set(a).size===a.length;
 if(!list(x.categories)||!x.categories.length||own(x,'parts')&&!list(x.parts))throw Error('分類或部位格式錯誤');
 if(!arrayOK(x.exercises)||!x.exercises.every(e=>isExercise(e))||!uniqueById(x.exercises))throw Error('動作資料格式錯誤');
 if(!arrayOK(x.workouts)||!x.workouts.every(w=>isRecord(w))||!uniqueById(x.workouts))throw Error('訓練紀錄格式錯誤（包含日期、時間或數值）');
 if(!arrayOK(x.plans)||!x.plans.every(w=>isRecord(w,true))||!uniqueById(x.plans))throw Error('課表格式錯誤');
 if(x.draft!==null&&!isRecord(x.draft,false,true))throw Error('草稿格式錯誤');
 if(own(x,'theme')&&!['light','dark'].includes(x.theme)||own(x,'timerSound')&&typeof x.timerSound!=='boolean'||own(x,'evolution')&&x.evolution!==null&&(!plain(x.evolution)||!['male','female'].includes(x.evolution.gender)))throw Error('設定格式錯誤');
 // Copy only known schema properties. Unknown keys cannot affect runtime objects.
 const exercise=(e,sets)=>({id:e.id,name:e.name,muscle:e.muscle,category:e.category,fields:[...e.fields],sides:e.sides,...(sets?{sets:e.sets.map(s=>Object.fromEntries(Object.entries(s))),...(own(e,'note')?{note:e.note}:{})}:{})});
 const record=(w,plan)=>({id:w.id,name:w.name,items:w.items.map(e=>exercise(e,true)),...(plan?{}:{date:w.date,category:w.category,start:w.start,note:w.note??'',...(own(w,'minutes')?{minutes:w.minutes}:{}),...(own(w,'editing')?{editing:w.editing}:{})})});
 const out={version:2,categories:[...x.categories],exercises:x.exercises.map(e=>exercise(e,false)),workouts:x.workouts.map(w=>record(w,false)),plans:x.plans.map(w=>record(w,true)),draft:x.draft===null?null:record(x.draft,false),theme:x.theme||'light',evolution:x.evolution?{gender:x.evolution.gender}:null};
 if(own(x,'parts'))out.parts=[...x.parts];if(own(x,'timerSound'))out.timerSound=x.timerSound;
 return out;
}
let restoring=false;
async function restore(file){
 if(!file||restoring)return;restoring=true;
 let locked=false;
 try{
  if(file.size>MAX_BACKUP_BYTES)throw Error('備份超過 25 MB 上限');
  const raw=await file.text();if(raw.length>MAX_BACKUP_BYTES)throw Error('備份過大');
  let parsed;try{parsed=JSON.parse(raw)}catch{throw Error('不是有效的 JSON 檔案')}
  const candidate=backupShape(parsed);
  if(!confirm('驗證通過：'+candidate.workouts.length+' 筆訓練、'+candidate.plans.length+' 份課表。還原會覆蓋目前資料，請先確認已有備份。確定還原？'))return;
  // Preserve original state until the database transaction completes.
  document.body.inert=true;locked=true;
  normalizeParts(candidate);evoNormalize(candidate);await saveQueue;await writeDB(candidate);
  state=candidate;expanded.clear();editingPlan=null;pendingWorkout=null;filter='';historyMonth='';evoMonth='';trainFilter='';analysisId='';analysisCategory='';analysisPart='';
  closeModal();go('home');alert('還原成功。建議重新匯出備份。');
 }catch(e){alert('無法還原：'+(e?.message||'儲存失敗')+'。未成功寫入的還原不會覆蓋原有紀錄。')}
 finally{if(locked)document.body.inert=false;restoring=false;const input=document.querySelector('input[type=file]');if(input)input.value=''}
}
function pickerItems(){return pickerMode==='plan'?editingPlan.items:pickerMode==='library'?[]:state.draft.items}
function normalizeParts(target=state){if(!Array.isArray(target.parts)){const map={'臀部':'腿部','髖關節':'腿部','腳踝':'腿部','胸椎':'背部','脊椎':'核心','肩關節':'肩部'};target.exercises.forEach(e=>{e.muscle=Object.hasOwn(map,e.muscle)?map[e.muscle]:e.muscle});target.parts=[...new Set([...defaultParts,...target.exercises.map(e=>e.muscle)])]} }
function clearError(el){el.classList.remove('invalid');const msg=$(el.id+'Error');if(msg)msg.textContent=''}
function advanceSet(i,j){const e=state.draft.items[i],s=e.sets[j];if(j!==e.sets.length-1)return;if(!valid(e,s)){alert('請填寫有效數值（次數須為正整數）');return}e.sets.push({...suggested(e,s),done:false});save();render()}
let managementEntry='settings';
function openHomeManagement(kind){pickerMode='library';managementEntry=kind==='library'?'home-library':'home-direct';if(kind==='exercise')exerciseForm();else if(kind==='parts')manageParts();else library()}
function managementBack(){if(managementEntry==='home-library'||managementEntry==='home-direct'){closeModal();go('home')}else settings()}
function returnLibrary(){if(pickerMode==='library'){if(managementEntry==='home-direct'){closeModal();go('home')}else library()}else openPicker(pickerMode)}
let libraryQuery='', libraryCategory='', libraryPart='';
function library(){pickerMode='library';modal(`<h3>動作資料庫</h3><div class="row">${btn('自訂動作','exerciseForm()')}${btn('管理部位','manageParts()')}</div><div class="librarySearch"><input type="text" inputmode="search" id="libraryQuery" aria-label="搜尋動作" placeholder="搜尋動作名稱、分類或肌群" value="${esc(libraryQuery)}" data-act-input="if(!event.isComposing){libraryQuery=this.value;libraryList()}" data-act-compositionend="libraryQuery=this.value;libraryList()"><div class="grid"><select id="libraryCat" aria-label="訓練分類" data-act-change="libraryCategory=this.value;libraryList()"><option value="">所有分類</option>${state.categories.map(c=>`<option ${c===libraryCategory?'selected':''}>${esc(c)}</option>`).join('')}</select><select id="libraryPart" aria-label="肌群／部位" data-act-change="libraryPart=this.value;libraryList()"><option value="">所有部位</option>${state.parts.map(c=>`<option ${c===libraryPart?'selected':''}>${esc(c)}</option>`).join('')}</select></div><div class="row spread"><small id="libraryCount" aria-live="polite"></small>${btn('清除篩選','clearLibrarySearch()')}</div></div><div id="libraryResults" class="scroll libraryResults"></div>${btn(managementEntry==='home-library'?'返回首頁':'返回設定','managementBack()','full')}`);libraryList()}
function libraryList(){const terms=libraryQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);const matches=state.exercises.filter(e=>(!libraryCategory||e.category===libraryCategory)&&(!libraryPart||e.muscle===libraryPart)&&terms.every(t=>[e.name,e.category,e.muscle].join(' ').toLowerCase().includes(t)));$('libraryCount').textContent='顯示 '+matches.length+' / '+state.exercises.length+' 個動作';$('libraryResults').innerHTML=matches.map(e=>`<div class="item row"><div class="grow"><b>${esc(e.name)}</b><br><small>${esc(e.category)} · ${esc(e.muscle)}</small></div>${btn('編輯',`exerciseForm('${e.id}')`)}${btn('刪除',`deleteExercise('${e.id}')`,'danger')}</div>`).join('')||'<p class="muted">沒有符合的動作，請更換關鍵字或篩選條件。</p>'}
function clearLibrarySearch(){libraryQuery=libraryCategory=libraryPart='';library()}

function deleteExercise(id){if(!confirm('從動作資料庫刪除此動作？既有課表、草稿及歷史紀錄將保留。'))return;state.exercises=state.exercises.filter(e=>e.id!==id);save();returnLibrary()}
function manageParts(){modal(`<h3>肌群／部位管理</h3><p class="muted">預設及自訂部位均可修改。既有歷史與課表不會被刪除。</p>${state.parts.map((p,i)=>`<div class="item row"><div class="grow"><b>${esc(p)}</b><small class="partCount">${state.exercises.filter(e=>e.muscle===p).length} 個動作</small></div>${btn('編輯',`renamePart(${i})`)}${btn('刪除',`deletePart(${i})`,'danger')}</div>`).join('')}<label>新增部位<input id="partName" data-act-input="clearError(this)"><small class="errorText" id="partNameError"></small></label><div class="row">${btn('新增','addPart()','primary')}${btn('返回','returnLibrary()')}</div>`)}
function addPart(){const v=$('partName').value.trim();if(!v||state.parts.includes(v)){$('partName').classList.add('invalid');$('partNameError').textContent='請輸入未重複的部位名稱';return}state.parts.push(v);save();manageParts()}
function renamePart(i){
 const old=state.parts[i];if(typeof old!=='string')return;
 modal(`<h3>編輯部位名稱</h3><label>部位名稱（必填）<input type="text" id="renamePartName" maxlength="80" value="${esc(old)}" data-act-input="clearError(this)"></label><small id="renamePartNameError" class="errorText" role="alert"></small><p class="muted">同步更新動作資料庫、已儲存課表與目前訓練草稿的部位名稱。歷史紀錄保持原樣。</p><div class="row">${btn('取消','manageParts()')}${btn('儲存修改',`commitPartRename(${i})`,'primary grow')}</div>`);
}
function updatePartReferences(old,next){
 const all=[...state.exercises,...state.plans.flatMap(p=>p.items),...(state.draft?.items||[]),...(editingPlan?.items||[])];
 for(const e of all)if(e.muscle===old)e.muscle=next;
 if(libraryPart===old)libraryPart=next;
}
function commitPartRename(i){
 const old=state.parts[i],input=$('renamePartName'),v=input.value.trim();if(typeof old!=='string')return;
 if(!v||state.parts.some((p,k)=>k!==i&&p===v)){input.classList.add('invalid');$('renamePartNameError').textContent=!v?'請輸入部位名稱':'部位名稱已存在';return}
 if(v!==old){state.parts[i]=v;updatePartReferences(old,v);save()}
 manageParts();
}
let pendingPartDelete=null;
function deletePart(i){
 const old=state.parts[i];if(typeof old!=='string')return;
 pendingPartDelete={old,i,confirmDelete:false};
 const affected=state.exercises.filter(e=>e.muscle===old),options=state.parts.filter(p=>p!==old),hasMove=options.length>0,hasUnassigned=old!=='未分類';
 const defaultMode=hasMove?'move':hasUnassigned?'unassigned':'delete';
 modal(`<h3>刪除「${esc(old)}」</h3><p>動作資料庫中有 <b>${affected.length}</b> 個動作。${affected.length?'請選擇處理方式：':'可直接刪除此部位，或轉移課表中的相關部位。'}</p>${affected.length?`<div class="partDeleteList">${affected.map(e=>`<div>${esc(e.name)}</div>`).join('')}</div>`:''}<div class="partDeleteChoices"><label><input type="radio" name="partDeleteMode" value="move" ${defaultMode==='move'?'checked':''} ${hasMove?'':'disabled'} data-act-change="updatePartDeleteUI()"> 轉移動作至其他部位</label><label><input type="radio" name="partDeleteMode" value="unassigned" ${defaultMode==='unassigned'?'checked':''} ${hasUnassigned?'':'disabled'} data-act-change="updatePartDeleteUI()"> 保留動作，移至未分類</label><label><input type="radio" name="partDeleteMode" value="delete" ${defaultMode==='delete'?'checked':''} data-act-change="updatePartDeleteUI()"> 連同部位下的動作一併刪除</label></div><label id="replacementLabel">轉移至<select id="replacement">${options.map(p=>`<option value="${esc(p)}">${esc(p)}</option>`).join('')}</select></label><p id="partDeleteHint" class="muted" aria-live="polite"></p><div class="row">${btn('取消','cancelPartDelete()')}${btn('繼續','reviewPartDelete()','primary grow')}</div>`);
 updatePartDeleteUI();
}
function currentPartDeleteMode(){return document.querySelector('input[name="partDeleteMode"]:checked')?.value}
function updatePartDeleteUI(){
 const mode=currentPartDeleteMode();$('replacementLabel').hidden=mode!=='move';
 $('partDeleteHint').textContent=mode==='delete'?'僅刪除動作資料庫內的動作。現有課表、訓練草稿、歷史及養成成果皆保留。':mode==='unassigned'?'動作及課表中的部位會轉為「未分類」，歷史紀錄不變。':'動作與課表將轉移至所選部位，原始歷史紀錄不變。';
}
function cancelPartDelete(){pendingPartDelete=null;manageParts()}
function reviewPartDelete(){
 const p=pendingPartDelete;if(!p||state.parts[p.i]!==p.old)return;
 const mode=currentPartDeleteMode();
 if(mode==='move'){const target=$('replacement').value;if(!target||target===p.old||!state.parts.includes(target))return;commitPartDelete(p.i,mode,target);return}
 if(mode==='unassigned'&&p.old!=='未分類'){commitPartDelete(p.i,mode);return}
 if(mode!=='delete')return;
 p.confirmDelete=true;const count=state.exercises.filter(e=>e.muscle===p.old).length;
 modal(`<h3>確認刪除部位及動作</h3><p>將刪除「${esc(p.old)}」及動作資料庫中的 <b>${count}</b> 個動作。</p><p class="warn">此操作無法撤銷。已儲存課表、訓練草稿、歷史與賽季成果均保留。</p><div class="row">${btn('返回','reopenPartDelete()')}${btn('確認刪除',`commitPartDelete(${p.i},'delete')`,'danger grow')}</div>`);
}
function reopenPartDelete(){const p=pendingPartDelete;if(p)deletePart(p.i);else manageParts()}
function commitPartDelete(i,mode,target=''){
 const old=state.parts[i],p=pendingPartDelete;if(!p||p.i!==i||p.old!==old||typeof old!=='string')return;
 if(mode==='move'){if(!target||target===old||!state.parts.includes(target))return;updatePartReferences(old,target)}
 else if(mode==='unassigned'){if(old==='未分類')return;if(!state.parts.includes('未分類'))state.parts.push('未分類');updatePartReferences(old,'未分類')}
 else if(mode==='delete'){if(!p.confirmDelete)return;state.exercises=state.exercises.filter(e=>e.muscle!==old);if(libraryPart===old)libraryPart=''}
 else return;
 state.parts.splice(i,1);pendingPartDelete=null;save();manageParts();
}
// Evolution: derived from saved workouts, never from draft or repeated claims.
const evoMilestones=[[3,300],[6,500],[9,700],[12,1500],[15,1500]];
function evoDateOK(d){if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;const t=new Date(d+'T12:00:00');return !isNaN(t)&&day(t)===d}
function evoNormalize(target=state){const e=target.evolution;if(!e||!['male','female'].includes(e.gender))target.evolution=null;else target.evolution={gender:e.gender}}
function evoLevel(x){return Math.min(99,Math.floor(x/100))}
function evoStage(l){return l===99?99:Math.floor(l/10)*10}
function evoType(e){if(e.category===defaults[2])return 'mobility';if(e.fields.includes('kg'))return 'strength';if(e.fields.includes('sec'))return 'timed';return 'strength'}
function evoCompatible(a,b){return a.id===b.id&&a.category===b.category&&a.sides===b.sides&&JSON.stringify([...a.fields].sort())===JSON.stringify([...b.fields].sort())}
function evoBetter(e,prev){if(evoType(e)==='mobility')return false;const sides=e.sides?['L','R']:[''];const a=e.sets.filter(s=>valid(e,s)),b=prev.flatMap(p=>p.sets.filter(s=>valid(p,s)));if(!a.length||!b.length)return false;return sides.some(side=>{if(e.fields.includes('kg')){const secondary=e.fields.includes('reps')?'reps':e.fields.includes('sec')?'sec':null;return a.some(s=>{const kg=+s['kg'+side],v=secondary?+s[secondary+side]:1;return b.some(p=>kg>=+p['kg'+side]&&v>=(secondary?+p[secondary+side]:1))&&!b.some(p=>+p['kg'+side]>=kg&&(secondary?+p[secondary+side]:1)>=v)})}const f=e.fields.includes('sec')?'sec':'reps';return Math.max(...a.map(s=>+s[f+side]))>Math.max(...b.map(s=>+s[f+side]))})}
function evoCompute(workouts,profile,today=day()){
 const seasons={},prior=new Map();if(!profile)return seasons;
 const grouped=new Map();for(const w of workouts){if(!evoDateOK(w.date)||w.date>today)continue;if(!grouped.has(w.date))grouped.set(w.date,[]);grouped.get(w.date).push(w)}
 for(const [date,ws] of [...grouped].sort((a,b)=>a[0].localeCompare(b[0]))){const items=ws.flatMap(w=>w.items),eligible=items;let counts={strength:0,timed:0,mobility:0},progress=false;for(const e of eligible){const n=e.sets.filter(s=>valid(e,s)).length;if(!n)continue;counts[evoType(e)]+=n;const prev=prior.get(e.id)?.filter(p=>evoCompatible(e,p))||[];if(prev.length&&evoBetter(e,prev))progress=true}
 const sets=Object.values(counts).reduce((a,b)=>a+b,0);if(sets>=4){const month=date.slice(0,7),s=seasons[month]??={xp:0,days:0,entries:[]};s.days++;const parts=[['有效訓練',300]];if(counts.strength>=3)parts.push(['重量／自由訓練',100]);if(counts.timed>=2)parts.push(['計時訓練',100]);if(counts.mobility>=2)parts.push(['關節活動度',100]);if(progress)parts.push(['個人進步',100]);const daily=Math.min(600,parts.reduce((a,p)=>a+p[1],0)),bonus=evoMilestones.find(m=>m[0]===s.days)?.[1]||0;s.xp+=daily+bonus;s.entries.push({date,daily,bonus,parts});}
 const ids=new Set(items.filter(e=>e.sets.some(s=>valid(e,s))).map(e=>e.id));for(const id of ids)prior.set(id,items.filter(e=>e.id===id&&e.sets.some(s=>valid(e,s))));
 }return seasons;
}
function evoCurrent(){return evoCompute(state.workouts,state.evolution)[day().slice(0,7)]||{xp:0,days:0,entries:[]}}
function evoActivate(gender){if(!['male','female'].includes(gender))return;if(state.evolution)state.evolution.gender=gender;else state.evolution={gender};save();render()}
function evoFigure(l,g){const s=evoStage(l),p=s/99,wide=13+23*p,arm=3+13*p,leg=3+13*p;return `<svg class="evoFigure" viewBox="0 0 220 240" role="img" aria-label="LV.${l} 火柴人"><ellipse cx="110" cy="221" rx="${20+20*p}" ry="4" fill="currentColor" opacity=".12"/>${l===99?'<circle cx="110" cy="120" r="99" fill="none" stroke="#bc974c" stroke-dasharray="4 6"/><path d="M97 8l7 7 6-11 6 11 7-7-3 17h-20z" fill="#bc974c"/>':''}<g stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="110" cy="43" r="15" stroke-width="3"/>${g==='female'?'<path d="M95 41Q80 35 86 57L80 73Q98 68 96 49" stroke-width="3"/>':''}${s===0?'<path d="M110 58V133M110 75L72 117M110 75L148 117M110 133L84 211M110 133L136 211" stroke-width="3"/>':`<path d="M100 60Q${110-wide} 65 ${110-wide} 80L98 134H122L${110+wide} 80Q${110+wide} 65 120 60Z" fill="currentColor" fill-opacity="${.04+p*.13}" stroke-width="2.5"/><path d="M${110-wide} 80L${85-wide*.4} 112L${75-wide*.4} 140M${110+wide} 80L${135+wide*.4} 112L${145+wide*.4} 140" stroke-width="${arm}"/><path d="M101 135L91 174L84 211M119 135L129 174L136 211" stroke-width="${leg}"/>${s>=30?'<path d="M91 83Q101 91 110 83Q119 91 129 83" stroke-width="1.6"/>':''}${s>=50?'<path d="M110 91V127M100 101H105M115 101H120M100 111H105M115 111H120" stroke-width="1.6"/>':''}${s>=80?'<path d="M101 121H105M115 121H119" stroke-width="1.6"/>':''}`}</g></svg>`}
let evoMonth='',historyMonth='';
function evoMonths(today=day()){return [...new Set([today.slice(0,7),...state.workouts.filter(w=>evoDateOK(w.date)&&w.date<=today).map(w=>w.date.slice(0,7))])].sort().reverse()}
function evoSelectMonth(m){evoMonth=m;render()}
function evoOpenHistory(m){historyMonth=m;filter='';go('history')}
function evoRules(){return `<div class="card"><details open><summary><b>經驗值得分方式</b></summary><p>每 100 XP 升 1 等，最高 LV.99（9,900 XP）。每月重新計算。</p><p>每日合計至少 4 組有效紀錄：+300 XP</p><p>重量／自由訓練至少 3 組：+100 XP</p><p>計時訓練至少 2 組：+100 XP</p><p>關節活動度至少 2 組：+100 XP</p><p>相同動作與前次有效紀錄相比有進步：+100 XP（每日一次）</p><small>重量與次數（或秒數）至少一項提升且不降低另一項，且未被前次組數表現超越；計時比較單次最長秒數，自由次數動作比較最高次數。活動度不判定進步。相同日期合併，每日最多 600 XP，里程碑另計。未滿 4 組為 0 XP；未來日期不計入。</small><p>里程碑：${evoMilestones.map(([d,x])=>`${d} 天 +${fmt(x)} XP`).join('、')}</p></details></div>`}
function evoDailyDetails(ws,s){const scored=new Map(s.entries.map(e=>[e.date,e]));return [...new Set(ws.map(w=>w.date))].sort().reverse().map(date=>{const list=ws.filter(w=>w.date===date),e=scored.get(date),counts={strength:0,timed:0,mobility:0};for(const w of list)for(const item of w.items)counts[evoType(item)]+=item.sets.filter(x=>valid(item,x)).length;const n=Object.values(counts).reduce((a,b)=>a+b,0),raw=e?e.parts.reduce((a,p)=>a+p[1],0):0;return `<details><summary>${esc(date)}　+${fmt(e?e.daily+e.bonus:0)} XP · ${n} 組</summary><p>重量／自由 ${counts.strength} 組 · 計時 ${counts.timed} 組 · 活動度 ${counts.mobility} 組</p>${list.map(w=>`<p>${esc(w.name)} · ${summary(w)}</p>`).join('')}${e?e.parts.map(([name,x])=>`<p>${esc(name)} +${x} XP</p>`).join('')+`<p>每日小計 ${e.daily} XP${raw>e.daily?'（上限扣除 '+(raw-e.daily)+' XP）':''}</p>${e.bonus?`<p>里程碑 +${e.bonus} XP</p>`:''}<b>合計 ${e.daily+e.bonus} XP</b>`:'<p>未達每日 4 組有效紀錄，未獲得 XP。</p>'}</details>`}).join('')||'<p>此月尚無訓練紀錄</p>'}
function evolution(){const p=state.evolution;if(!p)return `<h2>角色養成</h2><div class="card evoCenter"><h3>從火柴人開始</h3>${evoFigure(0,'male')}<p>選擇角色後，自動依訓練日期計算既有及補登紀錄；未來日期不計入。</p><div class="grid">${btn('男性角色',"evoActivate('male')",'primary')}${btn('女性角色',"evoActivate('female')",'primary')}</div></div>${evoRules()}`;const seasons=evoCompute(state.workouts,p),today=day(),current=today.slice(0,7),months=evoMonths(today),month=/^\d{4}-\d{2}$/.test(evoMonth)&&evoMonth<=current?evoMonth:current,s=seasons[month]||{xp:0,days:0,entries:[]},l=evoLevel(s.xp),next=evoMilestones.find(m=>m[0]>s.days),ws=state.workouts.filter(w=>evoDateOK(w.date)&&w.date<=today&&w.date.slice(0,7)===month),st=stats({items:ws.flatMap(w=>w.items)});return `<h2>角色養成</h2><label>查看賽季月份<select data-act-change="evoSelectMonth(this.value)">${[...new Set([...months,month])].sort().reverse().map(m=>`<option value="${m}" ${m===month?'selected':''}>${m}${m===current?'（本月）':''}</option>`).join('')}</select></label><div class="card evoCenter"><small>${month} 賽季${month===current?'':' · 歷史回顧'}</small><div class="evoLevel">LV. ${String(l).padStart(2,'0')}</div>${evoFigure(l,p.gender)}<b>${l===99?'完全進化':'下一次外觀進化：LV.'+(evoStage(l)===90?99:evoStage(l)+10)}</b><div class="evoBar"><i style="width:${l===99?100:s.xp%100}%"></i></div><small>${l===99?'MAX LEVEL':s.xp%100+' / 100 XP'} · 累積 ${fmt(s.xp)} XP</small><p>有效訓練 ${s.days} 天</p><div class="grid">${btn('男性角色',"evoActivate('male')",p.gender==='male'?'primary':'')}${btn('女性角色',"evoActivate('female')",p.gender==='female'?'primary':'')}</div></div><div class="card"><h3>月份運動紀錄</h3><p>${ws.length} 次訓練 · ${new Set(ws.map(w=>w.date)).size} 個訓練日 · ${s.days} 個有效 XP 日</p><p>${st.sets} 組 · ${fmt(st.volume)} kg · ${fmt(st.reps)} 次 · ${fmt(st.sec)} 秒</p>${btn('查看此月完整訓練紀錄',`evoOpenHistory('${month}')`,'full')}</div><div class="card"><h3>訓練里程碑</h3>${evoMilestones.map(([d,x])=>`<p>${s.days>=d?'✓':'○'} 第 ${d} 天　+${x} XP</p>`).join('')}<small>${next?'下一里程碑尚需 '+(next[0]-s.days)+' 天':'所有里程碑已達成'}</small></div>${evoRules()}<div class="card"><h3>${month} 經驗值明細</h3><p>每日獎勵 ${fmt(s.entries.reduce((a,e)=>a+e.daily,0))} XP ＋ 里程碑 ${fmt(s.entries.reduce((a,e)=>a+e.bonus,0))} XP</p>${evoDailyDetails(ws,s)}</div>${evoCollectionSummary(months,seasons,month)}`}
// Annual collection is a separate view; XP rules and stored data are unchanged.
let evoYear='';
function evoCollectionData(today=day()){const current=today.slice(0,7),months=evoMonths(today),seasons=evoCompute(state.workouts,state.evolution,today),recorded=new Set(state.workouts.filter(w=>evoDateOK(w.date)&&w.date<=today).map(w=>w.date.slice(0,7)));return {current,months,seasons,recorded,years:[...new Set(months.map(m=>m.slice(0,4)))].sort().reverse()}}
function evoCollectionSummary(months,seasons,month){const data=evoCollectionData(),count=Object.values(seasons).filter(s=>s.xp>=9900).length;return `<div class="card"><h3>賽季收藏</h3><p>🏆 ${count} 座獎盃 · ${data.recorded.size} 個訓練賽季</p><div class="evoRecent">${months.slice(0,3).map(m=>{const v=seasons[m]||{xp:0,days:0};return `<button class="evoMonthTile ${m===month?'active':''}" data-act-click="evoSelectMonth('${m}');window.scrollTo(0,0)"><small>${m}</small><span>${v.xp>=9900?'🏆':data.recorded.has(m)?'◉':'○'}</span><b>LV.${evoLevel(v.xp)}</b></button>`}).join('')}</div>${btn('查看完整年度收藏 ＞','evoOpenCollection()','full primary')}<small>獎盃依有效紀錄重算；刪除或修改紀錄可能改變結果。</small></div>`}
function evoOpenCollection(){evoYear=(evoMonth||day().slice(0,7)).slice(0,4);go('collection')}
function evoChangeYear(y){if(!/^\d{4}$/.test(y))return;evoYear=y;render();window.scrollTo(0,0)}
function evoViewCollectedMonth(m){evoMonth=m;go('evolution')}
function collection(){const data=evoCollectionData(),{current,seasons,recorded,years}=data;const newest=current.slice(0,4),oldest=years[years.length-1];let year=/^\d{4}$/.test(evoYear)&&evoYear>=oldest&&evoYear<=newest?evoYear:newest;const yearOptions=Array.from({length:+newest-+oldest+1},(_,i)=>String(+newest-i).padStart(4,'0'));const total=Object.values(seasons).filter(s=>s.xp>=9900).length;const slots=Array.from({length:12},(_,i)=>{const m=year+'-'+String(i+1).padStart(2,'0'),s=seasons[m]||{xp:0,days:0},has=recorded.has(m),future=m>current;return {m,s,has,future,i}});const trophies=slots.filter(t=>t.s.xp>=9900).length;return `<h2>年度賽季收藏</h2>${btn('‹ 返回角色',"go('evolution')",'full')}<div class="grid"><div class="card"><small>歷年滿等獎盃</small><div class="stat">${total} 座</div></div><div class="card"><small>累積訓練賽季</small><div class="stat">${recorded.size} 個月</div></div></div><div class="card"><div class="row spread"><button aria-label="上一年" ${year===oldest?'disabled':''} data-act-click="evoChangeYear('${String(+year-1).padStart(4,'0')}')">‹</button><label class="grow">年份<select data-act-change="evoChangeYear(this.value)">${yearOptions.map(y=>`<option value="${y}" ${y===year?'selected':''}>${y} 年度</option>`).join('')}</select></label><button aria-label="下一年" ${year===newest?'disabled':''} data-act-click="evoChangeYear('${String(+year+1).padStart(4,'0')}')">›</button></div><p>年度獎盃 ${trophies} / 12</p><div class="evoBar"><i style="width:${trophies/12*100}%"></i></div><div class="evoAnnual">${slots.map(t=>`<button class="evoMonthTile ${t.s.xp>=9900?'evoGold':t.has?'evoMedal':'evoEmpty'}" ${t.future?'disabled':''} data-act-click="evoViewCollectedMonth('${t.m}')" aria-label="${t.m} ${t.future?'尚未開始':t.has?'LV.'+evoLevel(t.s.xp):'無訓練紀錄'}"><small>${t.i+1} 月${t.m===current?' · 本月':''}</small><span>${t.s.xp>=9900?'🏆':t.has?'◉':'○'}</span><b>${t.has||t.m===current?'LV.'+evoLevel(t.s.xp):'—'}</b><small>${t.future?'尚未開始':t.has?t.s.days+' 有效天':'無紀錄'}</small></button>`).join('')}</div><p><small>🏆 滿等　◉ 有訓練　○ 無紀錄</small></p></div><small>點擊月份查看角色、訓練統計與 XP 明細。獎盃依有效訓練紀錄重算。</small>`}

function evoReward(before,after){if(!state.evolution||after.xp<=before.xp)return;const a=evoLevel(before.xp),b=evoLevel(after.xp),evolved=evoStage(a)!==evoStage(b);modal(`<div class="evoCenter evoReward ${evolved?'evoTransform':''}"><small>訓練獎勵</small><h2>+${after.xp-before.xp} XP</h2><b>${b===99&&a<99?'完全進化！':evolved?'角色進化！':b>a?'LEVEL UP!':'經驗值增加'}</b><p>LV.${a} → LV.${b}</p>${evolved?`<div class="evoBefore">${evoFigure(a,state.evolution.gender)}</div>`:''}<div class="evoAfter">${evoFigure(b,state.evolution.gender)}</div>${btn('完成','closeModal()','primary full')}</div>`)}



function editWorkoutFields(i){
 const e=state.draft.items[i];if(!e)return;
 const exists=state.exercises.some(x=>x.id===e.id);
 modal(`<h3>編輯紀錄欄位</h3><p><b>${esc(e.name)}</b></p><p class="muted">可依本次訓練需要自由搭配，至少選擇一個欄位。</p><div id="workoutFieldChoices" class="workoutFieldChoices">${Object.entries(fields).map(([k,v])=>`<label><input type="checkbox" id="wf${k}" ${e.fields.includes(k)?'checked':''} data-act-change="validateWorkoutFields()"> ${v}</label>`).join('')}</div><small id="workoutFieldError" class="errorText"></small><label><input type="checkbox" id="syncWorkoutFields" ${exists?'':'disabled'}> 同步更新動作資料庫（供下次新增動作使用）</label><small class="muted">${exists?'未勾選時只修改本次訓練。既有課表與歷史紀錄不變。':'此動作已不在資料庫，只能修改本次訓練。'}</small><div class="row" style="margin-top:16px">${btn('取消','closeModal()')}${btn('儲存欄位',`commitWorkoutFields(${i})`,'primary grow')}</div>`);
}
function validateWorkoutFields(){const ok=Object.keys(fields).some(k=>$('wf'+k).checked);$('workoutFieldChoices').classList.toggle('invalid',!ok);$('workoutFieldError').textContent=ok?'':'請至少選擇一個紀錄欄位';return ok}
function commitWorkoutFields(i){
 const e=state.draft.items[i];if(!e||!validateWorkoutFields())return;
 const chosen=Object.keys(fields).filter(k=>$('wf'+k).checked), next=[...e.fields.filter(k=>chosen.includes(k)),...chosen.filter(k=>!e.fields.includes(k))], removed=keys(e).filter(k=>!next.includes(k.replace(/[LR]$/,'')));
 const hasValues=e.sets.some(s=>removed.some(k=>s[k]!=null&&String(s[k]).trim()!==''));
 if(hasValues&&!confirm('取消選取的欄位已填有數值，儲存後將從本次訓練移除這些數值，其他欄位及組數會保留。確定儲存？'))return;
 const changed=next.length!==e.fields.length||next.some(k=>!e.fields.includes(k));
 if(changed){e.fields=next.slice();e.sets=e.sets.map(s=>({...suggested(e,s),done:false}));}
 if($('syncWorkoutFields').checked){const base=state.exercises.find(x=>x.id===e.id);if(base)base.fields=[...base.fields.filter(k=>next.includes(k)),...next.filter(k=>!base.fields.includes(k))]}
 save();closeModal();render();
}
function insertWorkoutNames(){
 const w=state.draft;if(!w?.items.length){$('noteStatus').textContent='請先新增動作';return}
 const note=String(w.note||''), lines=note.split(/\r?\n/);
 const seen=new Set();const names=w.items.map(e=>e.name).filter(n=>!seen.has(n)&&(seen.add(n),true)).filter(n=>!lines.some(line=>line.trimStart().startsWith(n+'：')||line.trimStart().startsWith(n+':')));
 if(!names.length){$('noteStatus').textContent='所有動作名稱已帶入';return}
 w.note=note+(note.trim()?'\n\n':'')+names.map(n=>n+'：\n').join('\n');
 $('workoutNote').value=w.note;$('noteStatus').textContent='已帶入 '+names.length+' 個動作名稱，原備註保留';save();
}
let timerAudioContext=null;
async function unlockTimerAudio(){
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;if(!timerAudioContext||timerAudioContext.state==='closed')timerAudioContext=new Audio();if(timerAudioContext.state!=='running')await timerAudioContext.resume();return timerAudioContext.state==='running'}catch{return false}
}
function playTimerChime(force=false){
 if(!force&&state.timerSound===false)return false;
 const ac=timerAudioContext;if(!ac||ac.state!=='running')return false;
 try{[660,660,880].forEach((hz,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+.04+i*.24;o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.22,t+.025);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+.2);o.onended=()=>{o.disconnect();g.disconnect()}});return true}catch{return false}
}
async function testTimerChime(){const ok=await unlockTimerAudio();const played=ok&&playTimerChime(true);if($('soundStatus'))$('soundStatus').textContent=played?'已播放三聲提示音':'此瀏覽器未允許音訊播放，請確認音量與瀏覽器設定。'}

function dragHandle(i){return `<button class="dragHandle" data-act-pointerdown="startSort(event)" data-drag-index="${i}" aria-label="拖曳調整第 ${i+1} 個動作順序" title="按住拖曳調整順序">⠿</button>`}
let reorderDraft=null,reorderTarget='workout';
function openPlanReorder(){if(!editingPlan?.items.length)return alert('請先新增動作');reorderTarget='plan';reorderDraft=editingPlan.items.slice();showReorderDialog()}
function reorderRows(){return reorderDraft.map((e,i)=>`<div class="reorderRow" data-sort-index="${i}">${dragHandle(i)}<span class="reorderIndex">${i+1}</span><div class="grow"><b>${esc(e.name)}</b><small>${esc(e.category)} · ${esc(e.muscle)} · ${e.sets.length} 組</small></div><div class="row reorderArrows"><button aria-label="上移" data-act-click="moveReorder(${i},-1)" ${i===0?'disabled':''}>↑</button><button aria-label="下移" data-act-click="moveReorder(${i},1)" ${i===reorderDraft.length-1?'disabled':''}>↓</button></div></div>`).join('')}
function openReorder(){if(!state.draft.items.length)return alert('請先新增動作');reorderTarget='workout';reorderDraft=state.draft.items.slice();showReorderDialog()}
function showReorderDialog(){modal(`<h3>調整動作順序</h3><p class="muted">按住左側拖曳把手，上下滑動；也可點選箭頭。</p><div id="reorderList">${reorderRows()}</div><div class="row reorderFooter">${btn('取消','closeModal()')}${btn('完成排序','commitReorder()','primary grow')}</div>`)}
function moveReorder(i,d){const j=i+d;if(j<0||j>=reorderDraft.length)return;const [e]=reorderDraft.splice(i,1);reorderDraft.splice(j,0,e);$('reorderList').innerHTML=reorderRows()}
function commitReorder(){if(reorderTarget==='plan'){if(editingPlan)editingPlan.items=reorderDraft.slice();closeModal();render();return}state.draft.items=reorderDraft.slice();save();closeModal();trainFilter='';viewMode='order';render()}
let dragging=null;
function startSort(ev,handle=ev.currentTarget){
if(!handle?.matches('[data-drag-index]')||ev.button!==0||dragging)return;
 const inDialog=!!handle.closest('#reorderList'), container=inDialog?$('reorderList'):$('app'), row=handle.closest('[data-sort-index]');
 if(!inDialog&&(page!=='train'||viewMode!=='order'||trainFilter))return;
 ev.preventDefault();
 const up=e=>endSort(e),cancel=e=>endSort(e,true);
 dragging={handle,container,row,inDialog,from:+handle.dataset.dragIndex,to:+handle.dataset.dragIndex,pointer:ev.pointerId,y:ev.clientY,initialY:ev.clientY,active:false,frame:0,up,cancel};
 handle.addEventListener('pointermove',moveSort,{passive:false});handle.addEventListener('pointerup',up);handle.addEventListener('pointercancel',cancel);handle.addEventListener('lostpointercapture',cancel);
 try{handle.setPointerCapture(ev.pointerId)}catch{endSort(ev,true)}
}
function locateDrop(){
 const d=dragging;if(!d||!d.active)return;const rows=[...d.container.querySelectorAll('[data-sort-index]')];
 const y=d.y;let target=rows.find(r=>{const b=r.getBoundingClientRect();return y>=b.top&&y<=b.bottom});
 if(!target){target=rows.reduce((best,r)=>Math.abs(r.getBoundingClientRect().top-y)<Math.abs(best.getBoundingClientRect().top-y)?r:best,rows[0])}
 if(!target)return;d.to=+target.dataset.sortIndex;
 rows.forEach(r=>{r.classList.toggle('sortSource',r===d.row);r.classList.toggle('sortBefore',r===target&&d.to<d.from);r.classList.toggle('sortAfter',r===target&&d.to>d.from)});
}
function sortScroll(){
 const d=dragging;if(!d||!d.active)return;
 const scroll=d.inDialog?$('modal'):null;
 const bounds=scroll?scroll.getBoundingClientRect():{top:0,bottom:window.innerHeight-120};
 let delta=d.y<bounds.top+55?-10:d.y>bounds.bottom-55?10:0;
 if(delta){if(scroll)scroll.scrollTop+=delta;else window.scrollBy(0,delta);locateDrop()}
 d.frame=requestAnimationFrame(sortScroll);
}
function moveSort(ev){const d=dragging;if(!d||ev.pointerId!==d.pointer)return;ev.preventDefault();d.y=ev.clientY;if(!d.active&&Math.abs(d.y-d.initialY)>5){d.active=true;d.frame=requestAnimationFrame(sortScroll)}locateDrop()}
function endSort(ev,cancel=false){const d=dragging;if(!d||ev.pointerId!==d.pointer)return;dragging=null;cancelAnimationFrame(d.frame);if(d.handle){d.handle.removeEventListener('pointermove',moveSort);d.handle.removeEventListener('pointerup',d.up);d.handle.removeEventListener('pointercancel',d.cancel);d.handle.removeEventListener('lostpointercapture',d.cancel);try{if(d.handle.hasPointerCapture(d.pointer))d.handle.releasePointerCapture(d.pointer)}catch{}}d.container.querySelectorAll('[data-sort-index]').forEach(r=>r.classList.remove('sortSource','sortBefore','sortAfter'));if(cancel||!d.active||d.to===d.from)return;const list=d.inDialog?reorderDraft:state.draft.items;const [e]=list.splice(d.from,1);list.splice(d.to,0,e);if(d.inDialog)$('reorderList').innerHTML=reorderRows();else{save();render()}}


$('modal').addEventListener('close',()=>{if(timerInterval)clearInterval(timerInterval);timerInterval=null;timer=null});


const dailyQuotes = ["今天的堅持，會慢慢累積成力量。", "今天的堅持，比一時的熱情更可靠。", "今天的堅持，讓未來多一分選擇。", "今天的堅持，值得自己肯定。", "今天的堅持，不需要別人的掌聲。", "今天的堅持，讓目標更接近一步。", "今天的堅持，是給自己的長期投資。", "今天的堅持，讓生活更有方向。", "每一次出發，會慢慢累積成力量。", "每一次出發，比一時的熱情更可靠。", "每一次出發，讓未來多一分選擇。", "每一次出發，值得自己肯定。", "每一次出發，不需要別人的掌聲。", "每一次出發，讓目標更接近一步。", "每一次出發，是給自己的長期投資。", "每一次出發，讓生活更有方向。", "規律的練習，會慢慢累積成力量。", "規律的練習，比一時的熱情更可靠。", "規律的練習，讓未來多一分選擇。", "規律的練習，值得自己肯定。", "規律的練習，不需要別人的掌聲。", "規律的練習，讓目標更接近一步。", "規律的練習，是給自己的長期投資。", "規律的練習，讓生活更有方向。", "平凡的努力，會慢慢累積成力量。", "平凡的努力，比一時的熱情更可靠。", "平凡的努力，讓未來多一分選擇。", "平凡的努力，值得自己肯定。", "平凡的努力，不需要別人的掌聲。", "平凡的努力，讓目標更接近一步。", "平凡的努力，是給自己的長期投資。", "平凡的努力，讓生活更有方向。", "踏實的行動，會慢慢累積成力量。", "踏實的行動，比一時的熱情更可靠。", "踏實的行動，讓未來多一分選擇。", "踏實的行動，值得自己肯定。", "踏實的行動，不需要別人的掌聲。", "踏實的行動，讓目標更接近一步。", "踏實的行動，是給自己的長期投資。", "踏實的行動，讓生活更有方向。", "專注的片刻，會慢慢累積成力量。", "專注的片刻，比一時的熱情更可靠。", "專注的片刻，讓未來多一分選擇。", "專注的片刻，值得自己肯定。", "專注的片刻，不需要別人的掌聲。", "專注的片刻，讓目標更接近一步。", "專注的片刻，是給自己的長期投資。", "專注的片刻，讓生活更有方向。", "守住的承諾，會慢慢累積成力量。", "守住的承諾，比一時的熱情更可靠。", "守住的承諾，讓未來多一分選擇。", "守住的承諾，值得自己肯定。", "守住的承諾，不需要別人的掌聲。", "守住的承諾，讓目標更接近一步。", "守住的承諾，是給自己的長期投資。", "守住的承諾，讓生活更有方向。", "小小的習慣，會慢慢累積成力量。", "小小的習慣，比一時的熱情更可靠。", "小小的習慣，讓未來多一分選擇。", "小小的習慣，值得自己肯定。", "小小的習慣，不需要別人的掌聲。", "小小的習慣，讓目標更接近一步。", "小小的習慣，是給自己的長期投資。", "小小的習慣，讓生活更有方向。", "自己的節奏，會慢慢累積成力量。", "自己的節奏，比一時的熱情更可靠。", "自己的節奏，讓未來多一分選擇。", "自己的節奏，值得自己肯定。", "自己的節奏，不需要別人的掌聲。", "自己的節奏，讓目標更接近一步。", "自己的節奏，是給自己的長期投資。", "自己的節奏，讓生活更有方向。", "願意開始的勇氣，會慢慢累積成力量。", "願意開始的勇氣，比一時的熱情更可靠。", "願意開始的勇氣，讓未來多一分選擇。", "願意開始的勇氣，值得自己肯定。", "願意開始的勇氣，不需要別人的掌聲。", "願意開始的勇氣，讓目標更接近一步。", "願意開始的勇氣，是給自己的長期投資。", "願意開始的勇氣，讓生活更有方向。", "照顧身體，是對自己的一份善意。", "照顧身體，也是長久前進的基礎。", "照顧身體，比追求短期成果更重要。", "照顧身體，不必等到明天才開始。", "照顧身體，值得放進每天的計畫。", "照顧身體，讓日常多一點活力。", "照顧身體，不需要用成績來證明。", "照顧身體，是值得培養的習慣。", "適度活動，是對自己的一份善意。", "適度活動，也是長久前進的基礎。", "適度活動，比追求短期成果更重要。", "適度活動，不必等到明天才開始。", "適度活動，值得放進每天的計畫。", "適度活動，讓日常多一點活力。", "適度活動，不需要用成績來證明。", "適度活動，是值得培養的習慣。", "留時間給睡眠，是對自己的一份善意。", "留時間給睡眠，也是長久前進的基礎。", "留時間給睡眠，比追求短期成果更重要。", "留時間給睡眠，不必等到明天才開始。", "留時間給睡眠，值得放進每天的計畫。", "留時間給睡眠，讓日常多一點活力。", "留時間給睡眠，不需要用成績來證明。", "留時間給睡眠，是值得培養的習慣。", "認真安排休息，是對自己的一份善意。", "認真安排休息，也是長久前進的基礎。", "認真安排休息，比追求短期成果更重要。", "認真安排休息，不必等到明天才開始。", "認真安排休息，值得放進每天的計畫。", "認真安排休息，讓日常多一點活力。", "認真安排休息，不需要用成績來證明。", "認真安排休息，是值得培養的習慣。", "感受身體的訊號，是對自己的一份善意。", "感受身體的訊號，也是長久前進的基礎。", "感受身體的訊號，比追求短期成果更重要。", "感受身體的訊號，不必等到明天才開始。", "感受身體的訊號，值得放進每天的計畫。", "感受身體的訊號，讓日常多一點活力。", "感受身體的訊號，不需要用成績來證明。", "感受身體的訊號，是值得培養的習慣。", "保持均衡的生活，是對自己的一份善意。", "保持均衡的生活，也是長久前進的基礎。", "保持均衡的生活，比追求短期成果更重要。", "保持均衡的生活，不必等到明天才開始。", "保持均衡的生活，值得放進每天的計畫。", "保持均衡的生活，讓日常多一點活力。", "保持均衡的生活，不需要用成績來證明。", "保持均衡的生活，是值得培養的習慣。", "享受運動的過程，是對自己的一份善意。", "享受運動的過程，也是長久前進的基礎。", "享受運動的過程，比追求短期成果更重要。", "享受運動的過程，不必等到明天才開始。", "享受運動的過程，值得放進每天的計畫。", "享受運動的過程，讓日常多一點活力。", "享受運動的過程，不需要用成績來證明。", "享受運動的過程，是值得培養的習慣。", "選擇適合自己的強度，是對自己的一份善意。", "選擇適合自己的強度，也是長久前進的基礎。", "選擇適合自己的強度，比追求短期成果更重要。", "選擇適合自己的強度，不必等到明天才開始。", "選擇適合自己的強度，值得放進每天的計畫。", "選擇適合自己的強度，讓日常多一點活力。", "選擇適合自己的強度，不需要用成績來證明。", "選擇適合自己的強度，是值得培養的習慣。", "讓身體有恢復的空間，是對自己的一份善意。", "讓身體有恢復的空間，也是長久前進的基礎。", "讓身體有恢復的空間，比追求短期成果更重要。", "讓身體有恢復的空間，不必等到明天才開始。", "讓身體有恢復的空間，值得放進每天的計畫。", "讓身體有恢復的空間，讓日常多一點活力。", "讓身體有恢復的空間，不需要用成績來證明。", "讓身體有恢復的空間，是值得培養的習慣。", "把健康放在心上，是對自己的一份善意。", "把健康放在心上，也是長久前進的基礎。", "把健康放在心上，比追求短期成果更重要。", "把健康放在心上，不必等到明天才開始。", "把健康放在心上，值得放進每天的計畫。", "把健康放在心上，讓日常多一點活力。", "把健康放在心上，不需要用成績來證明。", "把健康放在心上，是值得培養的習慣。", "每一點進步，都有自己的意義。", "每一點進步，都是成長的一部分。", "每一點進步，都值得被記住。", "每一點進步，都讓你更了解自己。", "每一點進步，都不必和別人比較。", "每一點進步，都能成為下一步的起點。", "每一點進步，都值得給自己一點鼓勵。", "每一點進步，都提醒你前進不只一種方式。", "每一次嘗試，都有自己的意義。", "每一次嘗試，都是成長的一部分。", "每一次嘗試，都值得被記住。", "每一次嘗試，都讓你更了解自己。", "每一次嘗試，都不必和別人比較。", "每一次嘗試，都能成為下一步的起點。", "每一次嘗試，都值得給自己一點鼓勵。", "每一次嘗試，都提醒你前進不只一種方式。", "每一段練習，都有自己的意義。", "每一段練習，都是成長的一部分。", "每一段練習，都值得被記住。", "每一段練習，都讓你更了解自己。", "每一段練習，都不必和別人比較。", "每一段練習，都能成為下一步的起點。", "每一段練習，都值得給自己一點鼓勵。", "每一段練習，都提醒你前進不只一種方式。", "每一個小目標，都有自己的意義。", "每一個小目標，都是成長的一部分。", "每一個小目標，都值得被記住。", "每一個小目標，都讓你更了解自己。", "每一個小目標，都不必和別人比較。", "每一個小目標，都能成為下一步的起點。", "每一個小目標，都值得給自己一點鼓勵。", "每一個小目標，都提醒你前進不只一種方式。", "每一次重新開始，都有自己的意義。", "每一次重新開始，都是成長的一部分。", "每一次重新開始，都值得被記住。", "每一次重新開始，都讓你更了解自己。", "每一次重新開始，都不必和別人比較。", "每一次重新開始，都能成為下一步的起點。", "每一次重新開始，都值得給自己一點鼓勵。", "每一次重新開始，都提醒你前進不只一種方式。", "每一筆訓練紀錄，都有自己的意義。", "每一筆訓練紀錄，都是成長的一部分。", "每一筆訓練紀錄，都值得被記住。", "每一筆訓練紀錄，都讓你更了解自己。", "每一筆訓練紀錄，都不必和別人比較。", "每一筆訓練紀錄，都能成為下一步的起點。", "每一筆訓練紀錄，都值得給自己一點鼓勵。", "每一筆訓練紀錄，都提醒你前進不只一種方式。", "每一個穩健的動作，都有自己的意義。", "每一個穩健的動作，都是成長的一部分。", "每一個穩健的動作，都值得被記住。", "每一個穩健的動作，都讓你更了解自己。", "每一個穩健的動作，都不必和別人比較。", "每一個穩健的動作，都能成為下一步的起點。", "每一個穩健的動作，都值得給自己一點鼓勵。", "每一個穩健的動作，都提醒你前進不只一種方式。", "每一回耐心的練習，都有自己的意義。", "每一回耐心的練習，都是成長的一部分。", "每一回耐心的練習，都值得被記住。", "每一回耐心的練習，都讓你更了解自己。", "每一回耐心的練習，都不必和別人比較。", "每一回耐心的練習，都能成為下一步的起點。", "每一回耐心的練習，都值得給自己一點鼓勵。", "每一回耐心的練習，都提醒你前進不只一種方式。", "每一次調整，都有自己的意義。", "每一次調整，都是成長的一部分。", "每一次調整，都值得被記住。", "每一次調整，都讓你更了解自己。", "每一次調整，都不必和別人比較。", "每一次調整，都能成為下一步的起點。", "每一次調整，都值得給自己一點鼓勵。", "每一次調整，都提醒你前進不只一種方式。", "每一個踏實的步伐，都有自己的意義。", "每一個踏實的步伐，都是成長的一部分。", "每一個踏實的步伐，都值得被記住。", "每一個踏實的步伐，都讓你更了解自己。", "每一個踏實的步伐，都不必和別人比較。", "每一個踏實的步伐，都能成為下一步的起點。", "每一個踏實的步伐，都值得給自己一點鼓勵。", "每一個踏實的步伐，都提醒你前進不只一種方式。", "即使今天很忙，也可以按照自己的節奏前進。", "即使今天很忙，也不必否定之前的努力。", "即使今天很忙，也值得肯定自己的付出。", "即使今天很忙，也可以從適合的小步開始。", "即使今天很忙，也能選擇善待自己。", "即使今天很忙，也不必急著證明什麼。", "即使今天很忙，也可以為明天留下空間。", "即使今天很忙，也別忘了長期的方向。", "即使進度不如預期，也可以按照自己的節奏前進。", "即使進度不如預期，也不必否定之前的努力。", "即使進度不如預期，也值得肯定自己的付出。", "即使進度不如預期，也可以從適合的小步開始。", "即使進度不如預期，也能選擇善待自己。", "即使進度不如預期，也不必急著證明什麼。", "即使進度不如預期，也可以為明天留下空間。", "即使進度不如預期，也別忘了長期的方向。", "即使動力不如昨天，也可以按照自己的節奏前進。", "即使動力不如昨天，也不必否定之前的努力。", "即使動力不如昨天，也值得肯定自己的付出。", "即使動力不如昨天，也可以從適合的小步開始。", "即使動力不如昨天，也能選擇善待自己。", "即使動力不如昨天，也不必急著證明什麼。", "即使動力不如昨天，也可以為明天留下空間。", "即使動力不如昨天，也別忘了長期的方向。", "即使遇到瓶頸，也可以按照自己的節奏前進。", "即使遇到瓶頸，也不必否定之前的努力。", "即使遇到瓶頸，也值得肯定自己的付出。", "即使遇到瓶頸，也可以從適合的小步開始。", "即使遇到瓶頸，也能選擇善待自己。", "即使遇到瓶頸，也不必急著證明什麼。", "即使遇到瓶頸，也可以為明天留下空間。", "即使遇到瓶頸，也別忘了長期的方向。", "即使需要重新安排，也可以按照自己的節奏前進。", "即使需要重新安排，也不必否定之前的努力。", "即使需要重新安排，也值得肯定自己的付出。", "即使需要重新安排，也可以從適合的小步開始。", "即使需要重新安排，也能選擇善待自己。", "即使需要重新安排，也不必急著證明什麼。", "即使需要重新安排，也可以為明天留下空間。", "即使需要重新安排，也別忘了長期的方向。", "即使偶爾停下腳步，也可以按照自己的節奏前進。", "即使偶爾停下腳步，也不必否定之前的努力。", "即使偶爾停下腳步，也值得肯定自己的付出。", "即使偶爾停下腳步，也可以從適合的小步開始。", "即使偶爾停下腳步，也能選擇善待自己。", "即使偶爾停下腳步，也不必急著證明什麼。", "即使偶爾停下腳步，也可以為明天留下空間。", "即使偶爾停下腳步，也別忘了長期的方向。", "即使目標還很遠，也可以按照自己的節奏前進。", "即使目標還很遠，也不必否定之前的努力。", "即使目標還很遠，也值得肯定自己的付出。", "即使目標還很遠，也可以從適合的小步開始。", "即使目標還很遠，也能選擇善待自己。", "即使目標還很遠，也不必急著證明什麼。", "即使目標還很遠，也可以為明天留下空間。", "即使目標還很遠，也別忘了長期的方向。", "即使訓練並不完美，也可以按照自己的節奏前進。", "即使訓練並不完美，也不必否定之前的努力。", "即使訓練並不完美，也值得肯定自己的付出。", "即使訓練並不完美，也可以從適合的小步開始。", "即使訓練並不完美，也能選擇善待自己。", "即使訓練並不完美，也不必急著證明什麼。", "即使訓練並不完美，也可以為明天留下空間。", "即使訓練並不完美，也別忘了長期的方向。", "即使生活打亂了計畫，也可以按照自己的節奏前進。", "即使生活打亂了計畫，也不必否定之前的努力。", "即使生活打亂了計畫，也值得肯定自己的付出。", "即使生活打亂了計畫，也可以從適合的小步開始。", "即使生活打亂了計畫，也能選擇善待自己。", "即使生活打亂了計畫，也不必急著證明什麼。", "即使生活打亂了計畫，也可以為明天留下空間。", "即使生活打亂了計畫，也別忘了長期的方向。", "即使只是短暫的練習，也可以按照自己的節奏前進。", "即使只是短暫的練習，也不必否定之前的努力。", "即使只是短暫的練習，也值得肯定自己的付出。", "即使只是短暫的練習，也可以從適合的小步開始。", "即使只是短暫的練習，也能選擇善待自己。", "即使只是短暫的練習，也不必急著證明什麼。", "即使只是短暫的練習，也可以為明天留下空間。", "即使只是短暫的練習，也別忘了長期的方向。", "把運動當成日常，不必追求完美。", "把運動當成日常，就能更自在地前進。", "把運動當成日常，比勉強自己更有意義。", "把運動當成日常，也是一種自律。", "讓休息成為計畫的一部分，不必追求完美。", "讓休息成為計畫的一部分，就能更自在地前進。", "讓休息成為計畫的一部分，比勉強自己更有意義。", "讓休息成為計畫的一部分，也是一種自律。", "把注意力放回自己，不必追求完美。", "把注意力放回自己，就能更自在地前進。", "把注意力放回自己，比勉強自己更有意義。", "把注意力放回自己，也是一種自律。", "用耐心面對變化，不必追求完美。", "用耐心面對變化，就能更自在地前進。", "用耐心面對變化，比勉強自己更有意義。", "用耐心面對變化，也是一種自律。", "為健康留下一點時間，不必追求完美。", "為健康留下一點時間，就能更自在地前進。", "為健康留下一點時間，比勉強自己更有意義。", "為健康留下一點時間，也是一種自律。", "記住自己出發的理由，不必追求完美。", "記住自己出發的理由，就能更自在地前進。", "記住自己出發的理由，比勉強自己更有意義。", "記住自己出發的理由，也是一種自律。", "給每一次練習一點專注，不必追求完美。", "給每一次練習一點專注，就能更自在地前進。", "給每一次練習一點專注，比勉強自己更有意義。", "給每一次練習一點專注，也是一種自律。", "接受每一天的不同，不必追求完美。", "接受每一天的不同，就能更自在地前進。", "接受每一天的不同，比勉強自己更有意義。", "接受每一天的不同，也是一種自律。", "讓訓練配合生活，不必追求完美。", "讓訓練配合生活，就能更自在地前進。", "讓訓練配合生活，比勉強自己更有意義。", "讓訓練配合生活，也是一種自律。", "今天的努力，不必由明天的數字證明。", "休息不是退步，而是為下一次出發準備。", "力量來自累積，而不是急於求成。", "健康不是競賽，而是一段長久的旅程。", "不必每天突破，只要願意持續。", "讓運動成為生活的支持，而不是壓力。", "你的節奏，就是最適合你的起點。", "進步有快有慢，每一步都算數。", "今天能做到的，就是今天的收穫。"];
const quoteKey='trainlog-plus-daily-quote-v1';
let quoteMemory=null;
function dailyQuote(now=new Date(),storage=null,random=Math.random){
 const today=day(now); if(storage===null){try{storage=localStorage}catch(_){}}
 let saved=quoteMemory;try{const raw=storage?.getItem(quoteKey);if(raw)saved=JSON.parse(raw)}catch(_){}
 const validIndex=i=>Number.isInteger(i)&&i>=0&&i<dailyQuotes.length;
 if(saved?.date===today&&validIndex(saved.index))return dailyQuotes[saved.index];
 let pool=Array.isArray(saved?.pool)?[...new Set(saved.pool.filter(validIndex))]:[];
 if(!pool.length){pool=dailyQuotes.map((_,i)=>i);for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}if(pool[pool.length-1]===saved?.index)[pool[0],pool[pool.length-1]]=[pool[pool.length-1],pool[0]]}
 const index=pool.pop(); quoteMemory={date:today,index,pool};try{storage?.setItem(quoteKey,JSON.stringify(quoteMemory))}catch(_){}return dailyQuotes[index];
}
function refreshDailyQuote(){const el=$('dailyQuote');if(el)el.textContent='「'+dailyQuote()+'」'}
refreshDailyQuote();window.addEventListener('pageshow',refreshDailyQuote);window.addEventListener('focus',refreshDailyQuote);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDailyQuote()});setInterval(refreshDailyQuote,30000);


let pwaRegistration=null;
function showPWAStatus(message){
 const el=$('offlineStatus');if(!el)return;
 if(message){el.textContent=message;return}
 if(!('serviceWorker' in navigator)||!window.isSecureContext){el.textContent='此環境無法啟用離線快取，請使用 HTTPS 網址。';return}
 if(pwaRegistration?.waiting){el.textContent='新版已下載。請儲存訓練並關閉所有 TrainLog+ 視窗後重新開啟。';return}
 if(pwaRegistration?.installing){el.textContent='正在準備離線資源，請保持連線。';return}
 el.textContent=navigator.serviceWorker.controller?'離線快取已接管此頁面。首次更新後請確認版本，再測試飛航模式。':'正在準備離線快取，完成後請重新開啟 APP。';
}
async function registerPWA(){
 if(!('serviceWorker' in navigator)||!window.isSecureContext)return;
 try{
   pwaRegistration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
   const watch=worker=>worker?.addEventListener('statechange',()=>showPWAStatus());
   watch(pwaRegistration.installing);
   pwaRegistration.addEventListener('updatefound',()=>{watch(pwaRegistration.installing);showPWAStatus()});
   navigator.serviceWorker.addEventListener('controllerchange',()=>showPWAStatus());
   showPWAStatus();
 }catch(e){console.warn(e);showPWAStatus('離線快取設定失敗，請保持網路連線後再試。')}
}
async function checkPWAUpdate(){
 if(!('serviceWorker' in navigator)||!window.isSecureContext){showPWAStatus();return}
 try{if(!pwaRegistration)await registerPWA();if(!pwaRegistration)return;showPWAStatus('正在檢查更新…');await pwaRegistration.update();showPWAStatus(pwaRegistration.waiting||pwaRegistration.installing?null:'已檢查更新。如版本仍未變更，請關閉並重新開啟 APP。')}
 catch(e){showPWAStatus('無法檢查更新，請確認網路連線後重試。')}
}

// CSP-safe events: finite allowlist, never execute arbitrary strings as code.
function dispatchAction(code,el,event){
 const noArgs={start,openTrainPlans,openReorder,toggleAllCards,insertWorkoutNames,saveDraftPlan,discard,finish,closeModal,commitWorkout,exerciseForm,manageParts,returnLibrary,selectCustomPeriod,applyCustomPeriod,commitPlan,resetTimer,applyTimer,toggleTheme,testTimerChime,backup,csv,library,addCategory,checkPWAUpdate,clearLibrarySearch,managementBack,addPart,cancelPartDelete,reviewPartDelete,reopenPartDelete,evoOpenCollection,commitReorder,toggleTimer,settings,privacyPage,usagePage,acknowledgeIntro,openBackupSettings,dismissBackupReminder,backupFromReminder,newPlan,cancelPlan,toggleAllPlanCards,openPlanReorder};
 let m=code.match(/^([A-Za-z]+)\(\)$/);
 if(m&&own(noArgs,m[1]))return noArgs[m[1]]();
 const withId={startPlan,importTrainPlan,openExerciseAnalysis,pick,exerciseForm,deleteExercise,createExercise,historyPlan,editWorkout,deleteWorkout,editPlan,copyPlan,deletePlan};
 m=code.match(/^([A-Za-z]+)\('([a-zA-Z0-9-]{0,128})'\)$/);
 if(m&&own(withId,m[1]))return withId[m[1]](m[2]);
 const indexActions={toggleCard,showPrevious,editWorkoutFields,toggleSides,removeItem,addSet,unpick,renamePart,deletePart,commitPartRename,commitWorkoutFields,setTimerTarget,togglePlanCard,editPlanFields,commitPlanFields,addPlanSet,removePlanItem,copyPreviousNote};
 m=code.match(/^([A-Za-z]+)\((\d{1,6})\)$/);
 if(m&&own(indexActions,m[1]))return indexActions[m[1]](+m[2]);
 m=code.match(/^(removeSet|copySide|advanceSet|moveItem|movePlan|moveReorder|removePlanSet)\((\d{1,6}),(-?\d{1,6})\)$/);
 if(m)return ({removeSet,copySide,advanceSet,moveItem,movePlan,moveReorder,removePlanSet})[m[1]](+m[2],+m[3]);
 m=code.match(/^openTimer\((-?\d{1,6}),(-?\d{1,6}),'(sec[LR]?|)',(\d{1,6})\)$/);
 if(m)return openTimer(+m[1],+m[2],m[3],+m[4]);
 m=code.match(/^updateSet\((\d{1,6}),(\d{1,6}),'((?:kg|reps|sec)[LR]?)',this\.value\)$/);
 if(m)return updateSet(+m[1],+m[2],m[3],el.value);
 m=code.match(/^updatePlanSet\((\d{1,6}),(\d{1,6}),'((?:kg|reps|sec)[LR]?)',this\.value\)$/);if(m)return updatePlanSet(+m[1],+m[2],m[3],el.value);
 m=code.match(/^(updateWorkoutNote|updatePlanNote)\((\d{1,6}),this\.value\)$/);if(m)return ({updateWorkoutNote,updatePlanNote})[m[1]](+m[2],el.value);
 m=code.match(/^planSets\((\d{1,6}),this\.value\)$/);if(m)return planSets(+m[1],el.value);
 m=code.match(/^editingPlan\.items\.splice\((\d{1,6}),1\);render\(\)$/);if(m){editingPlan.items.splice(+m[1],1);return render()}
 m=code.match(/^commitPartDelete\((\d{1,6}),'delete'\)$/);if(m)return commitPartDelete(+m[1],'delete');
 m=code.match(/^go\('(home|train|history|analysis|plans|evolution|collection)'\)$/);if(m)return go(m[1]);
 m=code.match(/^openHomeManagement\('(exercise|library|parts)'\)$/);if(m)return openHomeManagement(m[1]);
 m=code.match(/^openPicker\('(workout|plan)'\)$/);if(m)return openPicker(m[1]);
 m=code.match(/^changeTimerMode\('(up|down)'\)$/);if(m)return changeTimerMode(m[1]);
 m=code.match(/^evoActivate\('(male|female)'\)$/);if(m)return evoActivate(m[1]);
 m=code.match(/^(evoOpenHistory|evoViewCollectedMonth|evoSelectMonth)\('(\d{4}-\d{2})'\)(;window\.scrollTo\(0,0\))?$/);if(m){({evoOpenHistory,evoViewCollectedMonth,evoSelectMonth})[m[1]](m[2]);if(m[3])window.scrollTo(0,0);return}
 m=code.match(/^evoChangeYear\('(\d{4})'\)$/);if(m)return evoChangeYear(m[1]);
 m=code.match(/^trainFilter=decodeURIComponent\('([^']*)'\);render\(\)$/);
 if(m){let c;try{c=decodeURIComponent(m[1])}catch{return}if(state.categories.includes(c)){trainFilter=c;render()}return}
 switch(code){
  case "trainFilter='';render()":trainFilter='';return render();
  case "viewMode='group';render()":viewMode='group';return render();
  case "viewMode='order';render()":viewMode='order';return render();
  case "period='week';render()":period='week';return render();
  case "period='month';render()":period='month';return render();
  case "period='all';render()":period='all';return render();
  case "pickerMode='library';manageParts()":pickerMode='library';return manageParts();
  case "editingPlan=null;render()":return cancelPlan();
  case "editingPlan={id:uid(),name:'',items:[]};render()":return newPlan();
  case "createExercise('',true)":return createExercise('',true);
  case 'closeModal();render()':closeModal();return render();
  case 'state.draft.name=this.value;save()':state.draft.name=el.value;return save();
  case 'state.draft.date=this.value;save()':state.draft.date=el.value;return save();
  case 'state.draft.note=this.value;save()':state.draft.note=el.value;return save();
  case 'state.timerSound=this.checked;save()':state.timerSound=el.checked;return save();
  case 'editingPlan.name=this.value':editingPlan.name=el.value;return;
  case 'historyMonth=this.value;render()':historyMonth=el.value;return render();
  case 'filter=this.value;render()':filter=el.value;return render();
  case 'analysisId=this.value;render()':analysisId=el.value;return render();
  case 'changeAnalysisCategory(this.value)':return changeAnalysisCategory(el.value);
  case 'changeAnalysisPart(this.value)':return changeAnalysisPart(el.value);
  case 'evoChangeYear(this.value)':return evoChangeYear(el.value);
  case 'evoSelectMonth(this.value)':return evoSelectMonth(el.value);
  case 'clearError(this)':return clearError(el);
  case 'syncFields(false);clearError(this)':syncFields(false);return clearError(el);
  case 'if(!event.isComposing)pickerList()':if(!event.isComposing)return pickerList();return;
  case 'pickerList()':return pickerList();
  case 'libraryCategory=this.value;libraryList()':libraryCategory=el.value;return libraryList();
  case 'libraryPart=this.value;libraryList()':libraryPart=el.value;return libraryList();
  case 'libraryQuery=this.value;libraryList()':libraryQuery=el.value;return libraryList();
  case 'if(!event.isComposing){libraryQuery=this.value;libraryList()}':if(!event.isComposing){libraryQuery=el.value;return libraryList()}return;
  case 'validateFieldsUI()':return validateFieldsUI();
  case 'validateWorkoutFields()':return validateWorkoutFields();
  case 'updatePartDeleteUI()':return updatePartDeleteUI();
  case 'restore(this.files[0])':return restore(el.files[0]);
  case 'startSort(event)':return startSort(event,el);
  case 'setBackupFrequency(this.value)':return setBackupFrequency(el.value);
  default:console.warn('Unrecognized TrainLog+ action',code);
 }
}
for(const type of ['click','input','change','compositionend','pointerdown']){
 document.addEventListener(type,event=>{
   if(restoring)return;
   const attr='data-act-'+type,el=event.target?.closest?.('['+attr+']');
   if(!el||el.disabled)return;
   dispatchAction(el.getAttribute(attr),el,event);
 },type==='pointerdown'?{passive:false}:false);
}
// Reminder preferences are device-local and never sent off-device.
const backupMetaKey='trainlogplus:backup-reminder:v1';
let localMemory={};
function readLocal(key){try{return localStorage.getItem(key)??localMemory[key]??null}catch{return localMemory[key]??null}}
function writeLocal(key,value){localMemory[key]=value;try{localStorage.setItem(key,value)}catch{}}
function backupMeta(){
 let x;try{x=JSON.parse(readLocal(backupMetaKey)||'{}')}catch{x={}}
 const validFreq=['7','14','30','off'].includes(x?.freq);
 // Legacy v1 default was 7 days. Explicitly selected intervals in this version are preserved.
 const freq=validFreq?(x?.reminderVersion===2||x.freq!=='7'?x.freq:'30'):'30';
 return {reminderVersion:2,freq,last:evoDateOK(x?.last)?x.last:null,dismissed:evoDateOK(x?.dismissed)?x.dismissed:null,since:evoDateOK(x?.since)?x.since:([x?.last,x?.dismissed].filter(evoDateOK).sort()[0]||day())};
}
function setBackupMeta(patch){writeLocal(backupMetaKey,JSON.stringify({...backupMeta(),...patch}))}
function daysSince(date,now=day()){return Math.max(0,Math.floor((Date.parse(now+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/86400000))}
function backupMessage(){const m=backupMeta();return m.last?'最近一次發起匯出：'+m.last+'（'+daysSince(m.last)+' 天前）':'尚無本機匯出紀錄。請定期備份。'}
function setBackupFrequency(value){if(!['7','14','30','off'].includes(value))return;setBackupMeta({freq:value});if($('backupStatus'))$('backupStatus').textContent=backupMessage()}
function reminderDue(m,now=day()){
 if(m.freq==='off')return false;
 const last=[m.since,m.last,m.dismissed].filter(d=>d&&d<=now).sort().at(-1)||now;
 return daysSince(last,now)>=+m.freq;
}
function maybeBackupReminder(){
 if(!state||document.hidden||$('modal').open||timer||restoring||dragging)return;
 const m=backupMeta();setBackupMeta({});
 if(!reminderDue(m)||(!state.workouts.length&&!state.plans.length&&!state.draft))return;
 // Mark as shown immediately; Escape / outside dismissal won't trigger repeated popups.
 setBackupMeta({dismissed:day()});
 modal('<h3>定期備份提醒</h3><p>建議備份你的訓練紀錄、課表及賽季收藏，避免更換手機或清除網站資料時遺失。</p><p class="muted">'+esc(backupMessage())+'</p>'+btn('立即備份','backupFromReminder()','primary full')+'<p>'+btn(m.freq+' 天後再提醒','dismissBackupReminder()','full')+'</p>');
}
function backupFromReminder(){backup();closeModal()}
function openBackupSettings(){settings();$('backupFrequency')?.scrollIntoView({block:'center'})}
function dismissBackupReminder(){setBackupMeta({dismissed:day()});closeModal()}
window.addEventListener('pageshow',maybeBackupReminder);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)maybeBackupReminder()});
function privacyPage(){
 modal('<h3>隱私權與資料安全</h3><p><b>你的訓練，由你掌握。</b></p><p>TrainLog+ 不要求註冊；訓練紀錄、課表、角色及賽季資料存於此裝置的 IndexedDB。提醒及每日語錄偏好使用本機瀏覽器儲存。</p><p>App 不主動上傳訓練紀錄，不使用雲端同步、第三方廣告或行為追蹤。GitHub Pages 代管服務可能處理 IP 等連線資訊以提供網站服務。</p><p>你可自行匯出、還原或刪除資料。備份 JSON／CSV 未加密，請妥善保存；清除瀏覽器資料、換機或裝置損毀可能造成資料遺失。</p><p>本機資料保護依賴裝置本身的安全設定。分享備份檔前請確認其中沒有私人內容。</p>'+btn('返回設定','settings()','full'));
}
function usagePage(first=false){
 modal('<h3>使用說明及免責聲明</h3><p>TrainLog+ 為運動紀錄、分析及習慣養成工具，不提供醫療診斷或個人化醫療建議，也不保證訓練成效。</p><p>請依個人狀況安排訓練與休息，出現不適應停止運動並視情況尋求專業協助。角色等級及 XP 僅供娛樂與鼓勵，不應為了分數勉強訓練。</p><p>請定期匯出備份並確認檔案已保存。此 App 無雲端還原服務。</p><p>上述說明並不排除法律所保障的權利。</p>'+btn(first?'了解，開始使用':'返回設定',first?'acknowledgeIntro()':'settings()','primary full'));
}
function acknowledgeIntro(){writeLocal('trainlogplus:intro:v1','1');closeModal();maybeBackupReminder()}

(async()=>{try{const stored=await openDB();state=stored??initial();const original=stored==null?null:JSON.stringify(stored);normalizeParts();evoNormalize();if(stored==null||JSON.stringify(state)!==original)await save();page='home';render();registerPWA();setBackupMeta({});if(stored==null&&!readLocal('trainlogplus:intro:v1'))usagePage(true);else maybeBackupReminder()}catch(e){$('app').textContent='無法開啟本機資料庫，請確認瀏覽器允許網站儲存。原有資料未清除。';console.error(e)}})();
