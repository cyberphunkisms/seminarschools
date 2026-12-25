'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function verifyReviewedPublicGeometry(root,publicRoot,receipt,source) {
  if (receipt.schema !== 'geometry-reviewed-public-routes-v1' ||
      !receipt.publicRoutes || Array.isArray(receipt.publicRoutes) ||
      receipt.total !== Object.keys(receipt.publicRoutes).length ||
      !Array.isArray(receipt.samePathRoutes) || new Set(receipt.samePathRoutes).size !== receipt.samePathRoutes.length ||
      Object.keys(receipt).sort().join(',') !== 'publicRoutes,samePathRoutes,schema,total') throw new Error('Unverified public geometry route receipt');
  function verifiedPath(base, relative) {
    if (typeof relative !== 'string' || relative.startsWith('/') || relative.includes('\\') || relative.split('/').some(x=>!x||x==='.'||x==='..')) throw new Error('Unsafe geometry public route');
    const file=path.resolve(base,relative);
    if (!file.startsWith(path.resolve(base)+path.sep) || !fs.existsSync(file) || !fs.lstatSync(file).isFile() || fs.realpathSync(file)!==file) throw new Error('Missing/linked geometry public route '+relative);
    return file;
  }
  const samePath = new Set(receipt.samePathRoutes);
  const generatedOwners = new Map();
  for (const [route,expected] of Object.entries(receipt.publicRoutes)) {
    if (!route.endsWith('.html') || !/^[a-f0-9]{64}$/.test(expected)) throw new Error('Incomplete public geometry route proof '+route);
    const generated=verifiedPath(publicRoot,route);
    if(crypto.createHash('sha256').update(fs.readFileSync(generated)).digest('hex')!==expected)throw new Error('Reviewed public geometry output changed '+route);
    if(samePath.has(route)){
      const owned=verifiedPath(root,route);
      if(!source.includes(owned))source.push(owned);
    }else generatedOwners.set(route,{public_sha256:expected});
  }
  for(const route of samePath) if(!Object.hasOwn(receipt.publicRoutes,route))throw new Error('Unknown same-path public geometry route '+route);
  return generatedOwners;
}
module.exports={verifyReviewedPublicGeometry};
