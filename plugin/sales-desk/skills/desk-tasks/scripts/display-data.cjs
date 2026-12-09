if(typeof module !== 'undefined') var {sanitizeFreeText}=require('../../desk-report/scripts/lib/sanitize.cjs');
const KEEP = {
  People: ["person_id","name","lead_temperature","owner","referring_partner_id","first_channel","first_touch_date","interest_type","purchase_timing","preferred_channel"],
  Pipeline: ["person_id","stage","stage_override","last_touch","next_step","next_step_due"],
  Tasks: ["task_id","person_id","partner_id","task","owner","due_date","due_time","status","calendar_event_id","property_id","opened_interaction_id","closed_interaction_id","created_by","closed_by","closed_at"],
  Units: ["unit_id","type","size","size_unit","size_m2","size_ft2","list_price","currency","status","holder_person_id","property_id","deposit_date"],
  Review: ["review_id","reason","question","status","candidate_ids","unit_id"],
  Interactions: ["interaction_id","timestamp","logged_at","record_type","corrects_interaction_id","person_id","partner_id","unit_id","unit_status","summary","logged_by","event","next_step","stage","campaign_id"],
  Partners: ["partner_id","name"],
  Campaigns: ["campaign_id","campaign_name","week_start","week_end","spend","currency","platform_lead_count","property_id"],
  Properties: ["property_id","name"]
};
const FREE_TEXT={Interactions:['summary','next_step'],Tasks:['task'],Pipeline:['next_step'],Review:['question']};
// Display-only Settings contract: roster names/colors and exclusions classify legacy
// owners. prunedText removes roster emails; language/zone preferences and desk_owner
// are unnecessary here (reporting_timezone alone determines dashboard dates).
const SETTINGS_KEEP = ['training_inventory_snapshot','current_inventory_unit_ids','mode','reporting_timezone','operators','task_owners','ownership_exclusions','developer','unit_status_reporter_name','report_artifact','dashboard_link'];
function prunedText(value) {
 return String(value ?? '').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'').replace(/(?:\+?\d[\d ().-]{7,}\d)/g,match => match.replace(/\D/g,'').length>=10 ? '' : match);
}
function prune(raw,{contacts='mask'}={}) {
 if(!['show','mask'].includes(contacts))throw Error('Invalid contacts option.');
 const out = {};
 const schema=(raw.Schema||[]).slice(1).map(r=>({tab:r[0],key:r[1],header:r[2]}));
 if(raw.Schema) out.Schema=raw.Schema;
 if(raw.Settings) out.Settings=[raw.Settings[0],...raw.Settings.slice(1).filter(r=>SETTINGS_KEEP.includes(String(r[0]).trim())).map(r=>[String(r[0]).trim(),String(r[0]).trim()==='training_inventory_snapshot'?(typeof r[1]==='string'&&r[1].length<=45000?r[1]:''):String(r[0]).trim()==='current_inventory_unit_ids'?(typeof r[1]==='string'&&/^[A-Za-z0-9_;\s-]+$/.test(r[1])?r[1]:''):prunedText(r[1])])];
 const snapshotSettings=(out.Settings||[]).filter(r=>r?.[0]==='training_inventory_snapshot');
 if(snapshotSettings.length){const inventory=typeof module!=='undefined'&&module.exports?require('../../desk-report/scripts/lib/current-inventory.cjs'):DeskInventory;const receipt=snapshotSettings.length===1?inventory.snapshotReceipt(Object.fromEntries(out.Settings.slice(1))):null;for(const row of snapshotSettings)row[1]=receipt?JSON.stringify(receipt):'';}
 for(const [tab,base] of Object.entries(KEEP)) {
  const keep=contacts==='show'&&['People','Partners'].includes(tab)?[...base,'phone','email']:base;
  const values=raw[tab];if(!Array.isArray(values))continue;
  if(!values.length){out[tab]=[];continue;}
  const rows=schema.filter(r=>r.tab===tab);
  const columns=values[0].map((h,i)=>({h,i,key:rows.length?rows.find(r=>r.header===String(h).trim())?.key:String(h).trim()})).filter(c=>keep.includes(c.key));
  const contactColumns=new Set(columns.filter(c=>contacts==='show'&&['People','Partners'].includes(tab)&&['phone','email'].includes(c.key)).map(c=>c.i));
  const allowed=new Set(columns.map(c=>c.i)),textColumns=new Set(columns.filter(c=>(FREE_TEXT[tab]||[]).includes(c.key)).map(c=>c.i));
  out[tab]=[values[0],...values.slice(1).map(row=>values[0].map((_,i)=>allowed.has(i)?(contactColumns.has(i)?String(row[i]??''):(textColumns.has(i)?sanitizeFreeText(row[i]):prunedText(row[i]))):''))];
 }
 return out;
}
// Shared display/own-dashboard hook: use ownership(settings).eligible/needsOwner.
// Missing optional exclusions means none; missing/invalid roster never falls back to operators.
function ownership(settings = {}) {
 const key = value => String(value ?? '').trim().normalize('NFC').toLocaleLowerCase('en-US');
 const exclusionEntries = String(settings.ownership_exclusions ?? '').split(';').map(s => s.trim()).filter(Boolean);
 // Repeated exclusions are harmless. Unparseable exclusions cannot safely enable work.
 const exclusionsValid = exclusionEntries.every(n => !n.includes('|'));
 const exclusions = new Set(exclusionEntries.map(key));
 const entries = String(settings.task_owners ?? '').split(';').map(s => s.trim()).filter(Boolean).map(s => s.split('|').map(v => v.trim()));
 const counts = new Map();
 for(const e of entries) if(e[0]) counts.set(key(e[0]), (counts.get(key(e[0])) || 0) + 1);
 const validEntry = e => e.length === 3 && !!e[0] && counts.get(key(e[0])) === 1;
 const validEntries = entries.filter(validEntry);
 // Names remain available for viewing identity even when their work entry needs repair.
 // Ambiguous duplicate identities carry no email and cannot become assignment candidates.
 const viewers = [];
 for(const e of entries) if(e[0] && !viewers.some(v => key(v.name) === key(e[0]))) viewers.push({name:e[0],email:validEntry(e)?e[1]:'',color:validEntry(e)?e[2]:''});
 const valid = exclusionsValid && entries.length > 0 && validEntries.length === entries.length;
 const eligible = exclusionsValid ? validEntries.filter(e => !exclusions.has(key(e[0]))).map(([name,email,color]) => ({name,email,color})) : [];
 const candidate = name => eligible.find(e => key(e.name) === key(name));
 return {configured:valid, viewers, eligible, needsOwner:name => !candidate(name), label:name => candidate(name)?.name || 'Needs owner'};
}
if(typeof module !== 'undefined') module.exports={KEEP,SETTINGS_KEEP,prune,ownership};
