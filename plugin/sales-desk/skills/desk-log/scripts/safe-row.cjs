#!/usr/bin/env node
// Pure write planner. No connector, credentials or Sheet writes.
// Protected columns never occur in appendCells payloads or update ranges.
const fs=require('node:fs');
const FORMULAS={Partners:['last_partner_touch'],Pipeline:['last_touch','days_since_last_touch']};
const MANUAL={People:['notes'],Pipeline:['notes','stage_override']};
function layout({tab,sheetId,headers,schema,idKey,rows:rawRows=[]}) {
 if(!Number.isInteger(sheetId)||!Array.isArray(headers)||!headers.length||new Set(headers).size!==headers.length)throw Error('Require fresh unique headers and numeric sheet ID.');
 const rows=schema.filter(r=>r.tab===tab),keys=new Set(),mappedHeaders=new Set();
 for(const r of rows){if(!r.key||keys.has(r.key)||mappedHeaders.has(r.header)||headers.filter(h=>h===r.header).length!==1)throw Error('Schema keys and headers must resolve uniquely.');keys.add(r.key);mappedHeaders.add(r.header);}
 const cols=headers.map((header,index)=>{const r=rows.find(r=>r.header===header);const formula=(FORMULAS[tab]||[]).includes(r?.key)||/^\s*formula/i.test(r?.description||'')||rawRows.some(row=>typeof row[index]?.userEnteredValue?.formulaValue==='string');return {index,key:r?.key,formula,protected:!r||formula||/for people|never writes|manual/i.test(r.description||'')||(MANUAL[tab]||[]).includes(r.key)};});
 const id=cols.find(c=>c.key===idKey);if(!id||id.protected)throw Error('Require a writable stable ID.');
 return {tab,sheetId,headers,cols,id};
}
function approved(l,fields){
 if(!fields||typeof fields!=='object'||Array.isArray(fields))throw Error('Require approved field strings.');
 const cells=new Map();for(const [key,value] of Object.entries(fields)){const c=l.cols.find(c=>c.key===key);if(!c||c.protected)throw Error(`Protected or unmapped field: ${key}`);if(typeof value!=='string')throw Error('Literal strings only.');cells.set(c.index,value);}
 if(!cells.get(l.id.index))throw Error('Require a nonblank stable ID.');return cells;
}
const letter=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
function appendPlan(input){
 const l=layout(input),cells=approved(l,input.fields);
 if(!Array.isArray(input.rows))throw Error('Require fresh complete raw rows before append.');
 if(input.rows.some(row=>row[l.id.index]?.userEnteredValue?.stringValue===input.fields[l.id.key]))throw Error('Stable ID already exists. Resume or reconcile; never append a duplicate.');
 const end=l.cols.findIndex(c=>c.protected),prefix=end<0?l.cols.length:end;
 if(l.id.index<prefix){
  // Omitted trailing cells are outside this request. Never pad through a hole.
  const last=Math.max(...[...cells.keys()].filter(i=>i<prefix));
  return {kind:'appendCells',request:{appendCells:{sheetId:l.sheetId,rows:[{values:Array.from({length:last+1},(_,i)=>cells.has(i)?{userEnteredValue:{stringValue:cells.get(i)}}:{})}],fields:'userEnteredValue'}},next:'Locate the unique ID in a fresh complete raw read, then resume.'};
 }
 // ValueRange explicitly documents null as skipped. RowData does not.
 if(input.rawNullAppend!==true)throw Error('Reordered layout needs a connector that preserves RAW ValueRange nulls; retain this save pending.');
 const last=Math.max(...cells.keys()),values=Array.from({length:last+1},(_,i)=>cells.has(i)?cells.get(i):null);
 return {kind:'values.append',request:{range:`'${l.tab.replace(/'/g,"''")}'!A:${letter(last)}`,valueInputOption:'RAW',body:{majorDimension:'ROWS',values:[values]}},next:'Locate the unique ID in a fresh complete raw read, then verify.'};
}
function resumePlan(input){
 const l=layout(input),cells=approved(l,input.fields),rows=input.rows;
 if(!Array.isArray(rows))throw Error('Require fresh complete raw rows.');
 const hits=rows.map((row,i)=>({row,i})).filter(({row})=>row[l.id.index]?.userEnteredValue?.stringValue===input.fields[l.id.key]);
 if(hits.length!==1)throw Error('Stable ID is missing or duplicated. Reconcile before any append or update.');
 const {row,i}=hits[0],requests=[];
 for(const [col,value] of cells){const entered=row[col]?.userEnteredValue;if(entered?.stringValue===value)continue;if(entered&&Object.keys(entered).length)throw Error('Current value conflicts with approved save. Reconfirm.');requests.push({repeatCell:{range:{sheetId:l.sheetId,startRowIndex:i,endRowIndex:i+1,startColumnIndex:col,endColumnIndex:col+1},cell:{userEnteredValue:{stringValue:value}},fields:'userEnteredValue'}});}
 return {rowIndex:i,requests};
}
function verify(input){
 const l=layout(input),pending=resumePlan(input);if(pending.requests.length)throw Error('Approved cells are missing. Retry only missing effects.');
 const row=input.rows[pending.rowIndex];
 for(const c of l.cols.filter(c=>c.protected)){
  if(c.formula){
   if(row[c.index]?.userEnteredValue&&Object.keys(row[c.index].userEnteredValue).length)throw Error('Formula spill has a user-entered obstruction. Owner repair required.');
   if(row[c.index]?.effectiveValue?.errorValue)throw Error('Formula failed. Owner repair required.');
  }
 }
 const formulas=l.cols.filter(c=>c.formula);
 if(formulas.some(c=>!input.formulaChecks?.some(f=>f.key===c.key&&typeof f.beforeFormula==='string'&&f.beforeFormula.startsWith('=')&&f.afterFormula===f.beforeFormula&&!f.effectiveValue?.errorValue)))throw Error('Require unchanged calculating formula-anchor read-back.');
 for(const [col,value] of approved(l,input.fields))if(row[col]?.effectiveValue?.stringValue!==value&&!(value===''&&row[col]?.effectiveValue==null))throw Error('Literal effective-value read-back failed.');
 if(input.formulaErrors?.length)throw Error('Formula failed. Owner repair required.');
 return {verified:true,rowIndex:pending.rowIndex};
}
module.exports={layout,appendPlan,resumePlan,verify};
if(require.main===module){try{const input=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const run={append:appendPlan,resume:resumePlan,verify}[input.phase];if(!run)throw Error('phase must be append, resume or verify');process.stdout.write(JSON.stringify(run(input),null,2)+'\n');}catch(e){process.stderr.write(e.message+'\n');process.exitCode=1;}}
