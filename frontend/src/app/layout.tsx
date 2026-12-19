import type {Metadata} from 'next';import {Inter} from 'next/font/google';import './globals.css';import './extra.css';import Providers from './providers';import {APP_NAME,APP_TAGLINE} from '@/lib/config';
const inter=Inter({subsets:['latin'],variable:'--font-inter'});export const metadata:Metadata={title:`${APP_NAME} | ${APP_TAGLINE}`,description:APP_TAGLINE};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body className={inter.className}><Providers>{children}</Providers></body></html>}
