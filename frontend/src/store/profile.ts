'use client';
import {create} from 'zustand';import {createJSONStorage,persist} from 'zustand/middleware';import type {UserProfile} from '@/types';import {getPersistStorage} from './storage';
const initial:UserProfile={phone:'',name:'Alex Morgan',email:'alex.morgan@northstar.example',organization:'Northstar Bank',role:'analyst'};
interface ProfileState{profile:UserProfile;riskThreshold:number;save:(profile:UserProfile)=>void;setPhone:(phone:string)=>void;setRiskThreshold:(threshold:number)=>void}
export const useProfile=create<ProfileState>()(persist(set=>({profile:initial,riskThreshold:60,save:profile=>set({profile}),setPhone:phone=>set(state=>({profile:{...state.profile,phone}})),setRiskThreshold:riskThreshold=>set({riskThreshold})}),{name:'fin06-profile',storage:createJSONStorage(getPersistStorage)}));
