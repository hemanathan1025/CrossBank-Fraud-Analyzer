import type {StateStorage} from 'zustand/middleware';
const memory=new Map<string,string>();const fallback:StateStorage={getItem:name=>memory.get(name)??null,setItem:(name,value)=>{memory.set(name,value)},removeItem:name=>{memory.delete(name)}};
export function getPersistStorage():StateStorage{try{if(typeof window!=='undefined'&&window.localStorage)return window.localStorage}catch{}return fallback}
