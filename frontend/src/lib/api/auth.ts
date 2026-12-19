import { phoneSchema } from '@/lib/utils/validators';
import { apiBase } from './client';

export const authMode = process.env.NEXT_PUBLIC_AUTH_MODE === 'live' ? 'live' : 'demo';

let activeOtp: string | null = null;
let activePhone: string | null = null;

export async function sendOtp(phone: string): Promise<{ demoOtp?: string }> {
  if (!phoneSchema.safeParse(phone).success) {
    throw new Error('Enter a valid 10-digit phone number');
  }

  if (authMode === 'live') {
    const response = await fetch(`${apiBase}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    });
    if (!response.ok) {
      throw new Error(`Could not send OTP (${response.status})`);
    }
    return (await response.json()) as { demoOtp?: string };
  }

  activePhone = phone;
  activeOtp = String(Math.floor(100000 + Math.random() * 900000));
  return { demoOtp: activeOtp };
}

export async function verifyOtp(phone: string, otp: string): Promise<boolean> {
  if (authMode === 'live') {
    const response = await fetch(`${apiBase}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, otp }),
    });
    if (!response.ok) return false;
    const data = (await response.json()) as { valid?: boolean };
    return Boolean(data.valid);
  }

  return phone === activePhone && otp === activeOtp;
}
