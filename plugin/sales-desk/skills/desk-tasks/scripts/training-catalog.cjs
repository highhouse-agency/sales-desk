// Non-personal catalog setup contract. No Sheet reads or writes.
const inventory=require('../../desk-report/scripts/lib/current-inventory.cjs');
const UNIT_KEYS=['unit_id','type','size','size_unit','square_footage','size_m2','size_ft2','list_price','currency','property_id'];
function catalogPlan({catalog,existingUnits=[],mode,approved=false,currentInventoryUnitIds,availabilitySnapshot=false,settings={}}){
 if(mode!=='training'||approved!==true||!catalog?.source?.approval||!catalog.source.sheet_url||!catalog.source.read_date)throw Error('Require owner-approved non-personal catalog provenance for training.');
 const existingIds=new Set();
 for(const u of existingUnits){if(typeof u.unit_id!=='string'||!u.unit_id||existingIds.has(u.unit_id)||['status','holder_person_id','deposit_date'].some(k=>typeof u[k]!=='string'))throw Error('Require unique training IDs and complete known training state before planning.');existingIds.add(u.unit_id);}
 const ids=new Set(),properties=new Set();
 for(const p of catalog.properties||[]){if(Object.keys(p).some(k=>!['property_id','name'].includes(k))||!p.property_id||!p.name||properties.has(p.property_id))throw Error('Invalid catalog property.');properties.add(p.property_id);}
 const units=(catalog.units||[]).map(u=>{
  if(Object.keys(u).some(k=>!UNIT_KEYS.includes(k)&&!(availabilitySnapshot===true&&k==='availability'))||!u.unit_id||ids.has(u.unit_id)||!properties.has(u.property_id))throw Error('Catalog contains private/transaction fields, duplicate IDs or unknown properties.');
  ids.add(u.unit_id);for(const v of Object.values(u))if(typeof v!=='string')throw Error('Keep catalog source strings.');
  if(availabilitySnapshot===true&&!['available','sold'].includes(u.availability))throw Error('Availability snapshot accepts only available or sold on every catalog unit.');
  const {availability,...facts}=u;
  const existing=existingUnits.filter(x=>x.unit_id===u.unit_id);if(existing.length>1)throw Error('Duplicate training unit ID.');
  // Actual training states stay with actual training IDs, never copied from live.
  return {...facts,status:existing[0]?(existing[0].status??''):(availabilitySnapshot===true?availability:'available'),holder_person_id:existing[0]?.holder_person_id||'',deposit_date:existing[0]?.deposit_date||''};
 });
 if(!units.length)throw Error('Catalog is empty.');
 const unmatched=existingUnits.filter(u=>u.unit_id&&!ids.has(u.unit_id)).map(u=>u.unit_id);
 const retained=existingUnits.filter(u=>!ids.has(u.unit_id)).map(u=>({...u}));
 const explicit=currentInventoryUnitIds!==undefined;
 if(explicit){
  const scope=inventory.resolve([...units,...retained],{[inventory.KEY]:currentInventoryUnitIds});
  if(scope.current.length!==ids.size||scope.current.some(u=>!ids.has(u.unit_id)))throw Error('Explicit current selection must contain exactly the approved catalog IDs.');
 }
 let snapshotUpdate;
 if(explicit&&availabilitySnapshot===true){
  const previous=inventory.snapshotReceipt(settings),marked=new Map((previous?.units||[]).map(u=>[u.unit_id,u]));
  for(const unit of units)if(!existingIds.has(unit.unit_id))marked.set(unit.unit_id,{unit_id:unit.unit_id,status:unit.status});
  const provenanceUnits=[...marked.values()].filter(u=>ids.has(u.unit_id));
  if(provenanceUnits.length){
   const receipt={version:1,kind:'nonpersonal-availability',approved:true,as_of:previous?.as_of||catalog.source.read_date,selection:currentInventoryUnitIds,units:provenanceUnits};
   const proposed={[inventory.KEY]:currentInventoryUnitIds,[inventory.SNAPSHOT_KEY]:JSON.stringify(receipt)};
   if(!inventory.snapshotReceipt(proposed))throw Error('Require valid dated non-personal snapshot provenance.');
   snapshotUpdate={key:inventory.SNAPSHOT_KEY,value:proposed[inventory.SNAPSHOT_KEY]};
  }
 }
 return {mode:'training',...(snapshotUpdate?{snapshot_settings_update:snapshotUpdate}:{}),...(explicit?{retained_legacy_units:retained,current_inventory_unit_ids:currentInventoryUnitIds,settings_update:{key:inventory.KEY,value:currentInventoryUnitIds},activation_requires:'Append/verify every selected unit first; then owner Save the setting and read back. No legacy cells change.'}:{}),units,properties:catalog.properties,unmatched_training_ids:unmatched,ready:explicit||unmatched.length===0,state_notice:(availabilitySnapshot===true?'New catalog rows use a dated non-personal availability snapshot for training, with no buyer transaction evidence.':'New catalog rows use fictional training availability.')+'  Existing training states and all history are preserved. Unmatched IDs require explicit retained-legacy selection; never delete or rewire them automatically.'};
}
module.exports={catalogPlan,UNIT_KEYS};
