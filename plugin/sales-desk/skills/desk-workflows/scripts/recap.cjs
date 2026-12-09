/* Pure rolling-recap planner and append-only checkpoint reducer. No I/O or sends. */
const crypto=require('node:crypto');
const rules=require('./rules.cjs');
const journey=require('./journey.cjs');
const {recapKpis,kpiTable}=require('../../desk-report/scripts/lib/recap-kpis.cjs');
const {sanitizeFreeText}=require('../../desk-report/scripts/lib/sanitize.cjs');
const fail=(ok,message)=>{if(!ok)throw Error(message);};
const text=x=>typeof x==='string'&&!!x.trim();
const token=x=>text(x)&&/^[A-Za-z0-9:_-]{1,160}$/.test(x);
const canonical=x=>typeof x==='string'?x.normalize('NFC').trim().toLocaleLowerCase('en-US'):'';
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const instant=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(x)&&rules.date(x.slice(0,10))&&Number.isFinite(Date.parse(x))&&+x.slice(11,13)<24&&+x.slice(14,16)<60&&+x.slice(17,19)<60;
function zone(value){try{new Intl.DateTimeFormat('en-US',{timeZone:value}).format();}catch{throw Error('Confirm the reporting time zone.');}fail(text(value),'Confirm the reporting time zone.');return value;}
function day(value,timeZone){return new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));}
function identity(actor,operators){const names=Array.isArray(operators)?operators:[];const hits=names.filter(n=>canonical(n)===canonical(actor));fail(hits.length===1,'Use your authenticated operator identity from the roster.');return hits[0];}
function readReceipt(read){fail(read?.status==='ok'&&read.complete===true&&['Interactions','People','Tasks'].every(t=>read.tabs?.includes(t))&&instant(read.completed_at)&&text(read.sheet_id)&&['training','live'].includes(read.mode),'Complete current sheet reads are required. Recap coverage is unavailable.');return read;}
function payload(row){try{return JSON.parse(row.workflow_json||'null');}catch{fail(!/"kind"\s*:\s*"recap"/.test(row.workflow_json||''),'Recap checkpoint is unreadable. Owner repair required.');return null;}}
const keys=['version','kind','operator','sheet_id','mode','report_id','operation_id','predecessor','from','through','time_zone','revision','revises','sources','commitments','draft','draft_hash','context_hash'];
const rowKeys=['interaction_id','timestamp','logged_at','channel','record_type','event','logged_by','source_key','summary','workflow_json'];
const manifestEntry=s=>s&&Object.keys(s).length===2&&token(s.id)&&digest(s.hash);
function validAttribution(v,operator,operators){
 if(!v||Object.keys(v).length!==5||!['logged','visit owner','task owner'].includes(v.kind)||v.responsible!==operator||!operators.includes(v.recorded_by))return false;
 if(v.kind==='logged')return v.recorded_by===operator&&v.reference===''&&v.task===null;
 if(!token(v.reference))return false;
 if(v.kind==='visit owner')return v.task===null;
 const t=v.task;return t&&Object.keys(t).length===6&&t.task_id===v.reference&&t.owner===operator&&['open','done','cancelled'].includes(t.status)&&['person_id','opened_interaction_id','closed_interaction_id'].every(k=>typeof t[k]==='string');
}
function contextProof(source,rows,v,operators){
 if(source.attribution.kind==='logged')return;
 const raw=rows.find(r=>r.interaction_id===source.id),ids=new Set(source.dependencies.map(d=>d.id));
 const prior=rows.filter(r=>ids.has(r.interaction_id)),effective=rules.effective([...prior,raw]).find(r=>r.interaction_id===source.id)||raw;
 const lineage=new Set();let ancestor=raw;while(ancestor?.record_type==='correction'){ancestor=rows.find(r=>r.interaction_id===ancestor.corrects_interaction_id);fail(ancestor&&!lineage.has(ancestor.interaction_id),'Recap correction proof is missing or cyclic.');lineage.add(ancestor.interaction_id);}
 if(source.attribution.kind==='visit owner'){
  const event=payload(effective),before=journey.state(prior.filter(r=>!lineage.has(r.interaction_id)),effective.person_id,{today:day(v.through,v.time_zone),now:v.through,timeZone:v.time_zone});
  fail(event?.kind==='journey'&&event.tour_id===source.attribution.reference&&(event.owner||before.tours.find(t=>t.tour_id===event.tour_id)?.owner)===v.operator,'Recap visit responsibility is unverified.');
  journey.validate(event,{owners:operators,today:day(v.through,v.time_zone),actor:source.attribution.recorded_by,state:before,now:v.through,timeZone:v.time_zone});
 }else{
  const t=source.attribution.task,links=new Set([source.id,...source.dependencies.map(d=>d.id)]);
  fail(t.person_id===(effective.person_id||'')&&((effective.event==='task_opened'&&links.has(t.opened_interaction_id))||(effective.event==='task_done'&&t.status==='done'&&links.has(t.closed_interaction_id))||(effective.event==='task_cancelled'&&t.status==='cancelled'&&links.has(t.closed_interaction_id))),'Recap task responsibility is unverified.');
 }
}
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function validate(value,{actor,operators,pending=false}={}){
 fail(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length+(Object.hasOwn(value,'kpis')?1:0)&&Object.keys(value).every(k=>keys.includes(k)||k==='kpis'),'Invalid recap checkpoint fields.');
 if(Object.hasOwn(value,'kpis'))fail(value.kpis&&Object.keys(value.kpis).sort().join(',')==='assigned_visits_booked,assigned_visits_completed,conversations,followups,from,operator,through,timeZone,unsupported'&&value.kpis.from===value.from&&value.kpis.operator===value.operator&&value.kpis.through===value.through&&value.kpis.timeZone===value.time_zone&&['conversations','followups','assigned_visits_booked','assigned_visits_completed'].every(k=>value.kpis[k]===null||Number.isInteger(value.kpis[k])&&value.kpis[k]>=0)&&hash(value.kpis.unsupported)===hash(['New leads logged','Virtual/on-site split']),'Invalid recap KPI snapshot.');
 fail(value.version===1&&value.kind==='recap'&&value.operator===identity(actor,operators),'A recap checkpoint belongs only to the authenticated operator.');
 fail(text(value.sheet_id)&&['live','training'].includes(value.mode)&&token(value.report_id)&&token(value.operation_id)&&(!value.predecessor||token(value.predecessor))&&(!value.revises||token(value.revises)),'Invalid recap identity or desk.');
 fail(instant(value.from)&&instant(value.through)&&Date.parse(value.from)<Date.parse(value.through),'Confirm an explicit recap start before its end.');zone(value.time_zone);
 fail(Number.isInteger(value.revision)&&value.revision>=1&&digest(value.draft_hash)&&digest(value.context_hash),'Invalid recap revision or generation evidence.');
 fail(Array.isArray(value.sources)&&value.sources.every(s=>s&&Object.keys(s).length===4&&token(s.id)&&digest(s.hash)&&validAttribution(s.attribution,value.operator,operators)&&Array.isArray(s.dependencies)&&s.dependencies.every(manifestEntry)&&new Set(s.dependencies.map(d=>d.id)).size===s.dependencies.length)&&new Set(value.sources.map(s=>s.id)).size===value.sources.length,'Invalid recap source manifest.');
 fail(Array.isArray(value.commitments)&&value.commitments.every(c=>c&&Object.keys(c).length===5&&['buyer','task','owner','due','time'].every(k=>typeof c[k]==='string')&&c.owner===value.operator&&(!c.due||rules.date(c.due))&&(!c.time||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(c.time))&&['buyer','task'].every(k=>sanitizeFreeText(c[k])===c[k])),'Invalid or unsafe recap commitments.');
 fail(pending&&value.draft===''&&value.draft_hash==='0'.repeat(64)||text(value.draft)&&value.draft.length<=20000&&hash(value.draft)===value.draft_hash&&value.draft.split(/\r?\n/).every(line=>sanitizeFreeText(line)===line.trim()),'Invalid or unsafe saved recap text. Owner repair required.');
 // A single Sheet cell must fit without truncation. Never consume a partial list.
 fail(JSON.stringify(value).length<=45000,'Recap is too large for a reliable checkpoint. Choose a shorter first interval.');
 return value;
}
function validateRow(row,v,options){
 validate(v,{...options,actor:v.operator});
 fail(token(row.interaction_id)&&row.record_type==='decision'&&row.event==='note'&&row.channel==='chat note'&&row.logged_by===v.operator&&row.source_key===`recap:${v.operation_id}`&&row.summary==='Sales recap generated.'&&row.timestamp===v.through&&instant(row.logged_at)&&Date.parse(row.logged_at)>=Date.parse(v.through),'Invalid recap decision receipt.');
 for(const [key,value] of Object.entries(row))fail(rowKeys.includes(key)||key==='_row'||value===''||value==null,'A recap receipt cannot carry business fields.');
 for(const key of ['person_id','partner_id','unit_id','stage','unit_status','deposit_date','next_step','next_step_due','corrects_interaction_id','duplicate_person_id','survivor_person_id','source_text','source_link'])fail(!row[key],'A recap receipt cannot change buyer, task or unit facts.');
}
function state(rows,{actor,operators,sheet_id,mode}={}){
 fail(Array.isArray(rows),'Read the complete Interactions tab in physical append order.');
 const allRows=new Map(rows.map(r=>[r.interaction_id,r]));
 const operator=identity(actor,operators),seen=new Set(),reports=new Map(),accepted=new Map(),operations=new Map();let cursor=null;
 for(const row of rows){
  fail(token(row.interaction_id)&&!seen.has(row.interaction_id),'Interaction IDs are missing or duplicated. Owner repair required.');seen.add(row.interaction_id);
  const v=payload(row);fail(!(String(row.source_key||'').startsWith('recap:')||row.summary==='Sales recap generated.')||v?.kind==='recap','Recap checkpoint is incomplete. Reconcile its pending write.');if(v?.kind!=='recap')continue;
  // Validate all receipt envelopes, then select this operator and exact desk.
  validateRow(row,v,{operators});
  fail(v.sheet_id===sheet_id&&v.mode===mode,'Recap checkpoint belongs to another desk. Owner repair required.');
  for(const source of v.sources)fail(canonical(allRows.get(source.id)?.logged_by)===canonical(source.attribution.recorded_by),'Recap source attribution changed. Owner repair required.');
  for(const source of v.sources.flatMap(s=>[s,...s.dependencies])){const original=allRows.get(source.id);fail(original&&seen.has(source.id)&&source.id!==row.interaction_id&&payload(original)?.kind!=='recap'&&sourceHash(original)===source.hash,'Recap source history changed. Owner repair required.');}
  for(const source of v.sources)contextProof(source,rows,v,operators);
  if(v.operator!==operator)continue;
  const priorOp=operations.get(v.operation_id);
  if(priorOp){fail(hash(priorOp.value)===hash(v),'Recap operation conflicts. Owner repair required.');continue;}
  const item={id:row.interaction_id,value:v};operations.set(v.operation_id,item);
  if(v.revision===1){
   if(v.revises||v.predecessor!==(cursor?.id||''))continue; // concurrent fork loses to first physical append
   fail(!reports.has(v.report_id),'Report identity was reused. Owner repair required.');
   if(cursor)fail(v.from===cursor.value.through,'Recap intervals do not join. Owner repair required.');
   const consumed=new Set([...accepted.values()].flatMap(r=>r.value.sources.map(s=>s.id)));
   fail(v.sources.every(s=>!consumed.has(s.id)),'Recap sources were consumed twice. Owner repair required.');
   cursor=item;reports.set(v.report_id,item);accepted.set(item.id,item);
  }else{
   const prior=reports.get(v.report_id);
   if(!prior||v.revises!==prior.id)continue;
   fail(v.revision===prior.value.revision+1&&['from','through','time_zone','predecessor','context_hash'].every(k=>v[k]===prior.value[k])&&hash(v.sources)===hash(prior.value.sources)&&hash(v.commitments)===hash(prior.value.commitments)&&(!prior.value.kpis||hash(v.kpis)===hash(prior.value.kpis)),'A correction must preserve its report interval and extraction.');
   reports.set(v.report_id,item);accepted.set(item.id,item);
  }
 }
 return {operator,cursor,reports,accepted,operations};
}
function logRange(value,timeZone){
 if(instant(value))return {from:Date.parse(value),to:Date.parse(value),coarse:false};
 fail(rules.date(value),'Activity has no reliable logged date. Owner repair required.');
 // Compare coarse dates as local days, never pretend they are midnight instants.
 return {date:value,coarse:true};
}
// Hash every mapped nonblank value; physical position and blank representation are not facts.
const sourceHash=row=>hash(Object.fromEntries(Object.keys(row).filter(k=>k!=='_row'&&row[k]!==''&&row[k]!=null).sort().map(k=>[k,row[k]])));
const context=(people,tasks)=>({people:people.map(p=>({person_id:p.person_id,name:p.name})),tasks:tasks.map(t=>Object.fromEntries(['task_id','person_id','owner','task','due_date','due_time','status','opened_interaction_id','closed_interaction_id','closed_by'].map(k=>[k,t[k]??''])))});
function plan(input){
 const {rows,tasks,people,actor,operators,timeZone,firstStart,reportId,operationId,reopenId}=input;
 const read=readReceipt(input.read);zone(timeZone);fail(Array.isArray(tasks)&&Array.isArray(people),'Read current buyers and commitments.');
 const current=state(rows,{actor,operators,...read});
 fail(token(operationId),'Keep a stable recap operation identity across retries.');
 const reopening=reopenId?current.reports.get(reopenId):null;fail(!reopenId||reopening,'Choose an existing recap to correct.');
 const cursor=current.cursor,from=reopening?.value.from||cursor?.value.through||firstStart,through=reopening?.value.through||read.completed_at;
 if(!from)return {needs_start:true,question:'When should your first recap begin?'};
 fail(instant(from)&&Date.parse(from)<Date.parse(through),'Confirm the first recap start with its time zone, before the completed read.');
 const occurrence=row=>{const seen=new Set();while(row&&!row.timestamp&&row.record_type==='correction'){fail(!seen.has(row.interaction_id),'Correction history cycles. Owner repair required.');seen.add(row.interaction_id);row=rows.find(r=>r.interaction_id===row.corrects_interaction_id);}return row?.timestamp;};
 const dependencies=row=>{const out=[],seen=new Set([row.interaction_id]);while(row?.record_type==='correction'){const parent=rows.find(r=>r.interaction_id===row.corrects_interaction_id);fail(parent&&!seen.has(parent.interaction_id),'Correction history is missing or cyclic. Owner repair required.');seen.add(parent.interaction_id);out.push(parent);row=parent;}return out;};
 const scope=new Map(),coverage_gaps=[];
 function attribution(row,index){
  const recorded=operators.filter(n=>canonical(n)===canonical(row.logged_by));
  if(canonical(row.logged_by)===canonical(current.operator))return {attribution:{kind:'logged',recorded_by:current.operator,responsible:current.operator,reference:'',task:null},dependencies:dependencies(row)};
  const prior=rows.slice(0,index),ancestors=dependencies(row),effective=rules.effective([...prior,row]).find(r=>r.interaction_id===row.interaction_id)||row,v=payload(effective);
  if(v?.kind==='journey'&&v.type?.startsWith('tour_')){
   const original=ancestors.at(-1)||row,eventPrior=rows.slice(0,rows.findIndex(r=>r.interaction_id===original.interaction_id));
   const related=eventPrior.filter(r=>{const x=payload(r);return r.person_id===effective.person_id&&x?.kind==='journey'&&x.tour_id===v.tour_id;});
   const before=journey.state(eventPrior,effective.person_id,{today:day(read.completed_at,timeZone),now:read.completed_at,timeZone});
   const responsible=v.owner||before.tours.find(t=>t.tour_id===v.tour_id)?.owner;
   if(canonical(responsible)!==canonical(current.operator))return null;
   try{fail(recorded.length===1,'Unknown recorder.');journey.validate(v,{owners:operators,today:day(read.completed_at,timeZone),actor:recorded[0],state:before,now:read.completed_at,timeZone});}
   catch{coverage_gaps.push('An assigned visit has unverified context; confirm its outcome before describing it.');return null;}
   const deps=[...ancestors,...related.flatMap(r=>[r,...dependencies(r)])];
   return {attribution:{kind:'visit owner',recorded_by:recorded[0],responsible:current.operator,reference:v.tour_id,task:null},dependencies:[...new Map(deps.map(r=>[r.interaction_id,r])).values()]};
  }
  const ids=new Set([row.interaction_id,...ancestors.map(r=>r.interaction_id)]),matched=tasks.filter(t=>canonical(t.owner)===canonical(current.operator)&&t.person_id===effective.person_id&&((effective.event==='task_opened'&&ids.has(t.opened_interaction_id))||(['task_done','task_cancelled'].includes(effective.event)&&ids.has(t.closed_interaction_id))));
  if(!matched.length)return null;
  const task=matched[0],validStatus=effective.event==='task_done'?task.status==='done':effective.event==='task_cancelled'?task.status==='cancelled':['open','done','cancelled'].includes(task.status);
  if(matched.length!==1||recorded.length!==1||!token(task.task_id)||tasks.filter(t=>t.task_id===task.task_id).length!==1||!validStatus){coverage_gaps.push('An assigned task has unverified context; confirm its outcome before describing it.');return null;}
  return {attribution:{kind:'task owner',recorded_by:recorded[0],responsible:current.operator,reference:task.task_id,task:{task_id:task.task_id,person_id:task.person_id||'',owner:current.operator,status:task.status,opened_interaction_id:task.opened_interaction_id||'',closed_interaction_id:task.closed_interaction_id||''}},dependencies:ancestors};
 }

 const priorReports=[...current.accepted.values()].filter(r=>r.value.revision===1);
 const first=priorReports[0]?.value.from||from,consumed=new Set(priorReports.flatMap(r=>r.value.sources.map(s=>s.id)));
 let selected=[];
 if(reopening){
  for(const s of reopening.value.sources){const row=rows.find(r=>r.interaction_id===s.id);fail(row&&sourceHash(row)===s.hash,'Original recap source changed or is missing. Owner repair required.');selected.push(row);scope.set(row.interaction_id,{attribution:s.attribution,dependencies:s.dependencies.map(d=>rows.find(r=>r.interaction_id===d.id))});}
 }else for(const [index,row] of rows.entries()){
  if(payload(row)?.kind==='recap'||consumed.has(row.interaction_id))continue;
  const related=attribution(row,index);if(!related)continue;
  const logged=logRange(row.logged_at,timeZone);
  const at=occurrence(row);
  fail(instant(at)||rules.date(at),'Activity occurrence date is unavailable. Owner repair required.');
  const inScope=logged.coarse?logged.date>=day(first,timeZone):logged.from>=Date.parse(first);
  const occurred=instant(at)?Date.parse(at)>=Date.parse(first):at>=day(first,timeZone);
  if(!inScope&&!occurred)continue;
  fail(logged.coarse?logged.date<=day(read.completed_at,timeZone):logged.from<=Date.parse(read.completed_at),'Activity is logged after the completed source read. Refresh before generating.');
  selected.push(row);scope.set(row.interaction_id,related);
 }
 const selectedIds=new Set(selected.map(r=>r.interaction_id));
 // Resolve corrections against full history, but only the frozen extracted rows
 // may replace a fact. A later append remains for the next new recap.
 const required=new Set(selected.flatMap(r=>scope.get(r.interaction_id).dependencies.map(d=>d.interaction_id)));
 const history=rows.filter(r=>r.record_type!=='correction'||selectedIds.has(r.interaction_id)||required.has(r.interaction_id));
 const effective=rules.effective(history).filter(r=>selectedIds.has(r.interaction_id));
 const names=new Map(people.map(p=>[p.person_id,sanitizeFreeText(p.name)]));
 const describe=r=>({id:r.interaction_id,buyer:names.get(r.person_id)||'',event:r.event,record_type:r.record_type,summary:sanitizeFreeText(r.summary),next_step:sanitizeFreeText(r.next_step),due:r.next_step_due||'',occurred_at:r.timestamp,catch_up:instant(r.timestamp)?Date.parse(r.timestamp)<Date.parse(from):r.timestamp<day(from,timeZone),coarse_logged:!instant(rows.find(raw=>raw.interaction_id===r.interaction_id)?.logged_at),attribution:scope.get(r.interaction_id).attribution});
 const activity=effective.filter(r=>scope.get(r.interaction_id).attribution.kind==='logged').map(describe);
 const attributed_context=effective.filter(r=>scope.get(r.interaction_id).attribution.kind!=='logged').map(describe);
 const commitments=reopening?.value.commitments||tasks.filter(t=>canonical(t.owner)===canonical(current.operator)&&t.status==='open').map(t=>({buyer:names.get(t.person_id)||'',task:sanitizeFreeText(t.task),owner:current.operator,due:t.due_date||'',time:t.due_time||''}));
 const sources=selected.map(r=>({id:r.interaction_id,hash:sourceHash(r),dependencies:scope.get(r.interaction_id).dependencies.map(d=>({id:d.interaction_id,hash:sourceHash(d)})),attribution:scope.get(r.interaction_id).attribution}));
 const kpis=reopening?.value.kpis||recapKpis({effective,history,tasks,operator:current.operator,sources,operators,consumed,coverage_gaps,journey,timeZone,from,through});
 const value={kpis,version:1,kind:'recap',operator:current.operator,sheet_id:read.sheet_id,mode:read.mode,report_id:reopening?.value.report_id||reportId,operation_id:operationId,predecessor:reopening?reopening.value.predecessor:(cursor?.id||''),from,through,time_zone:reopening?.value.time_zone||timeZone,revision:reopening?reopening.value.revision+1:1,revises:reopening?.id||'',sources,commitments,draft:'',draft_hash:'0'.repeat(64),context_hash:reopening?.value.context_hash||hash(context(people,tasks))};
 validate(value,{actor:current.operator,operators,pending:true});
 return {value,kpis,activity,attributed_context,coverage_gaps,commitments,...(reopening?{draft:reopening.value.draft}:{}),context_hash:hash(context(people,tasks)),extracted_at:read.completed_at};
}
// Review produces a detached, serializable binding. Keep it across Save-time reads;
// recalculating a plan must never approve a different interval with an old email.
function review(extraction,{draft}={}){
 fail(extraction?.value&&text(draft),'Complete the email before reviewing it.');
 fail(hash(extraction.value.kpis)===hash(extraction.kpis),'The KPI snapshot changed. Generate and review again.');
 fail(draft.includes(kpiTable(extraction.kpis)),'Include the deterministic KPI table in the reviewed email.');
 const value={...extraction.value,draft,draft_hash:hash(draft)};
 return JSON.parse(JSON.stringify({value,kpis:extraction.kpis,extracted_at:extraction.extracted_at,context_hash:extraction.context_hash,binding:hash({value,kpis:extraction.kpis,extracted_at:extraction.extracted_at,context_hash:extraction.context_hash})}));
}
async function prepare(extraction,{rows,tasks,people,read,actor,operators,draft,reviewed,approved=false,generated=false,interactionId,loggedAt}={}){
 const {scanData,scanIds}=await import('../../desk-report/scripts/lib/privacy.js');
 fail(scanData(draft).length===0&&scanIds(String(draft),'recap').length===0,'Remove contacts, links and record identifiers from the recap.');
 readReceipt(read);fail(approved===true&&generated===true&&text(draft),'Review the complete email and approve Save before recording generation.');
 fail(extraction?.value,'Complete the recap extraction first.');
 const v={...extraction.value,draft,draft_hash:hash(draft)};
 fail(reviewed&&reviewed.binding===hash({value:v,kpis:extraction.kpis,extracted_at:extraction.extracted_at,context_hash:extraction.context_hash})&&hash(reviewed.value)===hash(v),'The reviewed email or extraction changed. Show the complete preview and approve it again.');
 validate(v,{actor:identity(actor,operators),operators});
 fail(read.sheet_id===v.sheet_id&&read.mode===v.mode&&Date.parse(read.completed_at)>=Date.parse(extraction.extracted_at),'Refresh the same desk before saving.');
 const current=state(rows,{actor,operators,...read}),existing=current.operations.get(v.operation_id);
 if(existing){fail(hash(existing.value)===hash(v),'This retry differs from the original recap. Reconcile before saving.');return {existing:existing.id,accepted:current.accepted.has(existing.id)};}
 fail(v.revision===1?v.predecessor===(current.cursor?.id||''):current.reports.get(v.report_id)?.id===v.revises,'Another recap was generated first. Review that result before continuing.');
 fail(hash(context(people,tasks))===extraction.context_hash,'Buyer names or commitments changed. Refresh the draft and approve it again.');
 for(const s of v.sources.flatMap(s=>[s,...s.dependencies])){const row=rows.find(r=>r.interaction_id===s.id);fail(row&&sourceHash(row)===s.hash,'Extracted activity changed. Refresh the draft and approve it again.');}
 const row={interaction_id:interactionId,timestamp:v.through,logged_at:loggedAt,channel:'chat note',record_type:'decision',event:'note',logged_by:v.operator,source_key:`recap:${v.operation_id}`,summary:'Sales recap generated.',workflow_json:JSON.stringify(v)};
 validateRow(row,v,{operators});return {row};
}
function verify(row,rows,options){
 const read=readReceipt(options?.read);
 fail(read.sheet_id===options.sheet_id&&read.mode===options.mode,'Verify the same desk checkpoint.');
 const current=state(rows,options),actual=rows.find(r=>r.interaction_id===row.interaction_id);
 fail(actual&&rowKeys.every(k=>(actual[k]??'')===(row[k]??'')),'Recap checkpoint write is unverified. Keep the draft; reconcile before retrying.');
 const accepted=current.accepted.has(row.interaction_id);
 return {verified:accepted,conflict:!accepted,report:accepted?current.reports.get(payload(row).report_id):current.cursor};
}
module.exports={plan,review,prepare,verify,state,validate,sourceHash,kpiTable};
