import {phoneSchema} from '@/lib/utils/validators';
let activeOtp:string|null=null;let activePhone:string|null=null;
export async function sendOtp(phone:string):Promise<{demoOtp:string}>{if(!phoneSchema.safeParse(phone).success)throw new Error('Enter a valid 10-digit phone number');activePhone=phone;activeOtp=String(Math.floor(100000+Math.random()*900000));return {demoOtp:activeOtp};}
export async function verifyOtp(phone:string,otp:string):Promise<boolean>{return phone===activePhone&&otp===activeOtp;}
