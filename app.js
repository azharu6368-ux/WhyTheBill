'use strict';
const $=id=>document.getElementById(id);
const {compare,csv,names,units}=WhyTheBill;
const cloud=["item,quantity,unit_price\nCompute hours,4000,12\nDatabase storage,500,24\nWorkspace seats,24,850\nNetwork transfer,800,5\nLegacy backup,1,3600\nPriority support,1,8000\nReserved credit,1,-4000","item,quantity,unit_price\nCompute hours,4850,13.5\nDatabase storage,480,24\nWorkspace seats,28,850\nNetwork transfer,700,5\nSecurity add-on,1,5500\nPriority support,1,8000\nReserved credit,1,-4000",'INR'];
const samples={cloud,seats:['sku,seats,unit_price\nEditor,70,24\nAnalytics,12,40\nStorage,1200,0.05\nSupport,1,300','sku,seats,unit_price\nEditor,52,28\nAnalytics,8,40\nStorage,1500,0.05\nSupport,1,300\nNew seats,3,12','USD'],agency:['item,qty,rate,amount\nDesign hours,20,800,16000\nHosting,1,2500,2500\nSupport,12,500,6000','item,qty,rate,amount\nDesign hours,20,800,18400\nHosting,1,2500,2500\nSupport,10,550,5500','INR']};
let report,page=0,order='size',custom=false,focusRow;
const size=10;
function add(host,tag,content,cls){
  const n=document.createElement(tag);
  if(content!==undefined)n.textContent=content;
  if(cls)n.className=cls;
  host.append(n);return n;
}
function money(n,sign=false){
  const c=report.currency;
  return (n>0&&sign?'+':'')+new Intl.NumberFormat(c==='INR'?'en-IN':'en-US',{style:'currency',currency:c,minimumFractionDigits:n%100===0?0:2,maximumFractionDigits:2}).format(n/100);
}
function percent(){
  if(report.before<=0)return 'No positive baseline';
  const n=report.delta/report.before*100;
  return (n>0?'+':'')+n.toFixed(1)+'%';
}
function tone(v){return v>0?'up':v<0?'down':''}
function driver(r){
  if(['Added','Removed','Unchanged'].includes(r.state))return r.state;
  const largest=Math.max(...r.parts.map(Math.abs));
  return largest?names[r.parts.findIndex(x=>Math.abs(x)===largest)]:'Changed';
}
function save(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),15000);
}
function showInfo(title){
  $('heading').textContent=title;$('details').replaceChildren();$('info').showModal();return $('details');
}
function line(host,k,value,cls=''){
  const d=add(host,'div',undefined,'spread line');add(d,'span',k);add(d,'b',value,cls);
}
function detail(r){
  const d=showInfo(r.item);
  add(d,'p',r.state+' · '+money(r.delta,true));
  for(const [label,v,n] of [['Previous',r.old,r.before],['Current',r.now,r.after]]){
    const desc=v?label+' · '+v.quantity+' × '+v.price+(v.adjustment?' '+money(v.adjustment,true)+' adjustment':''):label+' · absent';
    line(d,desc,money(n));
  }
  add(d,'p','How the change adds up');
  r.parts.forEach((v,i)=>{if(v)line(d,names[i],money(v,true),tone(v))});
  if(r.old&&r.now){
    add(d,'p','Usage is measured at the previous price. The rate change applies to the current quantity. Amounts are rounded per line.');
    if(r.old.adjustment||r.now.adjustment)add(d,'p','An adjustment is the difference between the supplied amount and quantity × price. Ask about discounts, taxes or fees before assuming an error.');
  }
  line(d,'Total change',money(r.delta,true));
}
function showMath(){
  const d=showInfo('How the totals reconcile');
  line(d,'Previous bill',money(report.before));
  report.drivers.forEach((v,i)=>line(d,names[i],money(v,true),tone(v)));
  line(d,'Current bill',money(report.after));
  add(d,'p','For matched items, first change the quantity at the old price. Then apply the new price to the new quantity. This assigns the interaction to rates. Each intermediate line is rounded to cents or paise, half away from zero.');
  add(d,'p','Added and removed lines use the full billed amounts. Adjustments capture changes to the gap between a matched line’s billed amount and quantity × unit price. Reconciled means the arithmetic balances. It does not validate a supplier’s charges.');
}
function render(){
  const {before,after,delta,drivers,rows}=report;
  $('before').textContent=money(before);$('after').textContent=money(after);
  $('diff').textContent=money(delta,true);$('diff').classList.toggle('long',$('diff').textContent.length>12);
  $('percent').textContent=percent()+(before>0?' vs previous':'');
  $('percent').style.color=delta>0?'var(--coral)':'var(--mint)';
  const negative=-Math.min(0,...drivers),span=Math.max(0,...drivers)+negative||1;
  const origin=negative/span*100;
  $('chart').replaceChildren();
  drivers.forEach((v,i)=>{
    const row=add($('chart'),'div',undefined,'driver');
    add(row,'span',names[i]);const track=add(row,'div',undefined,'track');track.style.setProperty('--origin',origin+'%');
    const bar=add(track,'div',undefined,tone(v));bar.style.left=(origin+Math.min(0,v)/span*100)+'%';
    bar.style.width=Math.abs(v)/span*100+'%';const amount=add(row,'b',money(v,true));
    if(v)amount.style.color=v>0?'var(--coral)':'var(--mint)';
  });
  focusRow=rows.find(r=>r.parts[4])||rows.find(r=>r.delta)||rows.find(r=>r.state!=='Unchanged');
  const f=focusRow;
  $('key').textContent=!f?'All line quantities, rates and billed amounts match.':f.parts[4]?f.item+' has a '+money(f.parts[4],true)+' change outside quantity × price. Check the invoice notes.':f.delta?f.item+' has the largest change ('+money(f.delta,true)+'). '+(f.parts[0]&&f.parts[1]?money(f.parts[0],true)+' from usage and '+money(f.parts[1],true)+' from rates.':'Main driver: '+driver(f).toLowerCase()+'.'):'Some inputs changed without affecting the total.';
  $('inspect').hidden=!f;$('sampleLabel').textContent=custom?'Local':'Sample';$('reset').hidden=!custom;
  $('count').textContent=rows.length;$('search').value='';$('view').value='all';page=0;order='size';table();
}
function table(){
  const query=$('search').value.toLowerCase().trim();
  const filtered=report.rows.filter(r=>r.item.toLowerCase().includes(query)&&({all:true,up:r.delta>0,down:r.delta<0,rate:r.old&&r.now&&Number(r.old.price)!==Number(r.now.price),extra:r.old?.adjustment||r.now?.adjustment,new:!r.old||!r.now})[$('view').value]);
  if(order!=='size')filtered.sort((x,y)=>order==='high'?y.delta-x.delta:x.delta-y.delta);
  $('sort').textContent='Change '+({size:'↕',high:'↓',low:'↑'})[order];
  $('rows').replaceChildren();let from=page*size;
  filtered.slice(from,from+size).forEach(r=>{
    const tr=add($('rows'),'tr');const button=add(add(tr,'td'),'button',r.item);
    button.title='Explain '+r.item;tr.onclick=()=>detail(r);
    add(tr,'td',r.old?money(r.before):'—');add(tr,'td',r.now?money(r.after):'—');
    add(tr,'td',money(r.delta,true),tone(r.delta));
    add(add(tr,'td'),'span',driver(r),'chip');add(tr,'td','↗');
  });
  $('status').textContent=filtered.length?(from+1)+'–'+Math.min(from+size,filtered.length)+' of '+filtered.length+' items · '+report.currency:'No items match this filter.';
  $('prev').disabled=!page;$('next').disabled=from+size>=filtered.length;
}
function sample(key){
  custom=false;$('localOption')?.remove();$('sample').value=key;
  report=compare(...samples[key]);render();
}
$('sample').onchange=e=>{if(e.target.value!=='local')sample(e.target.value)};
$('reset').onclick=()=>sample('cloud');
$('sort').onclick=()=>{order=({size:'high',high:'low',low:'size'})[order];page=0;table()};
for(const k of ['view','search'])$(k).oninput=()=>{page=0;table()};
$('next').onclick=()=>{page++;table()};$('prev').onclick=()=>{page--;table()};
$('inspect').onclick=()=>detail(focusRow);$('calc').onclick=showMath;
$('help').onclick=()=>{
  const d=showInfo('Compare two CSV exports');
  add(d,'p','1. Export the same line items for two periods. Use unique, case-sensitive item IDs. A renamed item counts as one removal and one addition. Duplicate IDs are blocked.');
  add(d,'pre','item,quantity,unit_price,amount,currency\\nSeats,10,200,2000,INR\\nCredit,1,-100,-100,INR'.replaceAll('\\n','\n'));
  add(d,'p','2. Choose the same billing currency for both. Amount and currency columns are optional. Quantity is nonnegative. Use a negative price for credits. Unit prices and quantities allow six decimals, billed amounts two. Exclude subtotal and total rows.');
  add(d,'p','3. Click any item to inspect the math. If your CSV includes an amount, we show the unexplained difference as an adjustment. This is not a finding of overbilling.');
  add(d,'p','Files are parsed in this tab, with no upload or analytics. Clear the comparison before leaving a shared computer. Exported CSV files include item names and money. Use Share summary for a redacted version.');
};
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
units.forEach(c=>add($('currency'),'option',c));
$('open').onclick=()=>{$('currency').value=report.currency;$('import').showModal()};
let generation=0;
const busy=new Set();
function clearInput(){generation++;busy.clear();$('run').disabled=false;for(const k of ['left','right','leftFile','rightFile'])$(k).value='';$('error').textContent=''}
$('import').onclose=clearInput;
for(const k of ['left','right']){
  $(k+'File').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    const g=generation;$(k).value='';$('error').textContent='';
    try{
      if(file.size>2000000)throw Error('File must be under 2 MB.');
      busy.add(k);$('run').disabled=true;
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(g===generation&&file===e.target.files[0])$(k).value=text;
    }catch(err){if(g===generation)$('error').textContent=file.size>2000000?err.message:'Choose a UTF-8 CSV file.'}
    finally{if(g===generation&&file===e.target.files[0]){busy.delete(k);$('run').disabled=busy.size>0}}
  };
  $(k).oninput=()=>{$(k+'File').value='';busy.delete(k);$('run').disabled=busy.size>0};
}
$('fill').onclick=()=>{clearInput();$('left').value=cloud[0];$('right').value=cloud[1];$('currency').value='INR'};
$('template').onclick=()=>save(new Blob([cloud[0]],{type:'text/csv'}),'example.csv');
$('run').onclick=()=>{
  try{
    const data=compare($('left').value,$('right').value,$('currency').value);
    report=data;custom=true;
    if(!$('localOption')){const opt=add($('sample'),'option','Your CSVs');opt.id='localOption';opt.value='local'}
    $('sample').value='local';$('import').close();render();
  }catch(e){$('error').textContent=e.message}
};
$('download').onclick=()=>save(new Blob([csv(report)],{type:'text/csv;charset=utf-8'}),'bill-difference.csv');
const mobile=add(document.querySelector('.pager .actions'),'button','CSV ↓','outline');mobile.id='mobileCsv';mobile.onclick=$('download').onclick;
function summary(){
  const {before,after,delta,drivers}=report;
  const gross=drivers.reduce((t,v)=>t+Math.abs(v),0);
  const lines=[custom?'Bill comparison':'Example bill comparison','Net change: '+percent()];
  if($('include').checked)lines.push(money(before)+' → '+money(after)+' ('+money(delta,true)+')');
  lines.push('Share of absolute driver changes');
  drivers.forEach((v,i)=>{if(v)lines.push(names[i]+' '+(v>0?'+':'−')+(Math.abs(v)/gross*100).toFixed(1)+'%'+($('include').checked?' · '+money(v,true):''))});
  if(!gross)lines.push('No net driver changes');
  lines.push('https://azharu6368-ux.github.io/WhyTheBill/');
  $('summary').textContent=lines.join('\n');$('copied').textContent='';return lines;
}
$('share').onclick=()=>{$('include').checked=false;summary();$('sharing').showModal()};
$('include').onchange=summary;
$('sharing').onclose=()=>{$('summary').textContent='';$('include').checked=false};
$('info').onclose=()=>{$('heading').textContent='';$('details').replaceChildren()};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('summary').textContent);$('copied').textContent='Copied.'}catch{$('copied').textContent='Select the preview text and copy manually.'}};
$('card').onclick=()=>{
  const lines=summary(),canvas=document.createElement('canvas');canvas.width=1200;canvas.height=840;
  const c=canvas.getContext('2d');c.fillStyle='#103b33';c.fillRect(0,0,1200,840);
  const text=(s,y,size,color)=>{c.font='600 '+size+'px sans-serif';c.fillStyle=color;c.fillText(s,72,y,1056)};
  text('WhyTheBill   /   '+lines[0],88,32,'#dbfc9e');text(lines[1],198,68,'#fff');
  const url=lines.pop();lines.slice(2).forEach((s,i)=>text(s,288+62*i,32,s.startsWith('Share')?'#b7cac2':'#fff'));
  text(url,790,26,'#dbfc9e');
  canvas.toBlob(b=>{if(b)save(b,'bill-summary.png')});
};
sample('cloud');
