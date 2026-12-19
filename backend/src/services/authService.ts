import crypto from 'node:crypto';

const PHONE_RE = /^\d{10}$/;
const otpStore = new Map<string, { otp: string; expiresAt: number }>();

export function sendOtpForPhone(phone: string): { demoOtp: string } {
  if (!PHONE_RE.test(phone)) {
    throw new Error('Enter a valid 10-digit phone number');
  }
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  otpStore.set(phone, {
    otp,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
  return { demoOtp: otp };
}

export function verifyOtpForPhone(
  phone: string,
  otp: string
): { valid: boolean; token?: string } {
  const entry = otpStore.get(phone);
  if (!entry || Date.now() > entry.expiresAt) {
    return { valid: false };
  }
  if (entry.otp !== otp) {
    return { valid: false };
  }
  otpStore.delete(phone);
  return {
    valid: true,
    token: `cb_${crypto.randomBytes(16).toString('hex')}`,
  };
}
