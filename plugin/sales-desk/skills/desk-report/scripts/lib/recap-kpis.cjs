/* Deterministic recap measures. Same effective source manifest as the reviewed email.
   No I/O, source-text inference, ownership-as-performance, or current overdue arithmetic. */
function recapKpis({effective,history,tasks,operator,sources,operators,consumed=new Set(),coverage_gaps=[],journey,timeZone,from,through}) {
 const selected=new Set(sources.map(s=>s.id)), rawById=new Map(history.map(r=>[r.interaction_id,r]));
 const canonical=value=>typeof value==='string'?value.normalize('NFC').trim().toLocaleLowerCase('en-US'):'';
 const rosterIdentity=value=>{const hits=operators.filter(n=>canonical(n)===canonical(value));return hits.length===1?hits[0]:null;};
 const own=r=>rosterIdentity(r.logged_by)===operator;
 const seen=new Set(), conversations=new Set(), completed=new Set(), booked=new Set(), visitsDone=new Set();
 let taskUnknown=false,bookingUnknown=coverage_gaps.length>0,completionUnknown=coverage_gaps.length>0;
 for(const r of effective){
  if(!selected.has(r.interaction_id))continue;
  let v;try{v=JSON.parse(r.workflow_json||'null');}catch{v=null;}
  // Effective rows retain touch/decision after correction. Follow the raw audit
  // ancestry: corrections update narrative but never repeat a consumed fact.
  let original=rawById.get(r.interaction_id),reported=false;
  const lineage=new Set();
  while(original?.record_type==='correction'){
   if(lineage.has(original.interaction_id))throw Error('Correction history cycles.');
   lineage.add(original.interaction_id);
   original=rawById.get(original.corrects_interaction_id);
   if(original&&consumed.has(original.interaction_id))reported=true;
  }
  if(reported)continue;
  const key=v?.event_id||original?.source_key||original?.interaction_id||r.interaction_id;
  if(seen.has(key))continue;seen.add(key);
  if(own(original||r)&&r.person_id&&r.record_type==='touch'&&!['owner_set','task_opened','task_reassigned','task_done','task_cancelled'].includes(r.event))conversations.add(key);
  if(r.event==='task_done'){
   const matches=tasks.filter(t=>t.status==='done'&&t.person_id===(r.person_id||'')&&t.closed_interaction_id===r.interaction_id);
   const recorder=rosterIdentity(r.logged_by),closer=rosterIdentity(matches[0]?.closed_by);
   if(matches.length!==1||!recorder||!closer||recorder!==closer){taskUnknown=true;continue;}
   if(closer===operator)completed.add(matches[0].task_id);
  }
  if(v?.kind!=='journey'){if(r.event==='tour_booked')bookingUnknown=true;if(r.event==='tour_completed')completionUnknown=true;}
  if(v?.kind==='journey'&&['tour_booked','tour_completed'].includes(v.type)){
   const at=history.findIndex(x=>x.interaction_id===r.interaction_id);
   const prior=history.slice(0,at+1).filter(x=>x.person_id===r.person_id);
   // Only accepted journey reducer events count. Retries/reschedules/recaps do not.
   const J=journey;
   const state=J.state(prior,r.person_id,{today:new Intl.DateTimeFormat('en-CA',{timeZone}).format(new Date(through)),now:through,timeZone});
   const tour=state.tours.find(t=>t.tour_id===v.tour_id);
   if(!tour){if(v.type==='tour_booked')bookingUnknown=true;else completionUnknown=true;continue;}
   if(tour.event_id!==v.event_id)continue;
   // A responsible owner is reported as assigned context, never performed work.
   if(tour.owner===operator){if(v.type==='tour_booked')booked.add(v.tour_id);else if(tour.status==='completed'){if(tour.timing_issue)completionUnknown=true;else visitsDone.add(v.tour_id);}}
  }
 }
 return {operator,from,through,timeZone,conversations:conversations.size,followups:taskUnknown?null:completed.size,assigned_visits_booked:bookingUnknown?null:booked.size,assigned_visits_completed:completionUnknown?null:visitsDone.size,unsupported:['New leads logged','Virtual/on-site split']};
}
function kpiTable(kpis) {
 const count=x=>x==null?'Unavailable':String(x);
 return [`${kpis.operator}: ${kpis.from} to ${kpis.through} (${kpis.timeZone})`,'| Logged activity | Count |','| --- | ---: |',
  ...[['Buyer conversations logged',kpis.conversations],['Task completions recorded',kpis.followups],['Assigned visits booked',kpis.assigned_visits_booked],['Assigned visits completed',kpis.assigned_visits_completed]].map(([label,value])=>`| ${label} | ${count(value)} |`),
  'New-lead creation and virtual/on-site breakdown unavailable. Assigned visits show responsibility, not who performed them.'].join('\n');
}
module.exports={recapKpis,kpiTable};
