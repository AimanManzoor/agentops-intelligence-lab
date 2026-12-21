// CSV text may be interpreted as a formula by spreadsheet applications.
function csvCell(value) {
  const text = String(value ?? '');
  const risky = typeof value !== 'number' &&
    (/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(text) || /^[\t\r\n]/.test(text));
  return '"' + (risky ? "'" + text : text).replaceAll('"', '""') + '"';
}
/* All calculations are browser-local on the committed synthetic sample. */
const $ = id => document.getElementById(id);
const data = globalThis.AGENTOPS_DATA || [];
const number = n => n.toLocaleString('en-US');
const pct = (n,d) => d ? `${(100*n/d).toFixed(1)}%` : '—';
const fields = ['pipeline','status','from','to','cause'];
let filtered = [], page = 0;
const PAGE_SIZE = 25;
function element(tag, text, cls) { const el=document.createElement(tag); if(text!==undefined) el.textContent=text; if(cls) el.className=cls; return el; }
function options(id, values) { values.forEach(v => {const o=element('option',v.replaceAll('_',' '));o.value=v;$(id).append(o);}); }
function group(rows, key) { const result=new Map(); for(const r of rows){const k=key(r);if(!result.has(k))result.set(k,[]);result.get(k).push(r);}return result; }
function failures(rows){return rows.reduce((sum,r)=>sum+r.target_failed,0);}
function mean(rows,key){return rows.length?rows.reduce((s,r)=>s+r[key],0)/rows.length:null;}
function selection(rows, f){return rows.filter(r=>(!f.pipeline||r.pipeline_name===f.pipeline)&&(!f.status||String(r.target_failed)===f.status)&&(!f.from||r.started_at.slice(0,10)>=f.from)&&(!f.to||r.started_at.slice(0,10)<=f.to)&&(!f.cause||r.root_cause===f.cause));}
function bars(id, items, color, onSelect){const container=$(id);container.replaceChildren();if(!items.length){container.append(element('p','No matching data','empty'));return;}for(const item of items){const row=element('div',undefined,'bar');const label=element(onSelect?'button':'span',item.label);if(onSelect)label.onclick=()=>onSelect(item.key);const track=element('div',undefined,'track');const fill=element('div',undefined,`fill ${color||''}`);fill.style.width=`${Math.max(0,Math.min(100,item.value))}%`;track.append(fill);row.append(label,track,element('span',item.display,'numeric'));container.append(row);}}
function metrics(){const n=filtered.length,f=failures(filtered),cpu=mean(filtered,'cpu_usage_pct');const items=[['Total runs',number(n),'Current selection'],['Successful runs',number(n-f),pct(n-f,n)+' success rate'],['Failed runs',number(f),pct(f,n)+' failure rate'],['Average CPU',cpu===null?'—':cpu.toFixed(1)+'%','Pre-run utilization']];$('metrics').replaceChildren(...items.map(([name,value,sub])=>{const card=element('article',undefined,'metric');card.append(element('span',name),element('strong',value),element('small',sub));return card;}));}
function trend(){const el=$('trend');el.replaceChildren();const months=[...group(filtered,r=>r.started_at.slice(0,7))].sort(([a],[b])=>a.localeCompare(b));if(!months.length){el.append(element('p','No matching data','empty'));return;}const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 500 220');svg.setAttribute('role','img');svg.setAttribute('aria-label','Monthly total and failed runs');const add=(tag,attrs,text)=>{const e=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(text!==undefined)e.textContent=text;svg.append(e);return e;};const max=Math.max(...months.map(([,r])=>r.length)),w=430/months.length;for(let i=0;i<=4;i++){const y=185-i*40;add('line',{x1:45,x2:490,y1:y,y2:y,stroke:'#394b66'});add('text',{x:40,y:y+4,'text-anchor':'end',fill:'#a2b1cb','font-size':11},Math.round(max*i/4));}months.forEach(([month,r],i)=>{const x=50+i*w;for(const [count,offset,color] of [[r.length,0,'#68b5ff'],[failures(r),0.4,'#ff807c']]){const h=count/max*160;const rect=add('rect',{x:x+w*offset,y:185-h,width:w*.36,height:h,fill:color,rx:2});const title=document.createElementNS(NS,'title');title.textContent=`${month}: ${count} ${offset?'failures':'runs'}`;rect.append(title);}add('text',{x:x+w*.35,y:207,'text-anchor':'middle',fill:'#a2b1cb','font-size':11},month);});el.append(svg);}
function table(){const start=page*PAGE_SIZE,rows=filtered.slice(start,start+PAGE_SIZE);$('rows').replaceChildren(...rows.map(r=>{const tr=element('tr');[r.run_id,r.pipeline_name,r.started_at.slice(0,10),r.target_failed?'Failed':'Succeeded',r.cpu_usage_pct+'%',r.memory_usage_pct+'%',number(r.expected_workload),r.root_cause||'—'].forEach((v,i)=>tr.append(element('td',v,i===3?(r.target_failed?'bad':'good'):undefined)));return tr;}));$('rowInfo').textContent=filtered.length?`Showing ${number(start+1)}–${number(Math.min(start+PAGE_SIZE,filtered.length))} of ${number(filtered.length)} runs`:'No matching runs';$('prev').disabled=page===0;$('next').disabled=start+PAGE_SIZE>=filtered.length;}
function renderCapacity() {
  const budget = Number($('budget').value);
  $('slots').textContent = budget;
  const rows = selection(data, {pipeline: $('pipeline').value, from: $('from').value, to: $('to').value});
  const result = compareCapacity(rows, budget);
  const {blend, reviews, total, both, cpuOnly, workloadOnly, neither} = result;
  $('scope').textContent = `${number(rows.length)} eligible runs · ${number(reviews)} reviews per strategy · ${number(total)} failures. Bars show the share of failures selected.`;
  const strategies = [['Highest CPU', both + cpuOnly], ['Highest workload', both + workloadOnly],
                      ['Combined ranks', blend.hits]];
  bars('coverage', total ? strategies.map(([label, hits]) => ({
    label, value: 100 * hits / total, display: pct(hits, total)
  })) : []);
  if (!total) $('coverage').replaceChildren();
  $('tradeoff').textContent = !reviews ? 'No reviews selected.' :
    `Combined ranks selected ${number(blend.hits)} failures in ${number(reviews)} reviews ` +
    `(${pct(blend.hits, reviews)} precision). Compared with CPU alone, this added ` +
    `${number(blend.gainedVsCpu)} failures and dropped ${number(blend.lostVsCpu)}. ` +
    `${number(blend.missedByBothFound)} of the added failures were missed by both individual strategies.`;
  $('overlap').textContent = !rows.length ? 'No runs in this pipeline and date range.' :
    !total ? 'No failures in this group. Coverage is undefined.' :
    `Failures by individual strategy · Both ${number(both)}   |   CPU only · ${number(cpuOnly)}   |   Workload only · ${number(workloadOnly)}   |   Missed by both · ${number(neither)}`;
}

function renderShift() {
  const rows = selection(data, {pipeline:$('pipeline').value, from:$('from').value, to:$('to').value});
  const shift = inputShift(rows);
  $('shiftRows').replaceChildren();
  $('shiftScope').textContent = shift ?
    `First and last ${number(shift.n)} runs in time order${rows.length % 2 ? ' · middle run excluded' : ''}` :
    'Select at least 60 runs to compare two groups of 30 or more.';
  if (!shift) return;
  for (const m of shift.metrics) {
    const tr = element('tr');
    for (const value of [m.name, m.earlier.toFixed(3), m.later.toFixed(3), m.gap.toFixed(4)])
      tr.append(element('td',value));
    const flag = m.gap >= 0.1 - Number.EPSILON;
    tr.append(element('td',flag ? 'Inspect' : 'Below threshold',flag ? 'bad' : 'muted'));
    $('shiftRows').append(tr);
  }
}

function render(){renderShift();renderCapacity();const f=Object.fromEntries(fields.map(k=>[k,$(k).value]));filtered=selection(data,f);page=0;$('notice').textContent=`${number(filtered.length)} of ${number(data.length)} synthetic runs matched`;metrics();bars('pipelines',[...group(filtered,r=>r.pipeline_name)].sort(([a],[b])=>a.localeCompare(b)).map(([key,r])=>({key,label:key.replaceAll('_',' '),value:100*failures(r)/r.length,display:pct(failures(r),r.length)})),'fail',key=>{$('pipeline').value=key;render();});const failed=filtered.filter(r=>r.target_failed);bars('causes',[...group(failed,r=>r.root_cause)].sort((a,b)=>b[1].length-a[1].length).map(([key,r])=>({key,label:key,value:100*r.length/failed.length,display:pct(r.length,failed.length)})),'',key=>{$('cause').value=key;render();});bars('cpu',[[0,40],[40,60],[60,80],[80,101]].map(([lo,hi])=>{const r=filtered.filter(r=>r.cpu_usage_pct>=lo&&r.cpu_usage_pct<hi);return {label:`${lo}–${Math.min(hi,100)}%`,value:r.length?100*failures(r)/r.length:0,display:pct(failures(r),r.length)};}),'fail');trend();table();}
function csv(rows){const keys=['run_id','pipeline_name','started_at','expected_workload','cpu_usage_pct','memory_usage_pct','recent_failure_rate','failure_probability','target_failed','root_cause'];const escape=csvCell;return [keys.join(','),...rows.map(r=>keys.map(k=>escape(r[k])).join(','))].join('\n');}
if(typeof document!=='undefined'){
 $('budget').addEventListener('input', renderCapacity);
 options('pipeline',[...new Set(data.map(r=>r.pipeline_name))].sort());options('cause',[...new Set(data.map(r=>r.root_cause).filter(Boolean))].sort());fields.forEach(k=>$(k).addEventListener('change',render));$('reset').onclick=()=>{fields.forEach(k=>$(k).value='');render();};$('prev').onclick=()=>{if(page>0){page--;table();}};$('next').onclick=()=>{if((page+1)*PAGE_SIZE<filtered.length){page++;table();}};$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([csv(filtered)],{type:'text/csv'}));const a=element('a');a.href=url;a.download='agentops-filtered.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};render();if(!data.length)$('notice').textContent='Dataset unavailable. Regenerate the synthetic sample.';
}
if(typeof module!=='undefined')module.exports={selection,failures,mean,csv,csvCell};
