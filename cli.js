#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const {compare}=require('./engine');
try{
  const [prev,next,cur='INR',limit,...rest]=process.argv.slice(2);
  if(!prev||!next||rest.length||(limit!==undefined&&(!/^\d+$/.test(limit)||!Number.isSafeInteger(Number(limit)))))
    throw Error('Usage: node cli.js old.csv new.csv INR [maximum increase in minor units]');
  const read=f=>{if(fs.statSync(f).size>2000000)throw Error('File exceeds 2 MB.');return fs.readFileSync(f,'utf8')};
  const data=compare(read(prev),read(next),cur);
  console.log(JSON.stringify(data,null,2));
  if(limit!==undefined&&data.delta>Number(limit))process.exitCode=1;
}catch(e){console.error(e.message);process.exitCode=2;}
