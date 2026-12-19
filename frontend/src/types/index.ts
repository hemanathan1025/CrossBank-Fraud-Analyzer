export type CustomerType = 'individual'|'merchant'|'payroll'|'utility'|'marketplace';
export type RiskLevel = 'low'|'medium'|'high'|'critical';
export type Pattern = 'fan_in'|'fan_out'|'layering_chain'|'cycle'|'smurfing';
export interface Account { id:string; bank:string; customer_type:CustomerType; risk_score:number; risk_level:RiskLevel; reason_codes:string[]; cluster_id:string|null; is_legit_hub:boolean; in_degree:number; out_degree:number; total_in:number; total_out:number; label?:0|1 }
export interface Cluster { id:string; pattern:Pattern; account_ids:string[]; banks:string[]; total_amount:number; avg_risk:number; size:number }
export interface GraphData { nodes:{id:string;bank:string;risk_score:number;cluster_id:string|null;is_legit_hub:boolean;label?:0|1}[]; edges:{source:string;target:string;amount:number;count:number;first_ts:string;last_ts:string}[] }
export interface Metrics { precision:number;recall:number;f1:number;fpr:number;pr_auc:number;precision_at_k:{k:number;value:number}[];confusion:{tp:number;fp:number;tn:number;fn:number};baseline:{precision:number;recall:number;f1:number;fpr:number;pr_auc:number};threshold:number }
export interface ReasonCode { code:string; title:string; description:string; severity:'low'|'medium'|'high'|'critical' }
export interface PRCurve { points:{precision:number;recall:number;threshold:number}[];baseline_points:{precision:number;recall:number;threshold:number}[] }
export interface AnalyzeJob { job_id:string; status:'queued'|'running'|'done'|'failed'; step?:string; error?:string }
export interface UserProfile { phone:string; name:string; email:string; organization:string; role:'analyst'|'admin' }
export interface Session { phone:string; token:string; loginAt:string }
export interface AnalysisData { accounts:Account[]; clusters:Cluster[]; graph:GraphData; metrics:Metrics; pr_curve:PRCurve; reason_codes:ReasonCode[] }
export interface AnalysisRecord { currentFileName:string; uploadedAt:string; status:'complete'; jobId:string|null; data:AnalysisData }
export interface TransactionRow { txn_id:string; timestamp:string; source_account:string; target_account:string; amount:string|number; source_bank:string; target_bank:string; [key:string]:unknown }
