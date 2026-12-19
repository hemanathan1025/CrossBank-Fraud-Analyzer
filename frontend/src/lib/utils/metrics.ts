import type { Account } from '@/types';
export interface Confusion {tp:number;fp:number;tn:number;fn:number}
export function confusionAtThreshold(accounts:Account[],threshold:number):Confusion { const c={tp:0,fp:0,tn:0,fn:0}; for(const a of accounts){ if(a.label===undefined)continue; const pred=a.risk_score>=threshold, actual=a.label===1; if(pred&&actual)c.tp++;else if(pred)c.fp++;else if(actual)c.fn++;else c.tn++; } return c; }
export function calculateMetrics(c:Confusion){const precision=c.tp+c.fp?c.tp/(c.tp+c.fp):0,recall=c.tp+c.fn?c.tp/(c.tp+c.fn):0;return {precision,recall,f1:precision+recall?2*precision*recall/(precision+recall):0,fpr:c.fp+c.tn?c.fp/(c.fp+c.tn):0,confusion:c};}
export function metricsAtThreshold(accounts:Account[],threshold:number){return calculateMetrics(confusionAtThreshold(accounts,threshold));}
export function precisionAtK(accounts:Account[],ks=[10,25,50,100]){const rows=accounts.filter(a=>a.label!==undefined).sort((a,b)=>b.risk_score-a.risk_score);return ks.map(k=>({k,value:rows.slice(0,k).length?rows.slice(0,k).filter(a=>a.label===1).length/rows.slice(0,k).length:0}));}
