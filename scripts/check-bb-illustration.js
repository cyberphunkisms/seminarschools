#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {verifyBBIllustration}=require('./lib/bb-illustration-context');
try{
  if(!process.argv[2])throw Error('Usage: node scripts/check-bb-illustration.js PLAN.json [REVIEW.json IMAGE]');
  const plan=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const result=verifyBBIllustration(plan,{root:path.resolve(__dirname,'..'),
    review:process.argv[3]?JSON.parse(fs.readFileSync(process.argv[3],'utf8')):null,imagePath:process.argv[4]});
  console.log(JSON.stringify(result,null,2));
}catch(error){console.error(error.message);process.exitCode=1;}
