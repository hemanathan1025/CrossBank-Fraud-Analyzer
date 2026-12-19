'use client';
import {useMemo,useState} from 'react';
import {getCoreRowModel,getSortedRowModel,useReactTable,type ColumnDef,type SortingState} from '@tanstack/react-table';
import {Download,Search,SlidersHorizontal} from 'lucide-react';
import {useAccounts,useGraph,useReasonCodes} from '@/lib/hooks';
import {PageHeading,RiskBadge,ReasonChips,State} from '@/components/ui';
import AccountDrawer from '@/components/AccountDrawer';
import {accountsToCsv} from '@/lib/utils/csv';
import type {Account} from '@/types';

export default function AccountsPage(){
 const q=useAccounts(),g=useGraph(),r=useReasonCodes();
 const [search,S]=useState(''),[bank,B]=useState('all'),[level,L]=useState('all'),[page,P]=useState(0),[selected,Sel]=useState<Account|null>(null),[sorting,setSorting]=useState<SortingState>([]);
 const rows=useMemo(()=> (q.data??[]).filter(a=>(bank==='all'||a.bank===bank)&&(level==='all'||a.risk_level===level)&&`${a.id} ${a.bank} ${a.reason_codes.join(' ')}`.toLowerCase().includes(search.toLowerCase())),[q.data,bank,level,search]);
 const columns=useMemo<ColumnDef<Account>[]>(()=>[{accessorKey:'id'},{accessorKey:'bank'},{accessorKey:'customer_type'},{accessorKey:'risk_score'},{accessorKey:'risk_level'},{accessorKey:'cluster_id'}],[]);
 const table=useReactTable({data:rows,columns,state:{sorting},onSortingChange:setSorting,getCoreRowModel:getCoreRowModel(),getSortedRowModel:getSortedRowModel()});
 const sorted=table.getRowModel().rows.map(row=>row.original),shown=sorted.slice(page*12,page*12+12);
 const lookup=Object.fromEntries((r.data??[]).map(x=>[x.code,x.description]));
 const exportCsv=()=>{const blob=new Blob([accountsToCsv(rows)],{type:'text/csv'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='accounts-filtered.csv';a.click();URL.revokeObjectURL(url)};
 if(q.isLoading)return <><PageHeading eyebrow="INVESTIGATIONS" title="Accounts" description="Review risk signals across monitored accounts."/><div className="loading-cards"><i className="skeleton"/><i className="skeleton"/></div></>;
 if(q.error)return <State error={(q.error as Error).message} onRetry={()=>q.refetch()}/>;
 const sortButton=(column:string,label:string)=><button className="sort-button" onClick={()=>{table.getColumn(column)?.toggleSorting();P(0)}}>{label} ↕</button>;
 return <><PageHeading eyebrow="INVESTIGATIONS" title="Accounts" description="Review risk signals across monitored accounts." action={<button className="button primary" onClick={exportCsv}><Download size={14}/> Export CSV</button>}/><div className="filter-row"><label className="search-box"><Search size={15}/><input className="input" placeholder="Search accounts or reason codes" value={search} onChange={e=>{S(e.target.value);P(0)}}/></label><SlidersHorizontal size={15} color="#98a2b3"/><select className="select" value={bank} onChange={e=>{B(e.target.value);P(0)}}><option value="all">All banks</option>{[...new Set((q.data??[]).map(a=>a.bank))].map(x=><option key={x}>{x}</option>)}</select><select className="select" value={level} onChange={e=>{L(e.target.value);P(0)}}><option value="all">All risk levels</option>{['critical','high','medium','low'].map(x=><option key={x}>{x}</option>)}</select><span className="tag">{rows.length} accounts</span></div>{rows.length===0?<State/>:<section className="card table-card"><div className="table-wrap"><table><thead><tr><th>{sortButton('id','Account')}</th><th>{sortButton('bank','Bank')}</th><th>{sortButton('customer_type','Type')}</th><th>{sortButton('risk_score','Score')}</th><th>{sortButton('risk_level','Risk level')}</th><th>Reason codes</th><th>{sortButton('cluster_id','Cluster')}</th></tr></thead><tbody>{shown.map(a=><tr key={a.id} onClick={()=>Sel(a)} style={{cursor:'pointer'}}><td className="acct-id">{a.id}</td><td>{a.bank}</td><td style={{textTransform:'capitalize'}}>{a.customer_type}</td><td><b>{a.risk_score}</b></td><td><RiskBadge level={a.risk_level}/></td><td><ReasonChips codes={a.reason_codes.slice(0,2)} lookup={lookup}/></td><td>{a.cluster_id??'—'}</td></tr>)}</tbody></table></div><div className="pagination"><span>Showing {rows.length? page*12+1:0}–{Math.min((page+1)*12,rows.length)} of {rows.length}</span><div><button disabled={!page} onClick={()=>P(page-1)}>Previous</button><button disabled={(page+1)*12>=rows.length} onClick={()=>P(page+1)}>Next</button></div></div></section>}{selected&&<AccountDrawer account={selected} all={q.data??[]} graph={g.data} descriptions={lookup} onClose={()=>Sel(null)}/>}</>;
}
