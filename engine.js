'use strict';
// CSV and arithmetic shared by the browser and the CLI. All money is integer cents/paise.
const WhyTheBill = (() => {
  const MAX = 2_000_000;
  const units = ['INR','USD','EUR','GBP','AED','CAD','AUD','SGD'];
  const names = ['Usage','Rates','Added','Removed','Adjustments'];
  const aliases = [
    ['item','sku','product','name','service','description','lineitem','resource','itemid','productname','plan'],
    ['quantity','qty','units','usage','seats','count','volume','consumedquantity'],
    ['unitprice','price','unitrate','rate','priceperunit','costperunit','unitcost','costperseat'],
    ['amount','total','billed','linetotal','billedamount','netamount','cost','lineamount'],
    ['currency','currencycode','billingcurrency']
  ];
  function fail(s) {throw new Error(s)}
  function parse(src) {
    if(typeof src!=='string'||src.length>MAX) fail('Choose a CSV file under 2 MB.');
    const text=src.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)) fail('Use a UTF-8 CSV or pasted table.');
    const head=text.split('\n',1)[0];
    const sep=head.includes('\t')?'\t':head.includes(';')&&!head.includes(',')?';':',';
    let row=[], rows=[], field='', quoted=false, ended=false;
    for(let i=0;i<=text.length;i++){
      const c=text[i]??'\n';
      if(quoted){
        if(c!=='"')field+=c;
        else if(text[i+1]==='"'){field+='"';i++}
        else {quoted=false;ended=true}
      } else if(c===sep||c==='\n'){
        row.push(field.trim());field='';ended=false;
        if(row.length>80)fail('Keep at most 80 columns.');
        if(c==='\n'){
          if(row.length>1||row[0])rows.push(row);
          if(rows.length>5001) fail('Keep at most 5,000 items per bill.');
          row=[];
        }
      } else if(ended){if(!/[ \t]/.test(c))fail('Unexpected character after closing quote.')}
      else if(c==='"'){if(field.trim())fail('Unexpected quote in field.');field='';quoted=true}
      else field+=c;
    }
    if(quoted)fail('An opening quote has no closing quote.');
    if(rows.length<2)fail('Include a header and at least one line item.');
    return rows;
  }
  function scale(s,decimals,line,label,signed){
    if(s.length>28||!(/^-?\d+(\.\d+)?$/.test(s))||(!signed&&s.startsWith('-')))
      fail('Row '+line+': check '+label+'. Use plain numbers with a decimal point.');
    const [a,b='']=s.replace(/^-/,'').split('.');
    if(b.length>decimals)fail('Row '+line+': '+label+' allows up to '+decimals+' decimal places.');
    const value=BigInt(a+b.padEnd(decimals,'0'));
    return s.startsWith('-')?-value:value;
  }
  function multiply(q,p){
    const n=q*p;
    const abs=n<0n?-n:n;
    return ((abs+5000000000n)/10000000000n)*(n<0n?-1n:1n);
  }
  function bill(src,cur){
    const [header,...rows]=parse(src);
    const keys=header.map(s=>s.toLowerCase().replace(/[\s_.-]/g,''));
    const idx=aliases.map((group,k)=>{
      const pos=keys.flatMap((v,i)=>group.includes(v)?[i]:[]);
      if(pos.length>1)fail('Keep just one '+group[0]+' column.');
      if(pos.length===0&&k<3) fail('Missing '+['item','quantity','unit_price'][k]+' column. See the template.');
      return pos[0];
    });
    const map=new Map();
    rows.forEach((r,i)=>{
      const line=i+2;
      if(r.length!==header.length)fail('Row '+line+': column count differs from the header.');
      const [item,qty,rate,total,currency]=idx.map(j=>r[j]);
      if(!item||item.length>180||/[\r\n\t\u202a-\u202e\u2066-\u2069]/.test(item))
        fail('Row '+line+': use a short, single-line item name.');
      if(map.has(item))fail('Row '+line+': duplicate item. Give each line a unique, stable ID.');
      if(currency!==undefined&&currency.toUpperCase()!==cur)fail('Row '+line+': currency must match '+cur+'. No FX conversion is performed.');
      const q=scale(qty,6,line,'quantity',false),p=scale(rate,6,line,'unit price',true);
      const expected=multiply(q,p);
      const paid=total===undefined?expected:scale(total,2,line,'amount',true);
      if([expected,paid].some(x=>x>99999999999999n||x< -99999999999999n)) fail('Row '+line+': amount is too large.');
      map.set(item,{q,p,qty,rate,paid,adjust:paid-expected});
    });
    return map;
  }
  const safe=n=>{
    if(n>99999999999999n||n< -99999999999999n)fail('Value exceeds the supported reporting range.');
    return Number(n);
  };
  function compare(previous,current,cur='INR'){
    if(!units.includes(cur))fail('Unsupported currency.');
    function read(t,label){try{return bill(t,cur)}catch(e){fail(label+' — '+e.message)}}
    const a=read(previous,'Previous bill'),b=read(current,'Current bill');
    const sums=names.map(()=>0n),rows=[];
    let before=0n,after=0n;
    for(const item of new Set([...a.keys(),...b.keys()])){
      const x=a.get(item),y=b.get(item);
      const start=x?.paid??0n,end=y?.paid??0n,delta=end-start;
      before+=start;after+=end;
      const parts=names.map(()=>0n);
      if(!x)parts[2]=end;
      else if(!y)parts[3]=-start;
      else {
        const midpoint=multiply(y.q,x.p);
        parts[0]=midpoint-multiply(x.q,x.p);
        parts[1]=multiply(y.q,y.p)-midpoint;
        parts[4]=y.adjust-x.adjust;
      }
      if(parts.reduce((s,v)=>s+v,0n)!==delta)fail('Could not reconcile line.');
      parts.forEach((n,i)=>sums[i]+=n);
      const state=!x?'Added':!y?'Removed':x.q!==y.q||x.p!==y.p||x.adjust!==y.adjust?'Changed':'Unchanged';
      const view=v=>v?{quantity:v.qty,price:v.rate,adjustment:safe(v.adjust)}:null;
      rows.push({item,state,old:view(x),now:view(y),before:safe(start),after:safe(end),delta:safe(delta),parts:parts.map(safe)});
    }
    if(sums.reduce((s,v)=>s+v,0n)!==after-before)fail('Totals did not reconcile.');
    rows.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||a.item.localeCompare(b.item,'en'));
    return {currency:cur,before:safe(before),after:safe(after),delta:safe(after-before),drivers:sums.map(safe),rows};
  }
  function csv(report){
    const cell=s=>'"'+String(s).replace(/"/g,'""')+'"';
    const money=v=>(v/100).toFixed(2);
    return [['Item','State','Currency','Previous','Current','Change',...names].join(','),
      ...report.rows.map(r=>[cell((/^[=+@\-\t\r\n＝＋－＠]/.test(r.item)?"'":'')+r.item),r.state,report.currency,...[r.before,r.after,r.delta,...r.parts].map(money)].join(','))
    ].join('\r\n');
  }
  return {compare,csv,units,names};
})();
if(typeof module!=='undefined')module.exports=WhyTheBill;
