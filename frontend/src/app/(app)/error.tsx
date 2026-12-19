'use client';
export default function ErrorPage({error,reset}:{error:Error&{digest?:string};reset:()=>void}){return <div className="state-box"><b>Something went wrong</b><span>{error.message||'The view could not be loaded.'}</span><button className="button secondary" onClick={()=>reset()}>Try again</button></div>}
