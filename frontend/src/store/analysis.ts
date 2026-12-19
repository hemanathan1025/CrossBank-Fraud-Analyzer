'use client';
import {create} from 'zustand';import {createJSONStorage,persist} from 'zustand/middleware';import type {AnalysisRecord} from '@/types';import {getPersistStorage} from './storage';
interface AnalysisState{record:AnalysisRecord|null;setRecord:(record:AnalysisRecord)=>void;clear:()=>void}
export const useAnalysis=create<AnalysisState>()(persist(set=>({record:null,setRecord:record=>set({record}),clear:()=>set({record:null})}),{name:'fin06-analysis',storage:createJSONStorage(getPersistStorage)}));
