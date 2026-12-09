// Receipt labels use the caller's preference; reporting dates use the team zone.
function validZone(zone) {
 try {if(typeof zone!=='string'||!zone||/^[+-]/.test(zone))return false;new Intl.DateTimeFormat('en-US',{timeZone:zone}).format();return true;}catch{return false;}
}
function reportingZone(raw) {
 const settings=Object.fromEntries(raw.Settings.slice(1));
 const zone=String(settings.reporting_timezone||'').trim();
 return validZone(zone)?zone:'UTC';
}
function callerZone(raw,caller) {
 const key=value=>String(value||'').trim().normalize('NFC').toLocaleLowerCase('en-US');
 const settings=Object.fromEntries(raw.Settings.slice(1));
 const entries=String(settings.operator_time_zones||'').split(';').map(e=>e.split('|').map(s=>s.trim())).filter(e=>key(e[0])===key(caller));
 if(key(caller)&&entries.length&&entries.every(e=>e.length===2&&validZone(e[1]))&&new Set(entries.map(e=>e[1])).size===1)return entries[0][1];
 // Preferences are optional. Missing/unknown identity still gets the team view.
 return reportingZone(raw);
}
function receiptLabel(at,zone,language='en') {
 const date=new Date(at);
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',hour12:true,timeZoneName:'shortGeneric'}).formatToParts(date).map(p=>[p.type,p.value]));
 if(language==='es') {
  const month=new Intl.DateTimeFormat('es-MX',{timeZone:zone,month:'short'}).format(date).replace(/\.$/,'');
  return `${parts.day} ${month}, ${parts.hour}:${parts.minute} ${parts.dayPeriod==='AM'?'a. m.':'p. m.'} ${parts.timeZoneName}`;
 }
 return `${parts.month} ${parts.day}, ${parts.hour}:${parts.minute} ${parts.dayPeriod.toLowerCase()} ${parts.timeZoneName}`;
}
module.exports={callerZone,reportingZone,receiptLabel};
