// One request, one authenticated owner, one conditional commit. Original banks
// remain intact. No ledger, review, identity or academic award is copied here.
import {emptyRewards,reservations} from './ledger.mjs'
import {isDeepStrictEqual as equal} from 'node:util'
const object = x => !!x && typeof x === 'object' && !Array.isArray(x)
const heroId = x => typeof x === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(x)
const tag = x => typeof x === 'string' && x.trim().length > 0
const check = ok => {if (!ok) throw Error('Could not verify pet history. Reopen the game.')}
const places = ['ledger','school']
const empty = () => ({schema:1,heroes:{}})
const original = 'bb-pet-v1-'
const shared = 'bb-pet-shared-v1-'
const canon = task => task.toLowerCase()
function claims(item,plan) {
  const pet=item?.pet
  check(Number.isSafeInteger(item?.rev) && item.rev>=1 && object(pet?.look) &&
    Array.isArray(pet.claims) && typeof pet.spent==='boolean' &&
    Number.isSafeInteger(pet.meals) && pet.meals>=0 && Array.isArray(item.suspended??[]) &&
    pet.meals<=2+5*(pet.claims.length+(item.suspended?.length||0)) &&
    (item.offset===undefined || (Number.isSafeInteger(item.offset) && item.offset>=0)))
  const ids=new Set()
  let protectedMeals=0
  for(const c of item.suspended||[]){
    check(Number.isSafeInteger(c?.used)&&c.used>=0&&c.used<=5)
    protectedMeals+=c.used
  }
  check((pet.protectedMeals??0)===protectedMeals&&protectedMeals<=pet.meals)
  for(const c of [...pet.claims,...item.suspended||[]]){
    check(c?.units===5 && typeof c.task==='string' && /^[a-zA-Z0-9_.:/-]{1,80}$/.test(c.task))
    check(c.receipt===undefined||typeof c.receipt==='string'&&/^[a-f0-9]{32}$/.test(c.receipt))
    if(!c.duplicate){
      check(!ids.has(canon(c.task)))
      ids.add(canon(c.task))
    }
  }
  return reservations(item,plan)
}
function index(banks,plan){
  const paid=new Set(), duplicates=new Set()
  for(const side of places){
    const bank=banks[side]
    check(bank?.schema===1 && object(bank.heroes))
    for(const [id,item] of Object.entries(bank.heroes)){
      check(heroId(id))
      for(const task of claims(item,plan)){
        if(paid.has(task))duplicates.add(task)
        paid.add(task)
      }
    }
  }
  return {paid,duplicates}
}
function association(links){
  check(Array.isArray(links))
  const result={ledger:new Map(),school:new Map()}
  for(const link of links){
    const {from,to}=link||{}
    check(heroId(from) && heroId(to) && !result.ledger.has(to) && !result.school.has(from))
    result.ledger.set(to,from)
    result.school.set(from,to)
  }
  return result
}
async function read(store,key){
  const row=await store.getWithMetadata(key,{type:'json',consistency:'strong'})
  if(row===null)return null
  check(tag(row?.etag) && object(row.data))
  return row
}

export async function petStores(ledgerStore,schoolStore,member,owner,links=[],hero,plan=emptyRewards(member),version){
  check(typeof member==='string' && /^[0-9a-f]{32}$/.test(member) &&
        typeof owner==='string' && /^[0-9a-f]{64}$/.test(owner))
  const linked=association(links)
  const joint=shared+member
  const keys={ledger:original+member,school:original+owner}
  const [current,left,right]=await Promise.all([
    read(ledgerStore,joint),read(ledgerStore,keys.ledger),read(schoolStore,keys.school)
  ])
  // Refuse to continue if an old service has written to either original bank
  // since handover. An unverifiable save must never open a blank replacement.
  const sources={ledger:left?.etag??null,school:right?.etag??null}
  const saved=current?.data
  if(current){
    check(saved.schema===1 && saved.member===member && saved.owner===owner &&
      object(saved.banks) && equal(saved.sources,sources) && Array.isArray(saved.links))
    for(const [from,to] of association(saved.links).school)check(linked.school.get(from)===to)
  }
  const banks=current?saved.banks:{ledger:left?.data??empty(),school:right?.data??empty()}
  const {paid,duplicates}=index(banks,plan)
  const paired=links.filter(({from,to})=>Object.hasOwn(banks.school.heroes,from)&&Object.hasOwn(banks.ledger.heroes,to))
  const conflicts={duplicateTasks:duplicates.size,pairedPets:paired.length}
  // A linked pair uses the existing pet wherever it lives. If both predate the
  // link, each view keeps its own pet. Neither set of claims can be paid again.
  function address(side,id){
    const other=side==='school'?'ledger':'school', alt=linked[side].get(id)
    if(!alt || Object.hasOwn(banks[side].heroes,id))return [side,id]
    if(Object.hasOwn(banks[other].heroes,alt) || side==='school')return [other,alt]
    return [side,id]
  }
  const etag=current?.etag??(left||right?'first-pet-snapshot':null)
  function adapter(side,store){
    const ids=hero===undefined?new Set([...Object.keys(banks[side].heroes),...linked[side].keys()]):new Set([hero])
    const view=empty()
    for(const id of ids){
      if(!heroId(id))continue // petAccount checks the requested character
      const [place,key]=address(side,id)
      if(Object.hasOwn(banks[place].heroes,key))view.heroes[id]=banks[place].heroes[key]
    }
    function selected(key){
      if(typeof key!=='string' || (!key.startsWith(original)&&!key.startsWith(shared)))return false
      check(key===keys[side])
      return true
    }
    async function commit(bank,guard){
      check(bank?.schema===1 && object(bank.heroes) && (etag
        ? guard?.onlyIfMatch===etag && !guard.onlyIfNew
        : guard?.onlyIfNew===true && !guard.onlyIfMatch))
      check(Object.keys(view.heroes).every(id=>Object.hasOwn(bank.heroes,id)))
      const changed=Object.keys(bank.heroes).filter(id=>!Object.hasOwn(view.heroes,id)||!equal(bank.heroes[id],view.heroes[id]))
      check(changed.length===1)
      const id=changed[0]
      check(heroId(id) && (hero===undefined || id===hero))
      const [place,key]=address(side,id)
      const previous=Object.hasOwn(view.heroes,id)?view.heroes[id]:null
      const item=bank.heroes[id],before=previous?claims(previous,plan):new Set(),after=claims(item,plan)
      check(item.rev===(previous?.rev??0)+1 ||
        (previous && item.rev===previous.rev && item.offset!==previous.offset && equal(after,before)))
      for(const task of before)check(after.has(task))
      for(const task of after)check(before.has(task)||!paid.has(task))
      // A decision changed since the review snapshot. Reload before spending.
      if(version!==undefined){
        const live=await ledgerStore.get('players/'+member,{type:'json',consistency:'strong'})
        if((live?.version??0)!==version)return {modified:false}
      }
      const next=structuredClone(banks)
      next[place].heroes[key]=structuredClone(item)
      const data={schema:1,member,owner,sources,links:links.map(({from,to})=>({from,to})),banks:next,conflicts}
      const receipt=await ledgerStore.setJSON(joint,data,current?{onlyIfMatch:current.etag}:{onlyIfNew:true})
      check(receipt?.modified===false || (receipt?.modified===true && tag(receipt.etag) && receipt.etag!==current?.etag))
      return receipt
    }
    // All ordinary service methods remain bound to the real SDK object.
    const methods={
      otherRewards:Object.freeze([...paid]),
      petConflicts:conflicts,
      petSeedId:address(side,hero)[1],
      async getWithMetadata(key,...args){
        if(!selected(key))return store.getWithMetadata(key,...args)
        return etag?{etag,data:structuredClone(view)}:null
      },
      async get(key,opts){
        if(!selected(key))return store.get(key,opts)
        return !etag?null:opts?.type==='json'?structuredClone(view):JSON.stringify(view)
      },
      async setJSON(key,data,guard){
        return selected(key)?commit(data,guard):store.setJSON(key,data,guard)
      },
      async set(key,data,guard){
        return selected(key)?commit(JSON.parse(data),guard):store.set(key,data,guard)
      },
      async delete(key,...args){
        check(!selected(key))
        return store.delete(key,...args)
      }
    }
    return new Proxy(methods,{get(target,k){
      if(Object.hasOwn(target,k))return target[k]
      const value=store[k]
      return typeof value==='function'?value.bind(store):value
    }})
  }
  return {ledger:adapter('ledger',ledgerStore),school:adapter('school',schoolStore),conflicts,
    // Pin an existing save to its physical home, even when a link is added later.
    address:side=>address(side,hero),
    paired:paired.some(({from,to})=>from===hero||to===hero)}
}
