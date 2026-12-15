import { useEffect, useState } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Activity, ClipboardList, Users, Ban, FileBarChart, Radio, MapPinned } from 'lucide-react';
import Sidebar from './components/Sidebar';
import LiveDriverMap from './components/LiveDriverMap';
import PriceAndChatWorkspace from './pages/PriceAndChatWorkspace';
import AdminDirectChat from './pages/AdminDirectChat';
import { supabase } from './lib/supabase';
import { serviceBrand } from './lib/brandAssets';

function Page({children}) { return <div>{children}</div>; }
function Overview() {
  const [stats,setStats] = useState({orders:0,drivers:0,negotiating:0});
  useEffect(()=>{ const load=async()=>{
    const [o,d,n]=await Promise.all([
      supabase.from('orders').select('id',{count:'exact',head:true}),
      supabase.from('driver_locations').select('driver_id',{count:'exact',head:true}).eq('work_status','AVAILABLE'),
      supabase.from('orders').select('id',{count:'exact',head:true}).eq('status','NEGOTIATING')
    ]);
    setStats({orders:o.count||0,drivers:d.count||0,negotiating:n.count||0});
  }; load(); },[]);
  const cards=[['Total Pesanan',stats.orders,ClipboardList],['Driver Online',stats.drivers,Users],['Perlu Harga',stats.negotiating,Activity]];
  return <><div className="grid gap-4 md:grid-cols-3">{cards.map(([label,value,Icon])=><div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-brand-teal"><Icon size={21}/></div><p className="text-sm font-medium text-slate-500">{label}</p><p className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">{value}</p></div>)}</div>
    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-4 font-bold text-slate-900">Live Maps Tracking</h2><div className="h-[420px]"><LiveDriverMap/></div></div></>;
}
function OrdersPage() {
  const [rows,setRows]=useState([]);
  const [message,setMessage]=useState('');
  const [success,setSuccess]=useState('');
  const [filter,setFilter]=useState('PENDING_VERIFICATION');
  const load=async()=>{
    const {data,error}=await supabase.from('orders').select('*').order('created_at',{ascending:false});
    if(error){setMessage(`Gagal memuat pesanan: ${error.message}`);return;}
    setMessage('');
    setRows(data||[]);
  };
  useEffect(()=>{
    load();
    const channel=supabase.channel('admin-order-verification')
      .on('postgres_changes',{event:'*',schema:'public',table:'orders'},load)
      .subscribe();
    return ()=>{supabase.removeChannel(channel);};
  },[]);
  const verify=async(order)=>{
    setMessage('');
    setSuccess('');
    const {data,error}=await supabase.from('orders')
      .update({status:'COMPLETED',updated_at:new Date().toISOString()})
      .eq('id',order.id).eq('status','PENDING_VERIFICATION')
      .select('id').maybeSingle();
    if(error){setMessage(`Gagal memverifikasi: ${error.message}`);return;}
    if(!data){setMessage('Order tidak lagi menunggu verifikasi atau perubahan ditolak oleh kebijakan akses.');return;}
    await load();
    setSuccess('Bukti berhasil diverifikasi. Order ditandai selesai.');
  };
  const viewProof=async(path)=>{
    const {data,error}=await supabase.storage.from('driver-uploads').createSignedUrl(path,60);
    if(error){setMessage(`Gagal membuka bukti: ${error.message}`);return;}
    window.open(data.signedUrl,'_blank','noopener,noreferrer');
  };
  const pendingRows=rows.filter(o=>o.status==='PENDING_VERIFICATION');
  const visibleRows=filter==='PENDING_VERIFICATION'?pendingRows:rows;
  return <div className="space-y-3">
    {message&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{message}</p>}
    {success&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{success}</p>}
    <div className="flex flex-wrap gap-2">
      <button onClick={()=>setFilter('PENDING_VERIFICATION')} className={`rounded-xl px-4 py-2 text-sm font-bold ${filter==='PENDING_VERIFICATION'?'bg-brand-teal text-white':'bg-white text-slate-600'}`}>
        Menunggu Verifikasi ({pendingRows.length})
      </button>
      <button onClick={()=>setFilter('ALL')} className={`rounded-xl px-4 py-2 text-sm font-bold ${filter==='ALL'?'bg-brand-teal text-white':'bg-white text-slate-600'}`}>
        Semua Pesanan ({rows.length})
      </button>
    </div>
    <div className="overflow-x-auto rounded-2xl bg-white shadow-soft">
      <table className="w-full text-left text-sm">
        <thead className="bg-brand-bg"><tr>{['Layanan','Pickup','Status','Ongkos','Dibuat','Aksi'].map(x=><th className="p-3" key={x}>{x}</th>)}</tr></thead>
        <tbody>
          {visibleRows.map(o=><tr className="border-t" key={o.id}><td className="p-3 font-bold"><span className="flex items-center gap-2"><img src={serviceBrand(o.service_type).image} alt="" className="h-10 w-10 rounded-lg bg-white object-contain"/>{serviceBrand(o.service_type).name}</span></td><td className="p-3">{o.pickup_address}</td><td className="p-3">{o.status}</td><td className="p-3">{o.agreed_fee?`Rp ${Number(o.agreed_fee).toLocaleString('id-ID')}`:'-'}</td><td className="p-3">{new Date(o.created_at).toLocaleString('id-ID')}</td><td className="p-3"><div className="flex gap-2">{o.completion_proof_path&&<button className="rounded-lg border px-3 py-2" onClick={()=>viewProof(o.completion_proof_path)}>Lihat bukti</button>}{o.status==='PENDING_VERIFICATION'&&<button className="rounded-lg bg-brand-teal px-3 py-2 font-bold text-white" onClick={()=>verify(o)}>Verifikasi</button>}</div></td></tr>)}
          {!visibleRows.length&&<tr><td className="p-5 text-center text-sm text-slate-500" colSpan={6}>{filter==='PENDING_VERIFICATION'?'Belum ada order menunggu verifikasi. Order muncul setelah driver mengirim bukti selesai.':'Belum ada order.'}</td></tr>}
        </tbody>
      </table>
    </div>
  </div>;
}
function DriversPage() {
  const [rows,setRows]=useState([]);
  const [form,setForm]=useState({full_name:'',email:'',password:''});
  const [message,setMessage]=useState('');
  const load=async()=>{
    const {data,error}=await supabase.from('driver_locations').select('*,driver_details(profiles(full_name,phone))');
    if(error){setMessage(`Gagal memuat lokasi driver: ${error.message}`);return;}
    setRows(data||[]);
  };
  useEffect(()=>{load();},[]);
  const addDriver=async (event)=>{
    event.preventDefault(); setMessage('');
    const {error}=await supabase.functions.invoke('create-staff',{body:{...form,role:'DRIVER'}});
    if(error){setMessage(`Gagal: ${error.message}`);return;}
    setMessage('Driver berhasil dibuat.'); setForm({full_name:'',email:'',password:''}); load();
  };
  return <div className="space-y-5">
    <form onSubmit={addDriver} className="rounded-2xl bg-white p-5 shadow-soft">
      <h2 className="mb-3 font-bold">Tambah Driver</h2>
      <div className="grid gap-3 md:grid-cols-3">
        <input className="rounded-xl border p-3" placeholder="Nama lengkap" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} required />
        <input className="rounded-xl border p-3" type="email" placeholder="Email login" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required />
        <input className="rounded-xl border p-3" type="password" minLength="8" placeholder="Password min. 8 karakter" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required />
      </div>
      <button className="mt-3 rounded-xl bg-brand-teal px-4 py-3 font-bold text-white">Buat akun driver</button>
      {message&&<p className="mt-3 text-sm text-slate-600">{message}</p>}
    </form>
    {message&&<p role="alert" className="text-sm text-red-700">{message}</p>}
    <div className="rounded-2xl bg-white p-4 shadow-soft"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Driver</th><th>Status</th><th>Koordinat</th></tr></thead><tbody>{rows.map(d=><tr className="border-t" key={d.driver_id}><td className="p-2">{d.driver_details?.profiles?.full_name||d.driver_id}</td><td>{d.work_status}</td><td>{d.lat.toFixed(4)}, {d.lng.toFixed(4)}</td></tr>)}</tbody></table></div>
  </div>;
}
function RejectedPage() {
  const [rows,setRows]=useState([]);
  useEffect(()=>{supabase.from('order_rejections').select('*').order('created_at',{ascending:false}).then(({data})=>setRows(data||[]));},[]);
  return <div className="rounded-2xl bg-white p-4 shadow-soft">{rows.map(r=><div key={r.id} className="border-b p-3 text-sm"><b>Order {r.order_id}</b><p className="text-slate-500">{r.reason||'Tanpa alasan'} • {new Date(r.created_at).toLocaleString('id-ID')}</p></div>)}</div>;
}
export default function App({ user }) {
  const location=useLocation();
  const titleMap={'/':'Ringkasan','/orders':'Pesanan','/chat':'Harga & Chat 3 Pihak','/dispatch':'Dispatch / Chat Driver','/maps':'Live Maps Tracking','/drivers':'Mitra / Driver','/quality':'Kualitas Driver','/rejected':'Ditolak','/reports':'Laporan'};
  const title=titleMap[location.pathname]||'Harles Jujug';
  return <div><Sidebar user={user}/><main className="ml-[72px] min-h-screen bg-slate-50 p-3 md:ml-64 md:p-8">
    <header className="mb-6 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
      <div><p className="text-[10px] font-bold uppercase tracking-widest text-brand-teal md:text-xs">Admin workspace</p><h1 className="mt-1 text-lg font-extrabold tracking-tight text-slate-900 md:text-2xl">{title}</h1></div>
      <span className="hidden rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-brand-teal sm:inline-flex">Sistem aktif</span>
    </header>
    <Routes>
      <Route path="/" element={<Overview/>}/>
      <Route path="/orders" element={<Page title="Daftar Pesanan"><OrdersPage/></Page>}/>
      <Route path="/chat" element={<Page title="Harga & Chat 3 Pihak"><PriceAndChatWorkspace/></Page>}/>
      <Route path="/dispatch" element={<Page title="Dispatch / Chat Driver"><AdminDirectChat user={user}/></Page>}/>
      <Route path="/maps" element={<Page title="Live Maps Tracking"><LiveDriverMap/></Page>}/>
      <Route path="/drivers" element={<Page title="Mitra / Driver"><DriversPage/></Page>}/>
      <Route path="/quality" element={<Page title="Kualitas Driver"><div className="rounded-2xl bg-white p-6">Data kualitas driver akan dihitung dari riwayat penyelesaian dan penolakan order.</div></Page>}/>
      <Route path="/rejected" element={<Page title="Order Ditolak"><RejectedPage/></Page>}/>
      <Route path="/reports" element={<Page title="Laporan"><OrdersPage/></Page>}/>
    </Routes>
  </main></div>;
}
