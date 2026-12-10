#!/usr/bin/env node
// Private snapshot compiler. No connectors or publication tools.
const fs=require('node:fs'),path=require('node:path');
const {assertClientMode}=require('../../desk-report/scripts/lib/live-target.cjs');
const {snapshot}=require('./snapshot.cjs');
const {prune}=require('./display-data.cjs');
const {callerZone,reportingZone,receiptLabel}=require('./dashboard-time.cjs');
const {TRAINING_SHEET,assertPublicationTarget}=require('../../desk-report/scripts/lib/publication-target.cjs');
const TABS=['Settings','Schema','People','Pipeline','Tasks','Units','Review','Interactions','Partners','Properties','Campaigns'];
const TEMPLATE_VERSION='own-dashboard-v1';
const escapeJSON=value=>JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
function privateReportLink(value) {
 try {const u=new URL(value);return u.protocol==='https:'&&u.hostname==='claude.ai'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/artifacts?\/[A-Za-z0-9_-]+\/?$/.test(u.pathname);}catch{return false;}
}
function replaceOnce(text,pattern,replacement) {
 const count=typeof pattern==='string'?text.split(pattern).length-1:[...text.matchAll(new RegExp(pattern.source,pattern.flags.includes('g')?pattern.flags:pattern.flags+'g'))].length;
 if(count!==1)throw Error(`Dashboard template boundary changed: expected one match, found ${count}.`);
 return text.replace(pattern,replacement);
}
function assertOfflineTemplate(html) {
 if(/fetch\s*\(|\bimport\s*\(|\b(?:SharedWorker|Worker)\s*\(|\bmcp\b|(?:local|session)Storage|callTool|XMLHttpRequest|WebSocket|EventSource|sendBeacon|window\.claude|https?:\/\/|\b(?:append_values|update_values|batch_update|create_event|update_event|delete_event)\b/i.test(html))throw Error('Own dashboard retained a network, write or storage dependency.');
 if(/<(?:script|link|iframe|object|embed|audio|video|source)\b[^>]*\b(?:src|href|data)\s*=|\bsrcset\s*=|<img\b[^>]*\bsrc\s*=\s*["'](?!data:)/i.test(html))throw Error('Own dashboard retained an external resource dependency.');
 const styles=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n');
 if(/@import\b|url\(\s*(?!["']?data:)/i.test(styles))throw Error('Own dashboard retained an external style dependency.');
}
function compileOwnTemplate(template,mode,{contacts='mask',asOfLabel='',viewer='',viewAs='',privateContacts=false}={}) {
 assertClientMode(mode);
 let html=template;
 const patch=(pattern,replacement)=>{html=replaceOnce(html,pattern,replacement);};
 const replace=(start,end,body='')=>{
  // Both sentinels must exist exactly once, even if the first occurrence looks usable.
  for(const token of [start,end])if(html.split(token).length!==2)throw Error('Dashboard template boundary changed: expected one sentinel.');
  const a=html.indexOf(start),b=html.indexOf(end);if(b<=a)throw Error('Dashboard template boundary order changed.');
  html=html.slice(0,a)+body+html.slice(b);
 };
 patch(/<link[^>]+href="https:[^>]+>\n/,'');
 // Use the maintained Georgia/Arial fallbacks, avoiding redundant font payloads.
 patch('const CONFIG = { sheetId: "__SHEET_ID__", deskName: "__DESK_NAME__" };',()=>`const CONFIG = ${escapeJSON({sheetId:'',deskName:'Sales Desk',mode,ownSnapshot:true,contacts,asOfLabel,viewer,viewAs,privateContacts})};`);
 replace('const store = {','// Acting identity','const store = {get:()=>null,set:()=>{}};\n');
 replace('async function call(', 'function shape(');
 replace('async function load(fresh,', '// ---------- the cached last view', '');
 replace('const CACHE_KEY =', 'function cachedViewTime', 'function saveCache() {}\n');
 replace('async function start(fresh)', "document.addEventListener('click'", 'async function start() {}\nasync function ensureTabs(tabs) { return tabs.every(t=>!!D?.T[t]); }\n\n');
 replace('async function loadIdentity(host)', '</script>', `const embedded=JSON.parse(document.getElementById('desk-snapshot').textContent);\nD=build(embedded.raw);\nconst rosterKey=n=>String(n||'').trim().normalize('NFC').toLocaleLowerCase('en-US');\nconst exactViewer=n=>{const hits=roster().filter(x=>rosterKey(x)===rosterKey(n));return hits.length===1?hits[0]:'';};\nme=exactViewer(CONFIG.viewer);\nconst requestedView=exactViewer(CONFIG.viewAs)||me;\nwho=/^Alix\\b/i.test(requestedView)?'all':requestedView&&ownerOf(requestedView)?requestedView:'all';\nhomeRole=roleForViewer(requestedView);homeActor=me;homeSelected=!!requestedView;\n$('snapshot-refresh').hidden=false;\n$('private-context').hidden=!CONFIG.privateContacts;\npublishedRaw=embedded.raw;publishedAt=new Date(embedded.as_of);\nS.fresh={state:'ready',at:publishedAt,err:null};\nconst hv=/^#(today|pipeline|noowner|questions|units|changes|marketing)$/.exec(location.hash||'');if(hv)view=hv[1];\nrenderAll();\n`);
 patch("el.innerHTML = `${f.at ? 'As of ' + esc(asOfLabel(f.at)) + ' / ' : ''}<button type=\"button\" class=\"link\" data-act=\"refresh\">${f.state==='error'?'Retry':'Refresh'}</button>`;", "el.textContent = 'As of ' + asOfLabel(f.at);");
 patch("if(b.dataset.act==='refresh'){if(mcp)start(true);else refreshPublished();return;}","if(b.dataset.act==='refresh')return;");
 const offlineReferences=[...html.matchAll(/\bmcp\b/g)];
 if(offlineReferences.length!==4)throw Error('Dashboard template offline guards changed.');
 html=html.replace(/\bmcp\b/g,'offlineAccess');
 patch('.formatToParts(new Date()).forEach', '.formatToParts(new Date(embedded.as_of)).forEach');
 patch('function headerDate(){return new Date();}',"function headerDate(){const [y,m,d]=today().split('-').map(Number);return new Date(y,m-1,d);}");
 // Remove unreachable error-state refresh buttons as well as the normal header action.
 patch(/<div class="btns"><button type="button" class="btn" data-act="refresh">Retry<\/button><\/div>/,'');
 patch('$("fresh").innerHTML = `<button type="button" class="link" data-act="refresh">Retry</button>`;', '$("fresh").textContent = "Unavailable";');
 if(mode==='live'){
  patch(/ <span id="practice"[^>]*>Practice<\/span>/,'');
  patch(/^  \$\("practice"\)\.hidden[^\n]*\n/m,'');
 }
 return html;
}
function buildOwnDashboard(input,inputPaths=[]) {
 const {raw,mode,target,provenance:p,as_of}=input;
 if(input.property_catalog!==undefined)throw Error('Catalog parity requires owner setup and reconciliation in the training Sheet before building; dashboard renders only verified Sheet records.');
 if(!p||p.kind!=='sheet'||p.origin!=='google-sheets'||p.status!=='ok'||p.complete!==true||p.partial!==false||p.paginated!==false||p.next_page_token||p.nextPageToken||as_of!==p.retrieved_at)throw Error('Require a successful complete full-tab receipt with no partial or paginated reads and matching completed time.');
 if(target?.mode!==mode||!target.sheet_id||p.sheet_id!==target.sheet_id||p.mode!==mode)throw Error('Read receipt must match the configured sheet and mode.');
 if(mode==='training'&&target.sheet_id!==TRAINING_SHEET)throw Error('Training requires the configured training sheet.');
 for(const tab of TABS){
  const r=p.tabs?.[tab];
  if(!Array.isArray(raw?.[tab])||!raw[tab].length||raw[tab].some(row=>!Array.isArray(row))||r?.status!=='ok'||r.complete!==true||r.partial!==false||r.paginated!==false||r.next_page_token||r.nextPageToken||r.sheet_id!==target.sheet_id||r.row_count!==raw[tab].length)throw Error(`Missing or incomplete full-tab receipt: ${tab}`);
 }
 // snapshot uses the shared Settings allowlist and contact pruning, including
 // ownership_exclusions. Never embed the unpruned Settings read to add preferences.
 const data=snapshot(input,inputPaths);
 const contacts=input.contacts??'mask';
 const zone=callerZone(raw,input.caller);
 data.as_of_zone=zone;data.as_of_label=receiptLabel(p.retrieved_at,zone);
 data.as_of_label_es=receiptLabel(p.retrieved_at,zone,'es');
 data.raw=prune(raw,{contacts});
 // Embed the same validated team zone used by the receipt fallback. Missing or
 // invalid preferences must never reach Intl or fall through to the browser zone.
 data.raw.Settings=data.raw.Settings.filter(row=>row[0]!=='reporting_timezone');
 data.raw.Settings.push(['reporting_timezone',reportingZone(raw)]);
 // Preserve navigation only to the configured private Claude report, never read it.
 const trainingReport=input.report_destination;
 const safeTrainingReport=url=>{
  if(trainingReport?.url!==url)return false;
  try{return assertPublicationTarget({mode:'training',sheet_id:TRAINING_SHEET},trainingReport.source,trainingReport.status)&&!!trainingReport.status;}catch{return false;}
 };
 data.raw.Settings=data.raw.Settings.filter(row=>row[0]!=='dashboard_link'&&(row[0]!=='report_artifact'||privateReportLink(row[1])&&(mode==='live'||safeTrainingReport(row[1]))));
 const compiled=compileOwnTemplate(fs.readFileSync(path.join(__dirname,'../assets/dashboard.html'),'utf8'),mode,{contacts,asOfLabel:data.as_of_label,viewer:input.caller||'',viewAs:input.view_as||'',privateContacts:contacts==='show'});
 // Scan code/resources before untrusted display data is embedded. Words in data are not code.
 assertOfflineTemplate(compiled);
 const html=replaceOnce(compiled,'<script>',()=>`<!-- template:${TEMPLATE_VERSION} -->\n<script type="application/json" id="desk-snapshot">${escapeJSON(data)}</script>\n<script>`);

 return html;
}
module.exports={buildOwnDashboard,compileOwnTemplate,assertOfflineTemplate,replaceOnce,privateReportLink,escapeJSON,TABS,TEMPLATE_VERSION};
if(require.main===module){try{const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('Usage: node build-own-dashboard.cjs completed-reads.json dashboard.html');const html=buildOwnDashboard(JSON.parse(fs.readFileSync(input,'utf8')),[input]);fs.writeFileSync(output,html);}catch(error){process.stderr.write(error.message+'\n');process.exitCode=1;}}
