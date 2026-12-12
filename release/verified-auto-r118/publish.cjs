'use strict';
// Last build step for the reviewed public asset delta. No change to protected-source handling.
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const H=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const here=__dirname,pub=path.join(here,'../../public'),marker='site-release.json';
const read=x=>fs.readFileSync(x);
const manifestBytes=read(path.join(here,'manifest.json'));
a.equal(H(manifestBytes),'1ffe283641e9cb329797d47ca1742e5cf126594ccd634510bea0172073b4bef6','Manifest pin mismatch.');
const m=JSON.parse(manifestBytes);
a.equal(m.baseRelease,'seminar-schools-r107-2026-12-12');
a.equal(m.newRelease,'seminar-schools-r118-2026-12-12');
const safe=s=>typeof s==='string'&&/^[A-Za-z0-9._/-]+$/.test(s)&&s.split('/').every(n=>n&&n!=='.'&&n!=='..');
const allow=s=>safe(s)&&/^(?:bbinvite\/|bookwormcard\/pdf\/books\/first-letters-writing-edition\.pdf$|dominusmundi\/mindmap\/|leizu\/(?:language-state\.js$|(?:(?:fr|fa|zh-hans|zh-hant)\/)?toronto-tutoring\/index\.html$)|polymyth\/trace\/index\.html$|polymythpersonalitytest\/pilot\/|polymythseminars\/)/.test(s);
function inventory(root){
 const out=Object.create(null);
 function walk(dir){
  for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((x,y)=>x.name<y.name?-1:x.name>y.name?1:0)){
   const f=path.join(dir,e.name);if(e.isDirectory()){walk(f);continue;}
   a(e.isFile(),'Public payload must contain ordinary files only.');
   const rel=path.relative(root,f).split(path.sep).join('/');
   if(rel===marker)continue;
   const b=read(f);out[rel]=[b.length,H(b)];
  }
 }
 walk(root);return out;
}
const hashMap=d=>H(Buffer.from(JSON.stringify(d)));
const before=inventory(pub);
a.equal(Object.keys(before).length,m.publicFileCount-1);
a.equal(hashMap(before),m.expectedBasePublicNoMarker,'The preflight base no longer matches. Do not publish.');
const old=JSON.parse(read(path.join(pub,marker)));
a.equal(old.release_id,m.baseRelease);
if(process.env.NETLIFY==='true'){a.match(old.commit,/^[a-f0-9]{40}$/);a.equal(old.commit,process.env.COMMIT_REF);}
// Reconstruct the 25 verified visitor files from a small, exact Git patch.
// Neither the raw site ZIP nor any private source, credentials, or journals are published.
const patch=path.join(here,'public-assets.patch');
a.equal(H(read(patch)),'1b39ccf611d9d7b71b9bb87df7a62d4409c972ec4ebcf447756f230068e2935a','Public patch pin mismatch.');
const os=require('node:os'), cp=require('node:child_process');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'seminar-release-'));
let staged;
try {
 const seen=new Set();
 for(const r of m.files){
  a(allow(r.path)&&!seen.has(r.path),r.path);seen.add(r.path);
  const f=path.join(pub,r.path), g=path.join(scratch,r.path);
  a.equal(fs.realpathSync(f),f);a(fs.lstatSync(f).isFile());
  a.deepEqual(before[r.path],[r.fromBytes,r.fromSha],r.path);
  fs.mkdirSync(path.dirname(g),{recursive:true});
  fs.copyFileSync(f,g,fs.constants.COPYFILE_EXCL);
 }
 const git=(...args)=>cp.execFileSync('git',['-c','core.autocrlf=false','apply','--binary','--whitespace=nowarn',...args,patch],{cwd:scratch,stdio:['ignore','pipe','pipe']});
 git('--check');
 git();
 const projected=inventory(scratch);
 a.equal(Object.keys(projected).length,seen.size,'Unexpected files created in patch staging.');
 staged=m.files.map(r=>{
  a.deepEqual(projected[r.path],[r.bytes,r.sha],r.path);
  return {f:path.join(pub,r.path),b:read(path.join(scratch,r.path)),r};
 });
} finally {fs.rmSync(scratch,{recursive:true,force:true});}
const expected={...before};
for(const {r} of staged)expected[r.path]=[r.bytes,r.sha];
a.equal(hashMap(expected),m.expectedTargetPublicNoMarker,'The approved deltas do not exactly produce the intended site.');
function swap(f,b){const t=f+'.verified-'+process.pid;fs.writeFileSync(t,b,{flag:'wx'});fs.renameSync(t,f);}
for(const {f,b} of staged)swap(f,b);
const after=inventory(pub);a.deepEqual(Object.entries(after),Object.entries(expected));
const next={...old,release_id:m.newRelease,predecessor_release_id:m.baseRelease,note:'Verified public Seminar Schools updates. Preserves protected learning and existing site configuration.',asset_digests:{...old.asset_digests,...Object.fromEntries(staged.map(({r})=>[r.path,r.sha]))}};
swap(path.join(pub,marker),Buffer.from(JSON.stringify(next,null,2)+'\n'));
console.log('Verified public release: '+m.newRelease+'. '+staged.length+' intended files changed. '+m.publicFileCount+' public paths retained.');
