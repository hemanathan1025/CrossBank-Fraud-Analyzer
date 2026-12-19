'use client';
import dynamic from 'next/dynamic';import {Suspense} from 'react';import {PageHeading} from '@/components/ui';
const NetworkGraph=dynamic(()=>import('@/components/NetworkGraph'),{ssr:false,loading:()=> <div className="skeleton" style={{height:570}}/>});
export default function NetworkPage(){return <Suspense fallback={<div className="skeleton"/>}><PageHeading eyebrow="NETWORK INTELLIGENCE" title="Transaction network" description="Explore cross-bank connections, suspicious structures, and account flows."/><NetworkGraph/></Suspense>}
