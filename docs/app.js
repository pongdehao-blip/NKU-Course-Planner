import {days,compactWeeks,overlap,conflicts,pairs,sameCourse,times,mergedBlocks,lanes,stats,campusWarnings,validatePlannerState} from './model.mjs';
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]),unique=a=>[...new Set(a)],clone=x=>JSON.parse(JSON.stringify(x));
const STORAGE='nku-course-planner-2027-v1',DEPARTMENTS=['PHYS','UPEC','IPTD','PETD','MATH','CHEM','STAT'],uuid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let catalog=[],curriculum=null,byKey=new Map(),state,history=[],filters={dept:'all',search:'',campus:'all',day:'',module:'',planFilter:'',free:false,favorite:false,selected:false,slot:null},expanded=new Set(),collapsed=new Set(),view='term',week=1,detailKey=null,tab='selected',hoverKey=null,dragging=null,toastTimer;
let defaultState=()=>{const id=uuid();return {version:1,curriculumEnabled:false,active:id,plans:[{id,name:'方案 A',entries:{}}],favorites:[],meta:{}}};
try{state=JSON.parse(localStorage.getItem(STORAGE))||defaultState()}catch{state=defaultState()}
if(!state.plans?.length||!state.active)state=defaultState();
function plan(){return state.plans.find(p=>p.id===state.active)||state.plans[0]}
function selected(p=plan()){return Object.keys(p.entries).map(k=>byKey.get(k)).filter(Boolean)}
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(state));$('saveStatus').innerHTML='<i></i> 自动保存'}catch{$('saveStatus').textContent='保存失败 · 请导出备份'}}
function snapshot(){history.push(clone(state));if(history.length>50)history.shift();$('undo').disabled=false}
function commit(message){persist();render();if(message)toast(message)}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2300)}
function entry(k){return plan().entries[k]}
function creditOf(c){const v=state.meta?.[c.key]?.credits;return typeof v==='number'?v:c.credits}
function codeOf(c){return state.meta?.[c.key]?.code||c.code||''}
function tag(dept){return '<span class="tag '+dept.toLowerCase()+'">'+dept+'</span>'}
function groupKey(c){return c.dept+'|'+c.name}
function course(k){return byKey.get(k)}
function info(c){detailKey=c.key;tab='detail';if(isMobile())setMobilePane('inspector');renderInspector();renderSchedule()}
function favorite(k){snapshot();const fs=state.favorites,was=fs.includes(k);if(was)state.favorites=fs.filter(x=>x!==k);else fs.push(k);commit(was?'已取消收藏':'已收藏')}
function lock(k){if(!entry(k))return;snapshot();entry(k).locked=!entry(k).locked;commit(entry(k).locked?'已锁定课程':'已解除锁定')}
function remove(k){if(!entry(k))return;if(entry(k).locked){toast('此课程已锁定，请先解除锁定');return}snapshot();delete plan().entries[k];commit('已移除 '+course(k).name)}
function add(k,ignore=[]){
 const c=course(k);if(!c||entry(k)){if(c)info(c);return}
 const existing=selected().filter(x=>!ignore.includes(x.key)),matches=conflicts(c,existing),duplicates=existing.filter(x=>sameCourse(c,x)),campus=campusWarnings(c,existing);
 const finalize=(replacements=[])=>{if(replacements.some(r=>entry(r)?.locked)){toast('冲突课程已锁定，请先解除锁定');return}snapshot();for(const r of unique([...ignore,...replacements]))delete plan().entries[r];plan().entries[k]={priority:'',note:'',locked:false};detailKey=k;tab='detail';closeModal();commit('已添加 '+c.name)};
 if(matches.length||duplicates.length||campus.length){
  const m=matches.map(x=>'<div class="conflict-box"><strong>'+esc(x.course.name)+' · '+x.course.id+'</strong><br>'+x.overlaps.map(o=>esc(days[o.day]+' '+o.start+'–'+o.end+'节 · '+compactWeeks(o.weeks))).join('<br>')+'</div>').join('');
  modal('确认添加课程','<strong>'+esc(c.name)+' · '+c.id+'</strong>'+m+(duplicates.length?'<div class="notice">检测到同名课程教学班：'+duplicates.map(x=>x.id).join('、')+'。可替换原教学班。</div>':'')+(campus.length?'<div class="notice">相邻节次跨校区：'+esc(campus.join('、'))+'，请考虑通勤时间。</div>':''),[
   {label:'取消',fn:closeModal},{label:'替换冲突 / 重复教学班',fn:()=>finalize([...matches.map(x=>x.course.key),...duplicates.map(x=>x.key)]),hide:!matches.length&&!duplicates.length},{label:'保留并添加',primary:true,fn:()=>finalize()}
  ])
 }else finalize();
}
function switchSection(from,to){if(entry(from)?.locked){toast('请先解除原教学班锁定');return}add(to,[from])}
function modal(title,html,actions=[]){$('modalTitle').textContent=title;$('modalBody').innerHTML=html;$('modalActions').replaceChildren();for(const a of actions){if(a.hide)continue;const b=document.createElement('button');b.className='btn '+(a.primary?'primary':a.danger?'danger outline':'outline');b.textContent=a.label;b.addEventListener('click',a.fn);$('modalActions').append(b)}if(!$('modal').open)$('modal').showModal()}
function closeModal(){if($('modal').open)$('modal').close()}
function nameModal(title,initial,onSave){modal(title,'<label class="field">方案名称<input id="nameInput" maxlength="30" value="'+esc(initial)+'"></label>',[{label:'取消',fn:closeModal},{label:'保存',primary:true,fn:()=>{const name=$('nameInput').value.trim();if(!name){toast('请输入方案名称');return}onSave(name);closeModal()}}]);$('nameInput').focus();$('nameInput').select();$('nameInput').addEventListener('keydown',e=>{if(e.key==='Enter')$('modalActions').lastElementChild.click()})}
function makePlan(copy=false){const base=copy?plan():null;nameModal(copy?'复制方案':'新建方案',copy?base.name+'（副本）':'方案 '+String.fromCharCode(65+state.plans.length%26),name=>{snapshot();const id=uuid();state.plans.push({id,name,entries:base?clone(base.entries):{}});state.active=id;detailKey=null;tab='selected';commit('方案已创建')})}
function renderPlans(){$('plans').innerHTML=state.plans.map(p=>'<button class="plan-tab '+(p.id===plan().id?'active':'')+'" data-action="plan" data-id="'+esc(p.id)+'">'+esc(p.name)+' <span class="count">'+Object.keys(p.entries).length+'</span></button>').join('');$('deletePlan').disabled=state.plans.length<=1;$('undo').disabled=!history.length}
function filtered(){
 const all=selected(),q=filters.search.trim().toLowerCase();
 return catalog.filter(c=>{
 if(filters.dept!=='all'&&c.dept!==filters.dept)return false;
 if(filters.campus==='local'&&!(c.campuses.some(x=>x==='八里台'||x==='在线'||x==='待定')))return false;
 if(!['all','local'].includes(filters.campus)&&!c.campuses.includes(filters.campus))return false;
 if(filters.day&&!c.sessions.some(s=>String(s.day)===filters.day))return false;
 if(filters.module&&c.module!==filters.module)return false;
 if(filters.planFilter==='verified'&&!c.verifiedSection)return false;
 if(filters.planFilter==='semester4'&&c.recommendedSemester!=='4')return false;
 if(filters.planFilter&&!['verified','semester4'].includes(filters.planFilter)&&c.curriculumCategory!==filters.planFilter)return false;
 if(filters.slot&&!c.sessions.some(s=>s.day===filters.slot.day&&s.start<=filters.slot.period&&s.end>=filters.slot.period&&(!filters.slot.week||s.weeks.includes(filters.slot.week))))return false;
 if(filters.favorite&&!state.favorites.includes(c.key))return false;
 if(filters.selected&&!entry(c.key))return false;
 if(q&&!([c.name,c.id,codeOf(c),c.institute,c.dept,c.module,c.teachers.join(' '),c.sessions.map(x=>x.location).join(' ')].join(' ').toLowerCase().includes(q)))return false;
 if(filters.free&&!entry(c.key)&&conflicts(c,all).length)return false;
 return true;
 })
}
function displayCard(c){const sel=entry(c.key),cf=conflicts(c,selected()).length;const fav=state.favorites.includes(c.key),p=creditOf(c);
 return '<div class="section-card '+c.dept.toLowerCase()+(sel?' selected':'')+'" draggable="true" data-key="'+c.key+'" data-action="detail" tabindex="0" role="button" aria-label="'+esc(c.name+' '+c.id)+'"><div class="section-top"><strong class="section-id">'+c.id+'</strong><span class="section-teacher" title="'+esc(c.teachers.join('、'))+'">'+esc(c.teachers.join('、')||'教师待定')+'</span><button class="tiny-btn '+(fav?'starred':'')+'" data-action="fav" data-key="'+c.key+'" title="收藏">'+(fav?'★':'☆')+'</button><button class="tiny-btn add '+(sel?'selected':'')+'" data-action="add" data-key="'+c.key+'" title="'+(sel?'已选':'添加')+'">'+(sel?'✓':'＋')+'</button></div><div class="section-times">'+esc(times(c))+'</div>'+((state.curriculumEnabled&&c.curriculumCategory||c.verifiedSection)?'<div class="course-category">'+(state.curriculumEnabled&&c.curriculumCategory?'<span>'+esc(c.curriculumCategory)+'</span>':'')+(state.curriculumEnabled&&c.recommendedSemester==='4'?'<span class="term">第4学期</span>':'')+(c.verifiedSection?'<span class="verified">已核验</span>':'')+'</div>':'')+'<div class="section-bottom"><span>'+esc(c.campuses.join(' / '))+' · '+(p===null?'学分待补':p+'学分')+'</span><span>'+(cf?'<span class="warn">冲突 '+cf+'</span>':(c.capacity!==null?'名额 '+c.capacity:c.cross!==null?'跨专 '+c.cross:'名额待定'))+'</span></div></div>'
}
function renderLibrary(){const scroll=$('courseList').scrollTop,rows=filtered(),groups=new Map();for(const c of rows){const k=groupKey(c);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c)}
 $('catalogCount').textContent=catalog.length+' 个教学班 · '+DEPARTMENTS.length+' 个开课单位';$('resultCount').textContent=rows.length+' 个教学班 / '+groups.size+' 门课程';
 $('courseList').innerHTML=groups.size?[...groups.entries()].map(([k,cs])=>{const open=expanded.has(k)||(!collapsed.has(k)&&(filters.search||filters.slot||cs.length===1||filters.selected||filters.favorite));return '<section class="group"><button class="group-title" data-action="group" data-id="'+esc(k)+'"><span class="arrow">'+(open?'▾':'▸')+'</span>'+tag(cs[0].dept)+'<span class="group-name">'+esc(cs[0].name)+'</span><span class="group-count">'+cs.length+' 班</span></button>'+(open?cs.map(displayCard).join(''):'')+'</section>'}).join(''):'<p class="empty">没有匹配的教学班。<br>尝试修改筛选条件。</p>';
 $('courseList').scrollTop=scroll;
 const slot=$('slotFilter');slot.hidden=!filters.slot;if(filters.slot)slot.innerHTML=esc(days[filters.slot.day]+' 第 '+filters.slot.period+' 节'+(filters.slot.week?' · 第'+filters.slot.week+'周':''))+'<button data-action="clear-slot" title="清除时段筛选">×</button>';
}
function rowHeight(){return parseFloat(getComputedStyle($('schedule')).getPropertyValue('--row-h'))||43}
function blockHtml(b,{ghost=false,conflict=false}={}){const c=b.course,l=b.lanes||1,lane=b.lane||0,left='calc('+100*lane/l+'% + 2px)',width='calc('+100/l+'% - 4px)',top='calc(var(--row-h) * '+(b.start-1)+' + 2px)',height='calc(var(--row-h) * '+(b.end-b.start+1)+' - 4px)';
 const weekLabel=view==='week'?'第'+week+'周':compactWeeks(b.weeks),title=c.name+' '+c.id+'\n'+days[b.day]+' '+b.start+'–'+b.end+'节\n'+weekLabel+'\n'+b.teachers.join('、')+'\n'+b.rooms.join(' / ');
 return '<button draggable="'+(!ghost)+'" class="course-block '+c.dept.toLowerCase()+(conflict?' conflicted':'')+(ghost?' ghost':'')+(detailKey===c.key?' focused':'')+'" data-action="detail" data-key="'+c.key+'" title="'+esc(title)+'" style="left:'+left+';width:'+width+';top:'+top+';height:'+height+'"><strong>'+esc(c.name)+'</strong><span class="course-meta">'+c.id+(b.teachers.length?' · '+esc(b.teachers.join('、')):'')+'</span><span class="course-meta">'+esc(weekLabel)+'</span><span class="room">'+esc(b.rooms.join(' / '))+'</span></button>'
}
function renderSchedule(){
 const list=selected(),viewWeek=view==='week'?week:null,cf=pairs(list),cfKeys=new Set(cf.flatMap(x=>[x.a.key,x.b.key]));
 $('termView').classList.toggle('active',view==='term');$('weekView').classList.toggle('active',view==='week');$('listView').classList.toggle('active',view==='list');$('weekSelect').hidden=view!=='week';
 $('calendarSubtitle').textContent=view==='week'?'第 '+week+' 教学周 · '+list.filter(c=>c.sessions.some(s=>s.weeks.includes(week))).length+' 门课程':view==='list'?'选课序号与正式教学安排':(isMobile()?'从课程库点击＋加入；点击空节查课':'拖入课程，自动填充正式上课时段');
 $('schedule').hidden=view==='list';$('schedule').style.display=view==='list'?'none':'grid';$('listSchedule').hidden=view!=='list';
 if(view==='list'){
 $('listSchedule').innerHTML=list.length?'<table class="data-table"><thead><tr><th>序号</th><th>课程 / 教师</th><th>教学安排</th><th>学分</th></tr></thead><tbody>'+list.map(c=>'<tr><td>'+c.id+'</td><td class="name" data-action="detail" data-key="'+c.key+'">'+esc(c.name)+'<br><small>'+esc(c.teachers.join('、'))+'</small></td><td>'+c.sessions.map(s=>esc(days[s.day]+' '+s.start+'–'+s.end+'节 · '+s.weekText+'周 · '+s.location)).join('<br>')+'</td><td>'+esc(creditOf(c)??'待补')+'</td></tr>').join('')+'</tbody></table>':'<p class="empty">从左侧课程库添加你的第一门课程。</p>';
 }else{
 let html='<div class="schedule-head">节次</div>'+days.slice(1).map((d,i)=>'<div class="schedule-head '+(i>=5?'weekend':'')+'">'+d+'</div>').join('');
 html+='<div class="time-col">'+Array.from({length:14},(_,i)=>'<div class="period-label '+(i<6?'am':i<10?'pm':'eve')+([5,9].includes(i)?' break':'')+'">'+(i+1)+'</div>').join('')+'</div>';
 const all=list.flatMap(c=>mergedBlocks(c,viewWeek)),h=hoverKey&&course(hoverKey)&&!entry(hoverKey)?course(hoverKey):null,ghosts=h?mergedBlocks(h,viewWeek):[],hoverConflict=h&&conflicts(h,list).length;
 for(let d=1;d<=7;d++){
 const blocks=lanes(all.filter(b=>b.day===d)),preview=ghosts.filter(b=>b.day===d);
 html+='<div class="day-col '+(d>=6?'weekend':'')+'" data-day="'+d+'">'+Array.from({length:14},(_,i)=>'<button class="cell '+([5,9].includes(i)?'break ':'')+(filters.slot?.day===d&&filters.slot?.period===i+1?'active':'')+'" data-action="slot" data-day="'+d+'" data-period="'+(i+1)+'" aria-label="'+days[d]+'第'+(i+1)+'节查课"></button>').join('');
 html+=blocks.map(b=>{const hasConflict=cfKeys.has(b.course.key)&&b.segments.some(s=>list.some(c=>c.key!==b.course.key&&c.sessions.some(t=>overlap(s,t)&&(!viewWeek||overlap(s,t).weeks.includes(viewWeek)))));return blockHtml(b,{conflict:hasConflict})}).join('');
 html+=preview.map(b=>blockHtml(b,{ghost:true,conflict:hoverConflict})).join('')+'</div>';
 }
 $('schedule').innerHTML=html;
 }
 const pending=list.filter(c=>!c.sessions.length||c.pending.length);$('pendingList').innerHTML=pending.length?pending.map(c=>'<button class="pending-chip" data-action="detail" data-key="'+c.key+'">'+esc(c.name)+' '+c.id+'</button>').join(''):'<span class="muted">暂无待定课程</span>';
 $('footStatus').textContent=cf.length?cf.length+' 组实际教学周冲突':'课表无时间冲突';
}
function renderSummary(){const s=stats(selected(),creditOf);$('planTitle').textContent=plan().name;$('summary').innerHTML='<div class="metric"><small>已选课程</small><strong>'+s.count+'</strong><span class="sub">个教学班</span></div><div class="metric"><small>已知学分</small><strong>'+s.total+'</strong><span class="sub">'+s.unknown+' 门学分待补</span></div><div class="metric"><small>平均周课时</small><strong>'+s.periods+'</strong><span class="sub">节 / 教学周</span></div><div class="metric"><small>时间冲突</small><strong class="'+(s.conflicts?'warn-value':'good-value')+'">'+s.conflicts+'</strong><span class="sub">组课程冲突</span></div>'}
function semesterLabel(s){return /^\d+$/.test(s||'')?'第 '+s+' 学期':s==='春'?'春季学期':s==='秋'?'秋季学期':s==='5,6'?'第 5、6 学期':s||'未注明'}
function detailRow(label,value){return '<div class="detail-row"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>'}
function curriculumMeta(c){
 let h='';
 if(state.curriculumEnabled&&c.curriculumCategory)h+=detailRow('培养方案类别',c.curriculumCategory);
 if(state.curriculumEnabled&&c.recommendedSemester)h+=detailRow('推荐修读',semesterLabel(c.recommendedSemester));
 if(typeof c.selfStudy==='boolean')h+=detailRow('是否自修',c.selfStudy?'是':'否');
 if(typeof c.withdrawAllowed==='boolean')h+=detailRow('期中退课',c.withdrawAllowed?'允许':'不允许');
 if(c.metadataSource)h+='<div class="source-note">代码与学分：'+esc(c.metadataSource)+(c.metadataSource.includes('同名')?' · 请核实教学班适用范围。':'')+'</div>';
 return h;
}
function showCourseSearch(code){
 filters={dept:'all',search:code,campus:'all',day:'',module:'',planFilter:'',free:false,favorite:false,selected:false,slot:null};
 $('search').value=code;$('campus').value='all';$('dayFilter').value='';$('moduleFilter').value='';$('planFilter').value='';$('onlyFree').checked=false;$('onlyFavorite').checked=false;$('onlySelected').checked=false;
 document.querySelectorAll('[data-dept]').forEach(b=>b.classList.toggle('active',b.dataset.dept==='all'));collapsed.clear();document.querySelector('.workspace').classList.remove('lib-closed');if(isMobile())setMobilePane('library');renderLibrary();renderSchedule();$('courseList').scrollTop=0;
}
function renderCurriculum(){
 if(!state.curriculumEnabled){$('inspectorContent').innerHTML='<div class="curriculum-choice"><h3>物理学专业培养方案</h3><p>可选启用南开大学物理学专业培养方案，浏览资料可见课程与学分要求，并查看第 4 学期专业必修覆盖。其他专业同学可直接使用通用课表规划功能。</p><button class="btn primary" data-action="toggle-curriculum">启用物理学培养方案</button></div>';return}
 if(!curriculum){$('inspectorContent').innerHTML='<p class="empty">培养方案暂未载入。</p>';return}
 const selectedCodes=new Set(selected().map(codeOf).filter(Boolean));
 const recommended=curriculum.courses.filter(c=>c.semester==='4');
 const required=recommended.filter(c=>c.category==='专业必修课'),optional=recommended.filter(c=>c.category==='专业选修课');
 const count=required.filter(c=>selectedCodes.has(c.code)).length;
 const credit=required.filter(c=>selectedCodes.has(c.code)).reduce((a,c)=>a+c.credits,0),target=required.reduce((a,c)=>a+c.credits,0);
 const item=c=>'<div class="plan-course"><div class="course-text"><strong>'+esc(c.name)+'</strong><small>'+esc(c.code)+' · '+c.credits+' 学分</small></div>'+(selectedCodes.has(c.code)?'<span class="chosen">已选</span>':'')+'<button class="btn outline" data-action="find-plan-course" data-id="'+esc(c.code)+'">查课</button></div>';
 $('inspectorContent').innerHTML='<div class="curriculum-focus"><div class="focus-title">第 4 学期 · 专业必修覆盖</div><div class="focus-value">'+credit+' / '+target+' 学分</div><p>本方案覆盖 '+count+' / '+required.length+' 门（按课程代码去重）</p><div class="progress"><i style="width:'+100*count/required.length+'%"></i></div><p>用于选课规划；实际修读进度须结合成绩单。</p></div><h3>第 4 学期推荐 · 专业必修</h3>'+required.map(item).join('')+'<div class="details-section"><h3>第 4 学期推荐 · 专业选修</h3>'+optional.map(item).join('')+'</div><div class="details-section"><h3>培养方案学分要求</h3>'+curriculum.targets.map(t=>detailRow(t.label,t.credits+' 学分')).join('')+'<div class="source-note">通识必修艺术模块 ≥2 学分；通识选修至少 3 个模块，每模块 ≥2 学分。通识应修总计 14 学分。</div></div><div class="curriculum-footer">依据培养方案资料可见部分。<button class="btn outline" data-action="toggle-curriculum">关闭培养方案</button><button class="btn outline" data-action="curriculum-full">查看培养方案课程表（'+curriculum.courses.length+' 门）</button></div>';
}
function showCurriculumTable(){
 if(!curriculum)return;
 const show=()=>{const category=$('curriculumCategoryFilter').value,semester=$('curriculumSemesterFilter').value,q=$('curriculumSearch').value.trim().toLowerCase();const cs=curriculum.courses.filter(c=>(!category||c.category===category)&&(!semester||c.semester===semester)&&(!q||(c.code+c.name).toLowerCase().includes(q)));
 $('curriculumTableBody').innerHTML=cs.map(c=>'<tr><td>'+esc(c.code)+'</td><td class="name">'+esc(c.name)+'</td><td>'+c.credits+'</td><td>'+esc(semesterLabel(c.semester))+'</td><td>'+esc(c.category)+'</td><td>'+(catalog.some(x=>x.code===c.code)?'<button class="btn outline" data-action="find-plan-course" data-id="'+esc(c.code)+'">查课</button>':'—')+'</td></tr>').join('')||'<tr><td colspan="6">无匹配课程</td></tr>'};
 modal('物理学专业培养方案','<p class="notice">已整理资料可见课程；推荐修读学期与实际 2026–2027 春季开课安排分别维护。</p><div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:10px"><input id="curriculumSearch" placeholder="课程名称或代码" style="border:1px solid #dfdce6;border-radius:6px;padding:7px;flex:1;min-width:130px"><select id="curriculumCategoryFilter"><option value="">全部类别</option>'+unique(curriculum.courses.map(c=>c.category)).map(c=>'<option>'+esc(c)+'</option>').join('')+'</select><select id="curriculumSemesterFilter"><option value="">全部学期</option>'+unique(curriculum.courses.map(c=>c.semester)).sort().map(t=>'<option value="'+esc(t)+'">'+esc(semesterLabel(t))+'</option>').join('')+'</select></div><div class="table-wrap"><table class="data-table curriculum-table"><thead><tr><th>课程代码</th><th>课程名称</th><th>学分</th><th>推荐修读</th><th>类别</th><th></th></tr></thead><tbody id="curriculumTableBody"></tbody></table></div>',[{label:'关闭',fn:closeModal}]);$('curriculumSearch').addEventListener('input',show);$('curriculumCategoryFilter').onchange=show;$('curriculumSemesterFilter').onchange=show;show();
}
function renderInspector(){
 renderSummary();document.querySelectorAll('.inspector-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));const list=selected();
 if(tab==='curriculum'){renderCurriculum();return}
 if(tab==='selected'){
 $('inspectorContent').innerHTML=list.length?list.map(c=>{const en=entry(c.key),cf=conflicts(c,list).length;return '<div class="selected-item"><div class="item-name">'+tag(c.dept)+'<strong data-action="detail" data-key="'+c.key+'">'+esc(c.name)+'</strong>'+(en.locked?'<span class="locked">🔒</span>':'')+'</div><div class="item-meta">'+c.id+' · '+esc(c.teachers.join('、')||'教师待定')+'<br>'+esc(times(c))+(cf?'<br><span class="warn">与 '+cf+' 个教学班冲突</span>':'')+'</div><div class="selected-actions"><button data-action="detail" data-key="'+c.key+'">详情</button><button data-action="lock" data-key="'+c.key+'">'+(en.locked?'解锁':'锁定')+'</button><button class="danger" data-action="remove" data-key="'+c.key+'">移除</button></div></div>'}).join(''):'<p class="empty">当前方案为空。<br>从课程库拖入课程，或点击课程旁的「＋」。</p>';return}
 const c=course(detailKey);if(!c){$('inspectorContent').innerHTML='<p class="empty">点击任意课程查看完整教学信息。</p>';return}
 const en=entry(c.key),cs=catalog.filter(x=>x.key!==c.key&&sameCourse(c,x)),cf=conflicts(c,list),meta=state.meta[c.key]||{};
 $('inspectorContent').innerHTML=tag(c.dept)+' <span class="badge-small">'+esc(c.institute)+'</span><div class="section-title">'+esc(c.name)+'</div><div class="detail-meta">选课序号 '+c.id+'<br>'+esc(c.teachers.join('、')||'教师待定')+' · '+esc(c.campuses.join(' / '))+'</div><div class="detail-buttons"><button class="btn '+(en?'outline':'primary')+'" data-action="'+(en?'remove':'add')+'" data-key="'+c.key+'">'+(en?'移除课程':'添加到课表')+'</button><button class="btn outline" data-action="fav" data-key="'+c.key+'">'+(state.favorites.includes(c.key)?'★ 已收藏':'☆ 收藏')+'</button>'+(en?'<button class="btn outline" data-action="lock" data-key="'+c.key+'">'+(en.locked?'解锁':'锁定')+'</button>':'')+'</div>'+
 (cf.length?'<div class="conflict-box"><strong>时间冲突</strong><br>'+cf.map(x=>esc(x.course.name+' '+x.course.id)+'<br>'+x.overlaps.map(o=>esc(days[o.day]+' '+o.start+'–'+o.end+'节 · '+compactWeeks(o.weeks))).join('<br>')).join('<br>')+'</div>':'')+
 '<div class="details-section"><h3>教学安排</h3>'+c.sessions.map(s=>'<div class="session-detail"><strong>'+days[s.day]+' '+s.start+(s.end===s.start?'':'–'+s.end)+'节 · '+esc(s.weekText)+'周</strong><p>'+esc(s.teacher||'教师待定')+' · '+esc(s.location||'教室未注明')+'</p></div>').join('')+(c.pending.length?c.pending.map(s=>'<div class="session-detail"><strong>时间待定</strong><p>'+esc(s.teacher||'教师未注明')+' '+esc(s.location||'')+'</p></div>').join(''):'')+'</div>'+
 '<div class="details-section"><h3>选课信息</h3>'+curriculumMeta(c)+'<div class="detail-row"><span>选课名额</span><strong>'+esc(c.capacity??'未注明')+'</strong></div><div class="detail-row"><span>跨专业名额</span><strong>'+esc(c.cross??'未注明')+'</strong></div><div class="detail-row"><span>开课校区</span><strong>'+esc(c.campuses.join(' / '))+'</strong></div>'+(c.module?'<div class="detail-row"><span>通识模块</span><strong>'+esc(c.module)+'</strong></div>':'')+(c.note?'<div class="detail-row"><span>手册备注</span><strong>'+esc(c.note)+'</strong></div>':'')+'<div class="detail-row"><span>数据来源</span><strong>PDF 第 '+c.page+' 页</strong></div><label class="field">课程代码（可补录）<input data-field="code" data-key="'+c.key+'" value="'+esc(codeOf(c))+'" placeholder="手册未注明"></label><label class="field">学分（可补录）<input type="number" min="0" max="30" step="0.5" data-field="credits" data-key="'+c.key+'" value="'+esc(creditOf(c)??'')+'" placeholder="手册未注明"></label></div>'+
 (en?'<div class="details-section"><h3>个人规划</h3><label class="field">优先级<select data-field="priority" data-key="'+c.key+'"><option value="">未分类</option>'+['P1 优先选','P2 计划选','P3 候补'].map(x=>'<option '+(en.priority===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label class="field">方案备注<textarea rows="4" data-field="note" data-key="'+c.key+'" placeholder="预习、教师评价或选课理由">'+esc(en.note)+'</textarea></label></div>':'')+
 (cs.length?'<div class="details-section"><h3>其他教学班</h3>'+cs.map(x=>'<div class="alternative"><span title="'+esc(times(x))+'">'+x.id+' · '+esc(x.teachers.join('、'))+'</span><button class="btn outline" data-action="'+(en?'switch':'detail')+'" data-key="'+x.key+'" data-from="'+c.key+'">'+(en?'切换':'查看')+'</button></div>').join('')+'</div>':'')
}
const isMobile=()=>window.matchMedia('(max-width:760px)').matches;
function setMobilePane(id){const workspace=document.querySelector('.workspace');workspace.dataset.mobilePane=id;if(id==='library')workspace.classList.remove('lib-closed');if(id==='inspector')workspace.classList.remove('detail-closed');document.querySelectorAll('.mobile-nav button').forEach(b=>{const active=b.dataset.id===id;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))})}
function syncPlanFilter(){const options=[['','全部课程'],['verified','已核验教学班（'+catalog.filter(c=>c.verifiedSection).length+' 班）'],['体育课程','体育课程'],['思政课程','思政课程']];if(state.curriculumEnabled)options.push(['semester4','第 4 学期推荐'],['专业必修课','专业必修课'],['专业选修课','专业选修课'],['通识必修模块','通识必修模块'],['通识选修模块','通识选修模块']);if(!options.some(o=>o[0]===filters.planFilter))filters.planFilter='';$('planFilter').innerHTML=options.map(o=>'<option value="'+esc(o[0])+'">'+esc(o[1])+'</option>').join('');$('planFilter').value=filters.planFilter}
function render(){syncPlanFilter();renderPlans();renderLibrary();renderSchedule();renderInspector()}
function action(el,e){const a=el.dataset.action,k=el.dataset.key,id=el.dataset.id;
 if(a==='mobile-pane'){setMobilePane(id);return}
 if(a==='toggle-curriculum'){snapshot();state.curriculumEnabled=!state.curriculumEnabled;filters.planFilter='';commit(state.curriculumEnabled?'已启用物理学培养方案':'已关闭培养方案');return}
 if(a==='find-plan-course'){closeModal();showCourseSearch(id);return}
 if(a==='curriculum-full'){showCurriculumTable();return}
 if(a==='group'){const q=filters.search||filters.slot||filters.selected||filters.favorite,cs=filtered().filter(c=>groupKey(c)===id);const open=expanded.has(id)||(!collapsed.has(id)&&(q||cs.length===1));if(open){expanded.delete(id);collapsed.add(id)}else{expanded.add(id);collapsed.delete(id)}renderLibrary();return}
 if(a==='plan'){state.active=id;detailKey=null;tab='selected';commit();return}
 if(a==='detail'&&course(k))info(course(k));
 if(a==='fav')favorite(k);
 if(a==='add')add(k);
 if(a==='remove')remove(k);
 if(a==='lock')lock(k);
 if(a==='switch')switchSection(el.dataset.from,k);
 if(a==='slot'){filters.slot={day:Number(el.dataset.day),period:Number(el.dataset.period),week:view==='week'?week:null};$('search').value='';filters.search='';document.querySelector('.workspace').classList.remove('lib-closed');if(isMobile())setMobilePane('library');renderLibrary();renderSchedule()}
 if(a==='clear-slot'){filters.slot=null;renderLibrary();renderSchedule()}
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(el){e.stopPropagation();action(el,e)}});
document.addEventListener('dblclick',e=>{const el=e.target.closest('.section-card');if(el&&!e.target.closest('button'))add(el.dataset.key)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList.contains('section-card'))info(course(e.target.dataset.key));if((e.metaKey||e.ctrlKey)&&e.key==='z'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();undo()}});
$('courseList').addEventListener('pointerover',e=>{const c=e.target.closest('.section-card');if(c&&!dragging&&hoverKey!==c.dataset.key){hoverKey=c.dataset.key;renderSchedule()}});
$('courseList').addEventListener('pointerout',e=>{const c=e.target.closest('.section-card');if(c&&!c.contains(e.relatedTarget)&&!dragging){hoverKey=null;renderSchedule()}});
document.addEventListener('dragstart',e=>{let el=e.target.closest('.section-card,.course-block');if(!el||el.classList.contains('ghost'))return;dragging={key:el.dataset.key,from:el.classList.contains('course-block')?'schedule':'library'};e.dataTransfer.setData('text/plain',dragging.key);e.dataTransfer.effectAllowed=dragging.from==='schedule'?'move':'copy';hoverKey=dragging.from==='library'?dragging.key:null;if(dragging.from==='library')renderSchedule()});
document.addEventListener('dragend',()=>{dragging=null;hoverKey=null;$('schedule').classList.remove('dragover');renderSchedule()});
$('calendarPane').addEventListener('dragover',e=>{if(dragging){e.preventDefault();e.dataTransfer.dropEffect=dragging.from==='library'?'copy':'move';$('schedule').classList.add('dragover')}});
$('calendarPane').addEventListener('dragleave',e=>{if(!$('calendarPane').contains(e.relatedTarget))$('schedule').classList.remove('dragover')});
$('calendarPane').addEventListener('drop',e=>{if(dragging){e.preventDefault();const k=dragging.key;dragging=null;hoverKey=null;$('schedule').classList.remove('dragover');add(k);renderSchedule()}});
$('library').addEventListener('dragover',e=>{if(dragging?.from==='schedule')e.preventDefault()});
$('library').addEventListener('drop',e=>{if(dragging?.from==='schedule'){e.preventDefault();const k=dragging.key;dragging=null;remove(k)}});
$('search').addEventListener('input',e=>{filters.search=e.target.value;collapsed.clear();renderLibrary()});
$('departments').addEventListener('click',e=>{const d=e.target.closest('[data-dept]');if(!d)return;filters.dept=d.dataset.dept;document.querySelectorAll('[data-dept]').forEach(b=>b.classList.toggle('active',b===d));renderLibrary()});
for(const [id,f] of [['campus','campus'],['dayFilter','day'],['moduleFilter','module'],['planFilter','planFilter']])$(id).addEventListener('change',e=>{filters[f]=e.target.value;renderLibrary()});
for(const [id,f] of [['onlyFree','free'],['onlyFavorite','favorite'],['onlySelected','selected']])$(id).addEventListener('change',e=>{filters[f]=e.target.checked;renderLibrary()});
document.querySelectorAll('.inspector-tabs button').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab;renderInspector()}));
$('inspectorContent').addEventListener('change',e=>{const el=e.target,k=el.dataset.key,f=el.dataset.field;if(!f||!course(k))return;snapshot();if(f==='credits'||f==='code'){const m=state.meta[k]??={};if(f==='credits'){if(el.value==='')delete m.credits;else if(Number.isFinite(Number(el.value))&&Number(el.value)>=0&&Number(el.value)<=30)m.credits=Number(el.value);else{toast('请输入 0–30 之间的学分');return}}else m.code=el.value.trim()}else if(entry(k)){entry(k)[f]=el.value}persist();renderSummary();renderLibrary();toast('已保存课程信息')});
for(const [id,v] of [['termView','term'],['weekView','week'],['listView','list']])$(id).addEventListener('click',()=>{view=v;filters.slot=null;renderLibrary();renderSchedule()});
$('weekSelect').innerHTML=Array.from({length:17},(_,i)=>'<option value="'+(i+1)+'">第 '+(i+1)+' 周</option>').join('');
$('weekSelect').addEventListener('change',e=>{week=Number(e.target.value);if(filters.slot){filters.slot.week=week;renderLibrary()}renderSchedule()});
$('newPlan').onclick=()=>makePlan(false);$('copyPlan').onclick=()=>makePlan(true);$('renamePlan').onclick=()=>nameModal('重命名方案',plan().name,n=>{snapshot();plan().name=n;commit('方案已重命名')});
$('deletePlan').onclick=()=>{if(state.plans.length<=1)return;modal('删除方案','删除「'+esc(plan().name)+'」及其中的课程安排？其他方案与收藏将保留。',[{label:'取消',fn:closeModal},{label:'删除',danger:true,fn:()=>{snapshot();state.plans=state.plans.filter(p=>p.id!==plan().id);state.active=state.plans[0].id;detailKey=null;tab='selected';closeModal();commit('方案已删除')}}])};
function undo(){if(!history.length)return;state=history.pop();detailKey=null;tab='selected';commit('已撤销最近操作')}
$('undo').onclick=undo;$('closeModal').onclick=closeModal;
$('toggleLibrary').onclick=()=>document.querySelector('.workspace').classList.add('lib-closed');$('openLibrary').onclick=()=>document.querySelector('.workspace').classList.remove('lib-closed');$('toggleDetails').onclick=()=>document.querySelector('.workspace').classList.add('detail-closed');$('openDetails').onclick=()=>document.querySelector('.workspace').classList.remove('detail-closed');
$('help').onclick=()=>modal('使用指南 · V2.1','<div class="help-content"><p>南开选课规划器是学生制作的非官方课程规划工具，适用于 2026–2027 春季学期。</p><h3>快速开始</h3><ol><li>在课程库筛选开课单位、校区、星期或搜索课程。</li><li>展开教学班，拖入课表或点击「＋」；自动排入手册规定时段。冲突课程可暂时保留。</li><li>使用全学期、指定周、列表视图检查安排；复制方案并比较。</li><li>点击「选课管理 → 培养方案」可选启用物理学培养方案，查看第 4 学期推荐及学分要求。</li></ol><h3>本地数据与分享</h3><p>各浏览器独立保存方案、收藏与备注；同一浏览器配置中的使用者共享本地记录。建议定期导出 JSON 备份，备份文件包含个人备注，请自行选择分享范围。课表图片和 CSV 可单独导出。</p><h3>课程数据</h3><p>'+catalog.length+' 个教学班，覆盖 PHYS、UPEC、IPTD、PETD、MATH、CHEM、STAT。资料更新：2026-12-23；手册缺少的课程代码与学分可自行补录。实际选课、名额和教学安排以教务系统为准。</p></div>',[{label:'关闭',fn:closeModal}]);
$('compare').onclick=()=>{let ss=state.plans.map(p=>stats(selected(p),creditOf));modal('方案比较','<div class="table-wrap"><table class="data-table"><thead><tr><th>指标</th>'+state.plans.map(p=>'<th>'+esc(p.name)+'</th>').join('')+'</tr></thead><tbody>'+[['已选课程','count'],['已知学分','total'],['学分待补','unknown'],['平均周课时','periods'],['平均空闲半天（工作日）','free'],['晚间课程数','evening'],['冲突组数','conflicts']].map(([name,key])=>'<tr><th>'+name+'</th>'+ss.map(s=>'<td>'+s[key]+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="notice">空闲半天以周一至周五的 1–6 节、7–10 节为单位；统计为 17 周平均值。</p>',[{label:'关闭',fn:closeModal}])};
function download(name,filename,type){const blob=new Blob([name],{type});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function exportJSON(){download(JSON.stringify(state,null,2),'NKU-选课方案备份.json','application/json');toast('已导出完整方案备份');closeModal()}
const csvField=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
function exportCSV(){const cols=['选课序号','课程代码','课程名','开课单位','授课教师','学分','培养方案类别','推荐修读学期','允许期中退课','元数据来源','优先级','课程安排','备注'];const lines=selected().map(c=>[c.id,codeOf(c),c.name,c.dept,c.teachers.join('、'),creditOf(c),state.curriculumEnabled?c.curriculumCategory||'':'',state.curriculumEnabled?c.recommendedSemester||'':'',typeof c.withdrawAllowed==='boolean'?(c.withdrawAllowed?'是':'否'):'未注明',c.metadataSource||'',entry(c.key).priority,c.sessions.map(s=>days[s.day]+' '+s.start+'–'+s.end+'节 '+s.weekText+'周 '+s.location).join('; '),entry(c.key).note]);download('\ufeff'+[cols,...lines].map(r=>r.map(csvField).join(',')).join('\r\n'),plan().name+'-选课清单.csv','text/csv;charset=utf-8');toast('已导出课程清单');closeModal()}
function exportPNG(){const c=document.createElement('canvas'),W=1800,H=1260+selected().filter(x=>!x.sessions.length).length*18;c.width=W;c.height=H;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.font='bold 38px sans-serif';ctx.fillStyle='#432953';ctx.fillText('南开选课规划器 · '+plan().name,45,65);ctx.font='22px sans-serif';ctx.fillStyle='#756783';ctx.fillText('2026–2027 春季学期 · '+(view==='week'?'第 '+week+' 周':'全学期'),45,100);const x0=88,y0=155,cw=(W-x0-45)/7,rh=74;const colors={PHYS:['#e8dff3','#653a83'],UPEC:['#dff0e7','#307851'],IPTD:['#f6e7cd','#92601b'],PETD:['#dcecfb','#286897'],MATH:['#e5e7fb','#414b9b'],CHEM:['#fbe4da','#a04b30'],STAT:['#d9efed','#237b76']};ctx.fillStyle='#efedf3';ctx.fillRect(45,110,W-90,45);ctx.font='bold 22px sans-serif';ctx.textAlign='center';days.slice(1).forEach((d,i)=>ctx.fillText(d,x0+(i+.5)*cw,140));for(let p=0;p<14;p++){ctx.fillStyle=p<6?'#f5f0e5':p<10?'#edf4ee':'#f5eaf1';ctx.fillRect(45,y0+p*rh,43,rh);ctx.fillStyle='#564f60';ctx.fillText(String(p+1),66,y0+p*rh+42);ctx.strokeStyle='#dedce4';ctx.beginPath();ctx.moveTo(x0,y0+p*rh);ctx.lineTo(W-45,y0+p*rh);ctx.stroke()}ctx.textAlign='left';const list=selected(),cfKeys=new Set(pairs(list).flatMap(x=>[x.a.key,x.b.key]));for(let d=1;d<=7;d++){const x=x0+(d-1)*cw;ctx.strokeStyle='#dedce4';ctx.beginPath();ctx.moveTo(x,y0);ctx.lineTo(x,y0+14*rh);ctx.stroke();const blocks=lanes(list.flatMap(a=>mergedBlocks(a,view==='week'?week:null)).filter(b=>b.day===d));for(const b of blocks){const bx=x+b.lane*cw/b.lanes+3,by=y0+(b.start-1)*rh+3,bw=cw/b.lanes-6,bh=(b.end-b.start+1)*rh-6;const [fill,ink]=cfKeys.has(b.course.key)?['#fae0e2','#963e44']:colors[b.course.dept];ctx.fillStyle=fill;ctx.fillRect(bx,by,bw,bh);ctx.save();ctx.beginPath();ctx.rect(bx+5,by+4,bw-10,bh-8);ctx.clip();ctx.fillStyle=ink;ctx.font='bold 18px sans-serif';let text='',yy=by+25;for(const ch of b.course.name){if(ctx.measureText(text+ch).width>bw-14){ctx.fillText(text,bx+8,yy);yy+=22;text=ch}else text+=ch}if(text){ctx.fillText(text,bx+8,yy);yy+=24}ctx.font='15px sans-serif';ctx.fillText(b.course.id+' · '+b.teachers.join('、'),bx+8,yy);ctx.fillText(compactWeeks(b.weeks),bx+8,yy+20);ctx.fillText(b.rooms.join(' / '),bx+8,yy+40);ctx.restore()}}ctx.fillStyle='#70667b';ctx.font='19px sans-serif';ctx.fillText('待定课程：'+list.filter(c=>!c.sessions.length).map(c=>c.name+' '+c.id).join('、'),45,y0+14*rh+40);c.toBlob(blob=>{if(!blob){toast('导出图片失败');return}const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=plan().name+'-课表.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)},'image/png');closeModal()}
$('exports').onclick=()=>{modal('备份与导出','<div class="modal-options"><button id="outJson"><strong>导出 JSON 备份</strong><small>全部方案、收藏、补录信息和个人备注</small></button><button id="inJson"><strong>导入 JSON 备份</strong><small>恢复此规划器生成的方案数据</small></button><button id="outCsv"><strong>导出当前方案 CSV</strong><small>选课序号、教学安排与个人备注</small></button><button id="outPng"><strong>导出课表 PNG</strong><small>当前课表视图的可分享图片</small></button></div>',[{label:'关闭',fn:closeModal}]);$('outJson').onclick=exportJSON;$('outCsv').onclick=exportCSV;$('outPng').onclick=exportPNG;$('inJson').onclick=()=>$('importFile').click()};
function validate(s){return validatePlannerState(s,byKey)}
$('importFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const s=validate(JSON.parse(await f.text()));if(!s)throw Error('格式无效');modal('恢复备份','将用备份中的 '+s.plans.length+' 份方案替换当前保存内容。',[{label:'取消',fn:closeModal},{label:'恢复',primary:true,fn:()=>{snapshot();state=s;detailKey=null;tab='selected';closeModal();commit('备份恢复成功')}}])}catch{toast('无法读取备份，请选择有效的 JSON 文件')}});
async function init(){try{const response=await fetch('./courses.json');if(!response.ok)throw Error(response.status);catalog=await response.json();try{const r=await fetch('./curriculum.json');if(r.ok)curriculum=await r.json()}catch(e){console.warn('培养方案暂未载入',e)}catalog.sort((a,b)=>DEPARTMENTS.indexOf(a.dept)-DEPARTMENTS.indexOf(b.dept)||a.name.localeCompare(b.name,'zh-CN')||a.id.localeCompare(b.id));byKey=new Map(catalog.map(c=>[c.key,c]));state=validate(state)||defaultState();$('moduleFilter').innerHTML='<option value="">不限</option>'+unique(catalog.map(c=>c.module).filter(Boolean)).sort().map(m=>'<option>'+esc(m)+'</option>').join('');persist();render()}catch(e){$('courseList').innerHTML='<p class="empty">课程数据库暂时无法加载。<br>请刷新页面重试。</p>';console.error(e)}}
init();
