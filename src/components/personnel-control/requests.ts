/** Coordinates one shared control read and invalidations during that read. */
export function createControlRequests() {
 let version=0,lifetime=0,mounted=false,needsRefresh=false
 let activeRead:{version:number;promise:Promise<void>}|undefined
 const pending={current:false}
 const read=(run:(request:number,lifetime:number)=>Promise<void>):Promise<void>=>{
  if(!mounted)return Promise.resolve()
  if(activeRead){
   if(activeRead.version===version)return activeRead.promise
   return activeRead.promise.then(()=>read(run))
  }
  const request=version,life=lifetime
  needsRefresh=false
  const promise=run(request,life).finally(()=>{
   if(activeRead?.promise===promise)activeRead=undefined
  })
  activeRead={version:request,promise}
  return promise.then(()=>{
   if(mounted&&life===lifetime&&needsRefresh)return read(run)
  })
 }
 return {
  pending,activate:()=>{mounted=true;version++},stop:()=>{mounted=false;version++;lifetime++;needsRefresh=false;activeRead=undefined},mounted:()=>mounted,
  lifetime:()=>lifetime,currentLifetime:(value:number)=>mounted&&value===lifetime,
  revision:()=>version,current:(request:number)=>mounted&&request===version,
  read,invalidate:()=>{version++;needsRefresh=true;return version},
  beginMutation:()=>{if(!mounted||pending.current)return null;pending.current=true;version++;return version},
  acceptMutation:()=>{version++;needsRefresh=false;return version},
  endMutation:()=>{pending.current=false},
 }
}
