'use client';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';import {ThemeProvider} from 'next-themes';import {useState} from 'react';import Toaster from '@/components/Toaster';
export default function Providers({children}:{children:React.ReactNode}){const [client]=useState(()=>new QueryClient({defaultOptions:{queries:{staleTime:60_000,retry:1}}}));return <QueryClientProvider client={client}><ThemeProvider attribute="class" defaultTheme="light" enableSystem><Toaster/>{children}</ThemeProvider></QueryClientProvider>}
