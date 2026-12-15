import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import { supabase } from '../lib/supabase';

const activeStatuses = ['AVAILABLE', 'PICKUP', 'DELIVERING'];
const colors = { AVAILABLE: '#52E5D2', DELIVERING: '#007975', PICKUP: '#F2EA00' };
const staleAfterMs = 2 * 60 * 1000;

function FitDrivers({ drivers }) {
  const map = useMap();

  useEffect(() => {
    if (drivers.length === 1) {
      map.setView([drivers[0].lat, drivers[0].lng], 14);
    } else if (drivers.length > 1) {
      map.fitBounds(drivers.map(driver => [driver.lat, driver.lng]), {
        padding: [40, 40],
        maxZoom: 14,
      });
    }
  }, [drivers, map]);

  return null;
}

export default function LiveDriverMap() {
  const [drivers, setDrivers] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data, error } = await supabase
        .from('driver_locations')
        .select('*, driver_details(profiles(full_name, phone))')
        .in('work_status', activeStatuses);
      if (!alive) return;
      if (error) {
        setLoadError(`Gagal memuat lokasi driver: ${error.message}`);
        setLoading(false);
        return;
      }
      setLoadError('');
      setDrivers(data || []);
      setNow(Date.now());
      setLoading(false);
    };
    load();
    const channel = supabase.channel('admin-driver-locations').on('postgres_changes',
      { event: '*', schema: 'public', table: 'driver_locations' }, load).subscribe();
    return () => { alive = false; supabase.removeChannel(channel); };
  }, []);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const valid = drivers.filter(d => {
    const updatedAt = Date.parse(d.updated_at);
    return activeStatuses.includes(d.work_status)
      && Number.isFinite(d.lat)
      && Number.isFinite(d.lng)
      && Number.isFinite(updatedAt)
      && now - updatedAt <= staleAfterMs;
  });
  return <>
    {loadError && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}
    {!loading && !loadError && valid.length === 0 && <p role="status" className="mb-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Tidak ada driver online atau sedang bertugas saat ini.</p>}
    <div className="h-[520px] overflow-hidden rounded-2xl shadow-soft">
      <MapContainer center={[-7.7, 109.0]} zoom={10} scrollWheelZoom>
        <FitDrivers drivers={valid} />
        <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
        {valid.map(d => <CircleMarker key={d.driver_id} center={[d.lat,d.lng]} radius={9}
          pathOptions={{ color: colors[d.work_status] || '#64748b', fillColor: colors[d.work_status] || '#64748b', fillOpacity: .9 }}>
          <Popup>
            <b>{d.driver_details?.profiles?.full_name || d.driver_id}</b><br/>
            {d.work_status}<br/>
            {d.lat.toFixed(5)}, {d.lng.toFixed(5)}
          </Popup>
        </CircleMarker>)}
      </MapContainer>
    </div>
  </>;
}
