'use client';
import {create} from 'zustand';
type UIState={selectedAccount:string|null;bank:string;pattern:string;minScore:number;setSelectedAccount:(id:string|null)=>void;setBank:(v:string)=>void;setPattern:(v:string)=>void;setMinScore:(v:number)=>void};
export const useUI=create<UIState>(set=>({selectedAccount:null,bank:'all',pattern:'all',minScore:0,setSelectedAccount:id=>set({selectedAccount:id}),setBank:bank=>set({bank}),setPattern:pattern=>set({pattern}),setMinScore:minScore=>set({minScore})}));
