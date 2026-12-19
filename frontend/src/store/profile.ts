'use client';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { UserProfile } from '@/types';
import { apiBase, dataSource } from '@/lib/api/client';
import { getPersistStorage } from './storage';

const initial: UserProfile = {
  phone: '',
  name: 'Alex Morgan',
  email: 'alex.morgan@northstar.example',
  organization: 'Northstar Bank',
  role: 'analyst',
};

interface ProfileState {
  profile: UserProfile;
  riskThreshold: number;
  save: (profile: UserProfile) => void;
  setPhone: (phone: string) => void;
  setRiskThreshold: (threshold: number) => void;
}

export const useProfile = create<ProfileState>()(
  persist(
    (set) => ({
      profile: initial,
      riskThreshold: 60,
      save: (profile) => {
        set({ profile });
        if (dataSource === 'api' && profile.phone) {
          void fetch(`${apiBase}/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(profile),
          }).catch(() => {});
        }
      },
      setPhone: (phone) => {
        set((state) => ({ profile: { ...state.profile, phone } }));
        if (dataSource === 'api' && phone) {
          void fetch(`${apiBase}/users/${encodeURIComponent(phone)}`)
            .then((res) => (res.ok ? (res.json() as Promise<UserProfile>) : null))
            .then((remote) => {
              if (remote?.phone) {
                set({ profile: remote });
              }
            })
            .catch(() => {});
        }
      },
      setRiskThreshold: (riskThreshold) => set({ riskThreshold }),
    }),
    { name: 'fin06-profile', storage: createJSONStorage(getPersistStorage) }
  )
);
