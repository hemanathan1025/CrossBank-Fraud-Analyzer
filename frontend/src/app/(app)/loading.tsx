export default function Loading(){return <div className="loading-cards">{[1,2,3,4].map(x=><div className="skeleton" key={x}/>)}</div>}
