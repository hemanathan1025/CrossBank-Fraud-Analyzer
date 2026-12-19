import crypto from 'node:crypto';

const PHONE_RE = /^\d{10}$/;
const MAX_OTP_ATTEMPTS = 5;

interface OtpEntry {
  otp: string;
  expiresAt: number;
  attempts: number;
}

const otpStore = new Map<string, OtpEntry>();

export function sendOtpForPhone(phone: string): { demoOtp: string } {
  if (!PHONE_RE.test(phone)) {
    throw new Error('Enter a valid 10-digit phone number');
  }
  const otp = String(crypto.randomInt(100000, 1000000));
  otpStore.set(phone, {
    otp,
    expiresAt: Date.now() + 5 * 60 * 1000,
    attempts: 0,
  });
  return { demoOtp: otp };
}

export function verifyOtpForPhone(
  phone: string,
  otp: string
): { valid: boolean; token?: string } {
  const entry = otpStore.get(phone);
  if (!entry || Date.now() > entry.expiresAt) {
    otpStore.delete(phone);
    return { valid: false };
  }

  entry.attempts += 1;
  if (entry.attempts > MAX_OTP_ATTEMPTS) {
    otpStore.delete(phone);
    return { valid: false };
  }

  const expected = Buffer.from(entry.otp);
  const provided = Buffer.from(otp);
  const isMatch =
    expected.length === provided.length && crypto.timingSafeEqual(expected, provided);

  if (!isMatch) {
    if (entry.attempts >= MAX_OTP_ATTEMPTS) {
      otpStore.delete(phone);
    }
    return { valid: false };
  }

  otpStore.delete(phone);
  return {
    valid: true,
    token: `cb_${crypto.randomBytes(24).toString('hex')}`,
  };
}
