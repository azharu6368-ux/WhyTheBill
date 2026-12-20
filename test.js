'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {compare,csv}=require('./engine'),fs=require('node:fs');
const h='item,quantity,unit_price\n', sample=h+'A,1,10';
const one=(x,y)=>compare(h+x,h+y);
const data=()=>compare(...['previous','current'].map(x=>fs.readFileSync(x+'.csv','utf8')));
test('worked example ties to the cent',()=>{
  const r=data();assert.deepEqual([r.before,r.after,r.delta],[9200000,11379500,2179500]);
  assert.deepEqual(r.drivers,[1262000,727500,550000,-360000,0]);
  assert.equal(r.rows[0].item,'Compute hours');
});
test('rate and volume interaction is assigned to price',()=>assert.deepEqual(one('A,2,10','A,3,12').drivers,[1000,600,0,0,0]));
test('reductions and reversals of credits',()=>assert.deepEqual(one('A,1,-25','B,1,-20').drivers,[0,0,-2000,2500,0]));
test('rounds ties away from zero, including credits',()=>{
  const r=one('a,1,-0.005','a,1,0.005');assert.deepEqual([r.before,r.after,r.delta],[-1,1,2]);
});
test('fractional usage and six-place prices',()=>assert.equal(one('A,1.25,0.125001','A,1,0.005001').before,16));
test('a billed residual is independent of price',()=>{
  const t='sku,qty,rate,amount\nA,2,4,';
  assert.deepEqual(compare(t+'8.10',t+'7.20').drivers,[0,0,0,0,-90]);
});
test('UTF-8 BOM, tabs, CRLF, quotes and aliases',()=>{
  const a='\uFEFFsku\tseats\tprice\r\n"A, ""1"""\t3\t4.00\r\n';
  assert.equal(compare(a,'item;qty;rate\nA, "1";3;4'.replace('A, "1"','"A, ""1"""')).delta,0);
});
test('unique IDs and strict shape',()=>{
  for(const input of [sample+'\nA,1,0',sample+',oops',h+'a,,2',h+',2,3',h+'a,-1,1',h+'a,NaN,2',h+'a,0,1e3',h+'a,1,0.1234567',h+'a,2,3"',h+'"a,2,3',h,'item,sku,usage,rate\nx,y,1,2','ok,qty,price\nb,1,2',h+'a,999999999999,5'])assert.throws(()=>compare(input,sample));
});
test('currency disagreement blocks comparison',()=>assert.throws(()=>compare(sample,'item,qty,price,currency\nx,1,3,USD','INR'),/currency/));
test('duplicate keys are not silently netted',()=>assert.throws(()=>compare(sample,sample+'\nA,2,4'),/duplicate/));
test('offsetting changes still visible',()=>{
 const r=one('x,10,2','x,5,4');assert.equal(r.delta,0);assert.equal(r.rows[0].state,'Changed');
});
test('spreadsheet formula prefixes escaped on export',()=>{
  for(const v of ['=1+1','+1','-2','@x'])assert.ok(csv(one(v+',1,1',v+',2,1')).includes(String.fromCharCode(34,39)+v+'"'));
});
test('5000 items and a hard limit',()=>{
 const table=h+Array.from({length:5000},(_,i)=>i+',1,1').join('\n');
 assert.equal(compare(table,table).rows.length,5000);assert.throws(()=>compare(table+'\nother,1,2',sample),/5,000/);
});
test('2000 generated pairs balance against independent integer arithmetic',()=>{
 let n=117;function next(){n=n*16807%2147483647;return n%200}
 for(let i=0;i<2000;i++){
   let a=next(),b=next(),p=next()-100,q=next()-100;
   let r=one('x,'+a+','+p,'x,'+b+','+q);
   assert.equal(r.delta,(b*q-a*p)*100);assert.equal(r.drivers.reduce((x,y)=>x+y),r.delta);
   assert.deepEqual(r.drivers.slice(0,2),[(b-a)*p*100||0,b*(q-p)*100||0]);
 }
});
test('CLI exact budget equality passes and bad input exits 2',()=>{
 const run=(c,t)=>require('node:child_process').spawnSync(process.execPath,['cli.js','previous.csv','current.csv',c,t]).status;
 assert.equal(run('INR','2179500'),0);assert.equal(run('INR','2179499'),1);assert.equal(run('JPY','0'),2);
});
