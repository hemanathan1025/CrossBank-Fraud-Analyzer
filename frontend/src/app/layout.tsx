import type {Metadata} from 'next';import {Inter} from 'next/font/google';import './globals.css';import './extra.css';import Providers from './providers';
const inter=Inter({subsets:['latin'],variable:'--font-inter'});export const metadata:Metadata={title:'FIN06 | Mule Network Detection',description:'Cross-bank fraud analytics demo'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body className={inter.className}><Providers>{children}</Providers></body></html>}
