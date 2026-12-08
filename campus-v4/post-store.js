'use strict';
// One entry per submission lets different tabs append without replacing each other's photos.
const memoryStore=(()=>{
  const places=new Map(),urls=new Map();
  let database=null;
  function collect(item){
    if(!places.has(item.place))places.set(item.place,new Map());
    places.get(item.place).set(item.id,item);
  }
  function readLegacy(){
    try{
      let data=JSON.parse(localStorage.getItem('campus-memory-by-place')||'null');
      if(!data){
        const earlier=JSON.parse(localStorage.getItem('graduation-door-memory')||'{}');
        data={};
        for(const [old,id] of [[0,28727],[2,28723],[3,28722],[4,28733],[5,28737]])data[id]=earlier?.[old];
      }
      for(const [place,texts] of Object.entries(data)){
        if(!Array.isArray(texts))continue;
        texts.forEach((text,i)=>{if(typeof text==='string'&&text.trim())collect({id:'legacy-'+place+'-'+i,place:+place,text,created:i});});
      }
    }catch{}
  }
  async function initialize(){
    readLegacy();
    try{
      database=await new Promise((resolve,reject)=>{
        const req=indexedDB.open('campus-postcards',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('posts',{keyPath:'id'});
        req.onsuccess=()=>resolve(req.result);req.onerror=reject;req.onblocked=reject;
      });
      const items=await new Promise((resolve,reject)=>{
        const req=database.transaction('posts').objectStore('posts').getAll();req.onsuccess=()=>resolve(req.result);req.onerror=reject;
      });
      items.forEach(collect);
      database.onversionchange=()=>{database.close();database=null;};
    }catch{database=null;}
  }
  const ready=initialize();
  async function publish(place,text,photo){
    const entry={id:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),place,text,photo,created:Date.now()};
    await ready;
    let persisted=false;
    if(database)try{
      await new Promise((resolve,reject)=>{
        const tx=database.transaction('posts','readwrite');tx.objectStore('posts').add(entry);
        tx.oncomplete=resolve;tx.onerror=reject;tx.onabort=reject;
      });persisted=true;
    }catch{}
    collect(entry);return {entry,persisted};
  }
  function list(place){return Array.from(places.get(place)?.values()||[]).sort((a,b)=>b.created-a.created);}
  function photoUrl(entry){
    if(!entry.photo)return '';
    if(!urls.has(entry.id))urls.set(entry.id,URL.createObjectURL(entry.photo));
    return urls.get(entry.id);
  }
  return {ready,publish,list,photoUrl};
})();

