import { useEffect, useMemo, useRef, useState } from 'react';
import { Send, UserRound, MapPin, Bike } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { serviceBrand } from '../lib/brandAssets';

export default function PriceAndChatWorkspace() {
  const [orders,setOrders] = useState([]), [selected,setSelected] = useState(null);
  const [messages,setMessages] = useState([]), [drivers,setDrivers] = useState([]);
  const [fee,setFee] = useState(''), [reply,setReply] = useState(''), [driverId,setDriverId] = useState('');
  const [workspaceError,setWorkspaceError] = useState('');
  const chatContainer = useRef(null);
  const current = useMemo(() => orders.find(o => o.id === selected), [orders,selected]);

  useEffect(() => {
    if (chatContainer.current) chatContainer.current.scrollTop = chatContainer.current.scrollHeight;
  }, [messages]);

  const loadOrders = async () => {
    const { data, error } = await supabase.from('orders').select('*').in('status',['NEGOTIATING','CONFIRMED','WAITING_DRIVER','ON_PROGRESS','PENDING_VERIFICATION']).order('created_at',{ascending:false});
    if (error) { setWorkspaceError(`Gagal memuat pesanan: ${error.message}`); return; }
    setWorkspaceError('');
    setOrders(data || []);
    setSelected(currentSelection => currentSelection || data?.[0]?.id || null);
  };
  const loadDrivers = async () => {
    const { data, error } = await supabase.from('driver_locations')
      .select('driver_id,work_status,driver_details(service_categories,profiles(full_name))')
      .eq('work_status','AVAILABLE');
    if (error) { setWorkspaceError(`Gagal memuat driver tersedia: ${error.message}`); return; }
    setDrivers(data || []);
  };
  useEffect(() => {
    loadOrders(); loadDrivers();
    const channel = supabase.channel('admin-orders-workspace')
      .on('postgres_changes',{event:'*',schema:'public',table:'orders'},loadOrders)
      .on('postgres_changes',{event:'*',schema:'public',table:'driver_locations'},loadDrivers).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);
  useEffect(() => {
    if (!current) { setMessages([]); return; }
    let roomId;
    const load = async () => {
      const { data: room, error: roomError } = await supabase.from('chat_rooms').select('id').eq('order_id',current.id).maybeSingle();
      if (roomError) { setWorkspaceError(`Gagal memuat ruang chat: ${roomError.message}`); return; }
      roomId = room?.id;
      if (!roomId) { setMessages([]); return; }
      const { data, error } = await supabase.from('chat_messages').select('*').eq('room_id',roomId).order('created_at',{ascending:true});
      if (error) { setWorkspaceError(`Gagal memuat chat: ${error.message}`); return; }
      setMessages(data || []);
    };
    load();
    const channel = supabase.channel(`admin-chat-${current.id}`).on('postgres_changes',
      {event:'*',schema:'public',table:'chat_messages'},load).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selected]);
  const getRoom = async () => {
    const { data } = await supabase.from('chat_rooms').select('id').eq('order_id',current.id).single();
    return data.id;
  };
  const sendText = async () => {
    if (!reply.trim() || !current) return;
    try {
      const roomId = await getRoom();
      const {error}=await supabase.from('chat_messages').insert({room_id:roomId,sender_id:(await supabase.auth.getUser()).data.user?.id,
        sender_role:'ADMIN',message:reply.trim(),message_type:'TEXT'});
      if(error) throw error;
      setReply('');
    } catch(error) { setWorkspaceError(`Pesan gagal dikirim: ${error.message}`); }
  };
  const sendQuote = async () => {
    const amount = Number(fee);
    if (!current || !Number.isInteger(amount) || amount <= 0) return alert('Masukkan nominal ongkos yang valid.');
    try {
      const roomId = await getRoom();
      const {error}=await supabase.from('chat_messages').insert({room_id:roomId,sender_id:(await supabase.auth.getUser()).data.user?.id,
        sender_role:'ADMIN',message:`Penawaran ongkos untuk ${current.service_type}`,message_type:'PRICE_QUOTE',quoted_fee:amount});
      if(error) throw error;
      setFee('');
    } catch(error) { setWorkspaceError(`Penawaran gagal dikirim: ${error.message}`); }
  };
  const assign = async () => {
    if (!current || !driverId) return alert('Pilih driver yang tersedia.');
    setWorkspaceError('');
    const {data,error}=await supabase.from('orders').update({driver_id:driverId,status:'WAITING_DRIVER'})
      .eq('id',current.id).select('id').maybeSingle();
    if(error||!data){setWorkspaceError(`Gagal menugaskan driver: ${error?.message || 'pesanan tidak ditemukan atau perubahan ditolak.'}`);return;}
    setDriverId('');
    await loadOrders();
  };
  const availableDrivers=drivers.filter(d=>!current||d.driver_details?.service_categories?.includes(current.service_type));
  return <div>
  {workspaceError&&<p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{workspaceError}</p>}
  <div className="grid min-h-[calc(100vh-8rem)] grid-cols-1 gap-4 xl:grid-cols-[280px_minmax(360px,1fr)_300px]">
    <section className="rounded-2xl bg-white p-4 shadow-soft">
      <h2 className="mb-3 font-extrabold">Antrean Order</h2>
      <div className="space-y-2">{orders.map(o => <button key={o.id} onClick={()=>setSelected(o.id)}
        className={`w-full rounded-xl border p-3 text-left ${selected===o.id?'border-brand-teal bg-brand-tosca/10':'border-slate-100 hover:bg-slate-50'}`}>
        <div className="flex items-center justify-between gap-2 text-sm font-bold">
          <span className="flex min-w-0 items-center gap-2">
            <img src={serviceBrand(o.service_type).image} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain" />
            <span className="truncate">{serviceBrand(o.service_type).name}</span>
          </span>
          <span className="shrink-0 text-[10px] text-brand-teal">{o.status}</span>
        </div>
        <p className="mt-1 line-clamp-2 text-xs text-slate-500">{o.pickup_address}</p>
      </button>)}
      {!orders.length && <p className="text-sm text-slate-400">Belum ada antrean.</p>}</div>
    </section>
    <section className="flex min-h-[620px] flex-col rounded-2xl bg-white p-4 shadow-soft">
      <div className="mb-3 border-b pb-3"><h2 className="font-extrabold">Live Chat 3 Pihak</h2><p className="text-xs text-slate-500">{current ? `${serviceBrand(current.service_type).name} • ${current.status}` : 'Pilih pesanan'}</p></div>
      <div ref={chatContainer} className="flex-1 space-y-3 overflow-y-auto py-2">{messages.map(m => <div key={m.id} className={`max-w-[85%] rounded-2xl p-3 text-sm ${m.sender_role==='ADMIN'?'ml-auto bg-brand-teal text-white':m.sender_role==='SYSTEM'?'mx-auto bg-slate-100 text-center text-xs':'bg-brand-bg'}`}>
        <div className={`mb-1 text-[10px] font-bold ${m.sender_role==='ADMIN'?'text-brand-tosca':'text-brand-teal'}`}>{m.sender_role}</div>
        {m.message_type==='PRICE_QUOTE' ? <div><div className="text-xs">PENAWARAN ONGKOS</div><b className="text-xl">Rp {Number(m.quoted_fee).toLocaleString('id-ID')}</b><p>{m.message}</p></div> : m.message}
      </div>)}</div>
      <div className="mt-3 flex gap-2"><input value={reply} onChange={e=>setReply(e.target.value)} onKeyDown={e=>e.key==='Enter'&&sendText()} placeholder="Tulis pesan admin..." className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"/>
        <button onClick={sendText} className="rounded-xl bg-brand-teal px-3 text-white"><Send size={17}/></button></div>
      <div className="mt-3 flex gap-2"><input value={fee} onChange={e=>setFee(e.target.value)} type="number" min="1" placeholder="Nominal Rp" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2"/>
        <button onClick={sendQuote} className="rounded-xl bg-brand-yellow px-4 text-sm font-extrabold text-[#004D4A]">Kirim Penawaran Harga</button></div>
    </section>
    <aside className="space-y-4">
      <section className="rounded-2xl bg-white p-4 shadow-soft"><h2 className="mb-3 font-extrabold">Rincian Order</h2>
        {current ? <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2"><img src={serviceBrand(current.service_type).image} alt="" className="h-12 w-12 rounded-lg bg-white object-contain" /><p><b>Layanan:</b> {serviceBrand(current.service_type).name}</p></div>
          <p><b>Pickup:</b> {current.pickup_address}</p><p><b>Tujuan:</b> {current.destination_address || '-'}</p><p><b>Catatan:</b> {current.notes || '-'}</p>
          {(current.pickup_lat && current.pickup_lng) && <a className="inline-flex items-center gap-1 text-brand-teal underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${current.pickup_lat},${current.pickup_lng}`}><MapPin size={14}/> Buka Google Maps</a>}
        </div> : <p className="text-sm text-slate-400">Pilih order.</p>}
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-soft"><h2 className="mb-3 flex items-center gap-2 font-extrabold"><Bike size={18}/> Assign Driver</h2>
        <select value={driverId} onChange={e=>setDriverId(e.target.value)} className="mb-3 w-full rounded-xl border border-slate-200 p-3 text-sm">
          <option value="">Pilih driver AVAILABLE sesuai keahlian</option>{availableDrivers.map(d=><option key={d.driver_id} value={d.driver_id}>{d.driver_details?.profiles?.full_name || d.driver_id}</option>)}
        </select>
        <button onClick={assign} disabled={!current||!driverId} className="w-full rounded-xl bg-brand-teal px-3 py-3 text-sm font-bold text-white disabled:opacity-40">Tugaskan Driver</button>
      </section>
    </aside>
  </div>
  </div>;
}
