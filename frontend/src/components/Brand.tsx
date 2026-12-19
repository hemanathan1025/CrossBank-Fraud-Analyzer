import Link from 'next/link';
import {Network} from 'lucide-react';
import {APP_NAME,APP_TAGLINE} from '@/lib/config';

export default function Brand({className=''}:{className?:string}){
 return <Link href="/" className={`brand ${className}`.trim()} aria-label={`${APP_NAME} home`}>
  <span className="brand-mark"><Network size={19}/></span>
  <span>{APP_NAME}<small>{APP_TAGLINE}</small></span>
 </Link>
}
