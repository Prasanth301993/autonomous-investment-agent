import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import Dashboard from "@/components/Dashboard";
import Login from "@/components/Login";
export const dynamic = "force-dynamic";
export default async function Home() {
  const user = await getUser();
  if (!user) return <Login />;
  const [trades,reports,scans] = await Promise.all([
    db.trade.findMany({where:{userId:user.id},include:{asset:true},orderBy:{executedAt:"asc"}}),
    db.researchReport.findMany({where:{userId:user.id},include:{asset:true},orderBy:{createdAt:"desc"},take:10}),
    db.scanRun.findMany({orderBy:{createdAt:"desc"},take:5})
  ]);
  return <Dashboard email={user.email}
    initialTrades={trades.map(t=>({...t,quantity:Number(t.quantity),price:Number(t.price),fees:Number(t.fees),executedAt:t.executedAt.toISOString(),asset:t.asset}))}
    initialReports={reports.map(r=>({...r,createdAt:r.createdAt.toISOString()}))}
    initialScans={scans.map(s=>({...s,createdAt:s.createdAt.toISOString()}))}/>;
}