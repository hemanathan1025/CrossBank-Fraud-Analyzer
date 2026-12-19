'use client';
import {Suspense} from 'react';import {usePathname} from 'next/navigation';import AuthGuard from '@/components/auth/AuthGuard';import EmptyState from '@/components/EmptyState';import Shell from '@/components/Shell';import {useAnalysis} from '@/store/analysis';
function ProtectedShell({children}:{children:React.ReactNode}){const pathname=usePathname(),hasAnalysis=useAnalysis(s=>!!s.record);const isUtility=pathname==='/upload'||pathname==='/settings';return <AuthGuard><Shell>{hasAnalysis||isUtility?children:<EmptyState/>}</Shell></AuthGuard>}
export default function AppLayout({children}:{children:React.ReactNode}){return <Suspense fallback={<div className="auth-loading"><span className="spinner"/></div>}><ProtectedShell>{children}</ProtectedShell></Suspense>}
