import { useRef, useState, useEffect } from 'react';
import { X, MapPin, Camera, Info } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useLang } from '@/lib/langContext';
import { useSession } from '@/lib/session';
import { t } from '@/lib/i18n';
import { InstructionModal } from '@/components/InstructionModal';

interface AddServiceModalProps {
  open: boolean;
  onClose: () => void;
}

function OsmMapPicker({ onPick }: { onPick: (lat: number, lon: number, address: string) => void }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data?.type === 'osm_pick') {
        onPick(e.data.lat, e.data.lon, e.data.address ?? `${e.data.lat.toFixed(5)}, ${e.data.lon.toFixed(5)}`);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onPick]);

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#map{margin:0;padding:0;height:100%;}</style>
</head><body>
<div id="map"></div>
<script>
var map=L.map('map').setView([55.75,37.61],12);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'OSM'}).addTo(map);
var marker=null;
map.on('click',function(e){
  if(marker)map.removeLayer(marker);
  marker=L.marker(e.latlng).addTo(map);
  window.parent.postMessage({type:'osm_pick',lat:e.latlng.lat,lon:e.latlng.lng,address:e.latlng.lat.toFixed(5)+', '+e.latlng.lng.toFixed(5)},'*');
});
if(navigator.geolocation){navigator.geolocation.getCurrentPosition(function(p){map.setView([p.coords.latitude,p.coords.longitude],14);});}
</script></body></html>`;

  return (
    <iframe
      ref={iframeRef}
      srcDoc={html}
      className="w-full h-64 rounded-xl border border-slate-200"
      sandbox="allow-scripts allow-same-origin"
      title="OSM Map"
    />
  );
}

export function AddServiceModal({ open, onClose }: AddServiceModalProps) {
  const { lang } = useLang();
  const { profile, user } = useSession();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lon, setLon] = useState<number | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [instrOpen, setInstrOpen] = useState(false);
  const [instr, setInstr] = useState({ title: '', content: '' });
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      supabase.from('app_texts').select('title,content').eq('key', 'add_service_user').maybeSingle()
        .then(({ data }) => { if (data) setInstr({ title: data.title, content: data.content }); });
    }
  }, [open]);

  if (!open) return null;

  const handleMapPick = (la: number, lo: number, addr: string) => {
    setLat(la); setLon(lo); setAddress(addr); setShowMap(false);
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || photos.length >= 3) return;
    const file = e.target.files[0];
    if (!file) return;
    const path = `submissions/${Date.now()}_${file.name}`;
    const { error } = await supabase.storage.from('service-photos').upload(path, file, { upsert: true });
    if (!error) setPhotos((p) => [...p, path].slice(0, 3));
  };

  const submit = async () => {
    if (!name || !phone || !address) { setErr('Заполните все обязательные поля'); return; }
    if (!user) { setErr('Необходима авторизация'); return; }
    setBusy(true); setErr(null);
    // Check uniqueness by address
    const { data: existing } = await supabase
      .from('services')
      .select('id')
      .eq('address_text', address)
      .eq('submitted_by', user.id)
      .maybeSingle();
    if (existing) { setErr(t('addServiceAlreadySent', lang)); setBusy(false); return; }

    await supabase.from('services').insert({
      short_name: name,
      full_name: name,
      contact_phone: phone,
      address_text: address,
      lat, lon,
      photos,
      status: 'pending',
      submitted_by: user.id,
      price: 0,
      unit: 'услуга',
      description: '',
      time_range: '',
    });

    // increment user submissions counter
    await supabase.from('profiles').update({ submissions_count: (profile?.submissions_count ?? 0) + 1 }).eq('id', user.id);

    setBusy(false);
    setSuccess(true);
    setTimeout(() => { setSuccess(false); onClose(); setName(''); setPhone(''); setAddress(''); setPhotos([]); setLat(null); setLon(null); }, 2000);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
        <div
          className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900">{t('addServiceTitle', lang)}</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setInstrOpen(true)}
                className="flex items-center justify-center w-7 h-7 rounded-full bg-forest-100 text-forest-700 text-xs font-bold hover:bg-forest-200 transition-colors"
              >
                <Info size={14} />
              </button>
              <button onClick={onClose} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 transition-colors">
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="p-5 space-y-3">
            {success ? (
              <div className="text-center py-8">
                <p className="text-2xl mb-2">✅</p>
                <p className="text-sm font-bold text-slate-900">{t('pushSentNote', lang)}</p>
              </div>
            ) : (
              <>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('addServiceName', lang)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-forest-500" />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('addServicePhone', lang)} type="tel" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-forest-500" />

                <div className="space-y-2">
                  <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t('addServiceAddress', lang)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-forest-500" />
                  <button onClick={() => setShowMap((s) => !s)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-600 hover:text-forest-700 transition-colors">
                    <MapPin size={13} /> {t('addServiceMap', lang)}
                  </button>
                  {showMap && <OsmMapPicker onPick={handleMapPick} />}
                  {lat !== null && (
                    <p className="text-[11px] text-slate-400">📍 {lat.toFixed(5)}, {lon?.toFixed(5)}</p>
                  )}
                </div>

                <div>
                  <p className="text-xs text-slate-500 mb-2">{t('addServicePhoto', lang)}</p>
                  <div className="flex gap-2 flex-wrap">
                    {photos.map((p, i) => (
                      <div key={i} className="relative w-16 h-16 rounded-xl overflow-hidden bg-slate-100">
                        <img src={supabase.storage.from('service-photos').getPublicUrl(p).data.publicUrl} className="w-full h-full object-cover" alt="" />
                        <button onClick={() => setPhotos((ph) => ph.filter((_, j) => j !== i))} className="absolute top-0.5 right-0.5 bg-black/50 rounded-full p-0.5 text-white">
                          <X size={10} />
                        </button>
                      </div>
                    ))}
                    {photos.length < 3 && (
                      <button onClick={() => fileRef.current?.click()} className="w-16 h-16 rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400 hover:border-forest-400 hover:text-forest-500 transition-colors">
                        <Camera size={20} />
                      </button>
                    )}
                  </div>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePhoto} />
                </div>

                {err && <p className="text-xs text-rose-600 bg-rose-50 rounded-xl px-3 py-2">{err}</p>}

                <button onClick={submit} disabled={busy} className="w-full rounded-xl bg-forest-700 py-3 text-sm font-bold text-white shadow hover:bg-forest-800 disabled:opacity-50 transition-colors">
                  {busy ? t('loading', lang) : t('addServiceSend', lang)}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      <InstructionModal open={instrOpen} onClose={() => setInstrOpen(false)} title={instr.title} content={instr.content} />
    </>
  );
}
