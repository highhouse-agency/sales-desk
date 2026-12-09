// One owner-managed scope. No inference, mutation, Sheet access or history deletion.
const DeskInventory = (() => {
 const KEY = 'current_inventory_unit_ids', SNAPSHOT_KEY='training_inventory_snapshot';
 function parse(value) {
  if(typeof value !== 'string' || !value.trim()) throw Error('Current inventory selection needs owner setup.');
  const ids=value.split(';').map(id=>id.trim());
  if(ids.some(id=>!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)) || new Set(ids).size!==ids.length) throw Error('Current inventory selection is invalid or duplicated.');
  return ids;
 }
 function resolve(units=[],settings={}) {
  const rows=Array.isArray(units)?units:[];
  const configured=Object.hasOwn(settings,KEY);
  const byId=new Map(),duplicates=new Set();
  for(const row of rows){const id=String(row?.unit_id??'').trim();if(byId.has(id))duplicates.add(id);byId.set(id,row);}
  if(!configured)return {configured:false,current:rows,legacy:[],byId};
  const ids=parse(settings[KEY]);
  if(rows.some(row=>typeof row?.unit_id!=='string'||!row.unit_id.trim())||duplicates.size||ids.some(id=>!byId.has(id)))throw Error('Current inventory selection has missing or ambiguous Units.');
  const selected=new Set(ids);
  return {configured:true,current:ids.map(id=>byId.get(id)),legacy:rows.filter(row=>!selected.has(row.unit_id.trim())),byId};
 }
 function snapshotReceipt(settings={}) {
  try {
   const raw=settings[SNAPSHOT_KEY];if(typeof raw!=='string')return null;
   const v=JSON.parse(raw),scope=parse(settings[KEY]);
   if(!v||Object.keys(v).length!==6||v.version!==1||v.kind!=='nonpersonal-availability'||v.approved!==true||typeof v.as_of!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v.as_of)||new Date(v.as_of+'T12:00:00Z').toISOString().slice(0,10)!==v.as_of||parse(v.selection).sort().join(';')!==scope.sort().join(';')||!Array.isArray(v.units)||!v.units.length)return null;
   const selected=new Set(scope),seen=new Set();
   for(const u of v.units){if(!u||Object.keys(u).length!==2||!selected.has(u.unit_id)||seen.has(u.unit_id)||!['available','sold'].includes(u.status))return null;seen.add(u.unit_id);}
   return v;
  }catch{return null;}
 }
 function nonpersonalAvailability(units,settings,{mode,interactions}={}) {
  if(mode!=='training'||!Array.isArray(interactions))return new Set();
  const receipt=snapshotReceipt(settings);if(!receipt)return new Set();
  let scope;try{scope=resolve(units,settings);}catch{return new Set();}
  const marked=new Map(receipt.units.map(u=>[u.unit_id,u.status]));
  const changed=new Set(interactions.filter(r=>r.unit_id&&(r.unit_status||['hold_accepted','deposit_paid','promesa_signed','closed','hold_released'].includes(r.event))).map(r=>r.unit_id));
  return new Set(scope.current.filter(u=>marked.get(u.unit_id)===u.status&&Object.hasOwn(u,'holder_person_id')&&Object.hasOwn(u,'deposit_date')&&!u.holder_person_id&&!u.deposit_date&&!changed.has(u.unit_id)).map(u=>u.unit_id));
 }
 return {KEY,SNAPSHOT_KEY,parse,resolve,snapshotReceipt,nonpersonalAvailability};
})();
if(typeof module !== 'undefined') module.exports=DeskInventory;
