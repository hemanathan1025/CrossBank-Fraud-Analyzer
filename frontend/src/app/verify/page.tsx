'use client';
import {Suspense} from 'react';import {VerifyForm} from '@/components/auth/VerifyForm';
export default function VerifyPage(){return <Suspense fallback={<div className="auth-loading"><span className="spinner"/></div>}><VerifyForm/></Suspense>}
