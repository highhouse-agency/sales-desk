// Private build-input policy. No Settings/export/privacy allowlist changes.
const {TRAINING_SHEET}=require('./publication-target.cjs');
const validInstant=value=>{
 if(typeof value!=='string')return false;
 const m=value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/);
 if(!m||+m[2]>23||+m[3]>59||+m[4]>59||!Number.isFinite(Date.parse(value)))return false;
 if(new Date(m[1]+'T12:00:00Z').toISOString().slice(0,10)!==m[1])return false;
 if(m[5]!=='Z'&&(+m[5].slice(1,3)>23||+m[5].slice(4)>59))return false;
 return true;
};
function resolveTrainingClock({report_clock,completed_at}){
 if(!validInstant(completed_at))throw Error('Training reports require an actual completed sheet-read timestamp with offset.');
 if(report_clock===undefined)throw Error('Read the training report_clock setting explicitly; missing evidence is not a blank clock.');
 if(report_clock===null||report_clock==='')return completed_at;
 if(!validInstant(report_clock))throw Error('Training report_clock is invalid; stop for owner repair, never fall back to current time.');
 return report_clock;
}
function normalizeSnapshotClock(snapshot,provenance){
 if(snapshot.mode!=='training')return snapshot; // Existing live boundary remains authoritative.
 if(!provenance){
  if(snapshot.settings?.fixture===true)return snapshot; // Explicit offline controlled fixtures only.
  throw Error('Connected training reports require completed source and clock evidence.');
 }
 if(provenance.kind!=='sheet'||provenance.origin!=='google-sheets'||provenance.mode!=='training'||provenance.sheet_id!==TRAINING_SHEET||provenance.status!=='ok'||provenance.complete!==true||provenance.partial===true||provenance.paginated===true||snapshot.settings?.fixture)throw Error('Training source receipt must prove complete reads from the configured training sheet.');
 if(!validInstant(snapshot.as_of))throw Error('Training snapshot as_of needs a valid offset ISO timestamp before clock normalization.');
 const sheets=snapshot.sources?.filter(s=>s.kind==='sheet')||[];
 if(!sheets.length||snapshot.captured_at!==provenance.retrieved_at||sheets.some(s=>s.source_id!==TRAINING_SHEET||s.retrieved_at!==provenance.retrieved_at||s.status!=='ok'))throw Error('Training snapshot and sheet source must match the actual completed read receipt.');
 const as_of=resolveTrainingClock({report_clock:provenance.report_clock,completed_at:provenance.retrieved_at});
 return {...snapshot,as_of};
}
module.exports={resolveTrainingClock,normalizeSnapshotClock,validInstant};
