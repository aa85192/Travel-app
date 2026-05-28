import React, { useMemo, useState, useRef } from 'react';
import { Download, Upload, MapPin, ChevronRight, Wallet, Plane,
  BedDouble, Store, Compass, Edit2, Check, X, Plus, Trash2, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Trip, CollectionCategory, CollectionLink } from '../types';
import { isValidTrip } from '../utils/isValidTrip';
import { useUIStore } from '../stores/uiStore';
import { getAuthName } from '../components/PasswordGate';
import { Flight, formatFlightDate, loadFlights, saveFlights } from '../config/flights';
import { fetchFlightByCode } from '../services/geminiFlightService';

interface HomeProps {
  trip: Trip;
  onUpdateTrip: (trip: Trip) => void;
  onNavigate: (tab: string) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  restaurant: '#AAB6FB', attraction: '#FFACBB', cafe: '#FFD4B8',
  shopping: '#C5B8FF', hotel: '#B8DCFF', transport: '#AAB6FB',
  activity: '#FFE4A0', other: '#FF8FAF',
};
const CATEGORY_LABELS: Record<string, string> = {
  restaurant: '餐廳', attraction: '景點', cafe: '咖啡廳',
  shopping: '購物', hotel: '住宿', transport: '交通',
  activity: '活動', other: '其他',
};

/* ── 航班代碼匯入表單（AI 上網查） ── */
function FlightImportForm({
  onAdd,
  onCancel,
}: {
  onAdd: (flight: Flight) => void;
  onCancel?: () => void;
}) {
  const [code, setCode] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    const displayDate = formatFlightDate(date);
    if (!displayDate) {
      setError('日期格式有誤');
      return;
    }
    setError('');
    setIsLoading(true);
    try {
      const flight = await fetchFlightByCode(code, displayDate);
      onAdd(flight);
      setCode('');
      setDate('');
    } catch (err: any) {
      setError(err?.message ?? 'AI 查詢失敗');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2">
        <input
          value={code}
          onChange={(e) => { setCode(e.target.value); if (error) setError(''); }}
          placeholder="班機代碼"
          disabled={isLoading}
          className="bg-milk-tea-50 border border-milk-tea-100 rounded-xl px-3 py-2 text-sm font-mono text-gray-900 placeholder-gray-300 outline-none focus:ring-2 focus:ring-milk-tea-300 disabled:opacity-60"
        />
        <input
          type="date"
          value={date}
          onChange={(e) => { setDate(e.target.value); if (error) setError(''); }}
          disabled={isLoading}
          className="bg-milk-tea-50 border border-milk-tea-100 rounded-xl px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-milk-tea-300 disabled:opacity-60"
        />
      </div>
      {error && <p className="text-[11px] text-accent-error px-1">{error}</p>}
      <div className="flex items-center space-x-2">
        <button
          type="submit"
          disabled={!code.trim() || !date.trim() || isLoading}
          className="flex-1 py-2 bg-milk-tea-500 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 disabled:opacity-40"
        >
          {isLoading ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              <span>AI 查詢中…</span>
            </>
          ) : (
            <span>AI 匯入</span>
          )}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-3 py-2 text-xs text-milk-tea-400 hover:text-milk-tea-600 disabled:opacity-40"
          >
            取消
          </button>
        )}
      </div>
    </form>
  );
}

/* ── Apple Wallet 極簡航班卡 ── */
function FlightCard() {
  const [flights, setFlights] = useState<Flight[]>(() => loadFlights());
  const [idx, setIdx] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const touchStartX = useRef(0);

  React.useEffect(() => { saveFlights(flights); }, [flights]);
  React.useEffect(() => {
    if (idx > flights.length - 1) setIdx(Math.max(0, flights.length - 1));
  }, [flights.length, idx]);

  const handleTouchStart = (e: React.TouchEvent) => { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd   = (e: React.TouchEvent) => {
    const d = touchStartX.current - e.changedTouches[0].clientX;
    if (d >  50 && idx < flights.length - 1) setIdx(i => i + 1);
    if (d < -50 && idx > 0)                  setIdx(i => i - 1);
  };

  const addFlight = (flight: Flight) => {
    setFlights((prev) => [...prev, flight]);
    setIdx(flights.length);
    setShowForm(false);
  };

  const removeFlight = (id: string) => {
    setFlights((prev) => prev.filter((f) => f.id !== id));
  };

  if (flights.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-gray-100 p-5" style={{ boxShadow: '0 2px 20px rgba(0,0,0,0.06)' }}>
        <div className="flex flex-col items-center text-center mb-4">
          <div className="w-12 h-12 rounded-2xl bg-milk-tea-50 flex items-center justify-center mb-2">
            <Plane className="w-5 h-5 text-milk-tea-400" />
          </div>
          <p className="text-sm font-bold text-gray-900">尚無班機資訊</p>
          <p className="text-[11px] text-gray-400 mt-0.5">輸入班機代碼 + 出發日期，AI 會自動上網查</p>
        </div>
        <FlightImportForm onAdd={addFlight} />
      </div>
    );
  }

  const f = flights[idx];

  return (
    <div>
      <div onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        <AnimatePresence mode="wait">
          <motion.div
            key={f.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="bg-white rounded-3xl overflow-hidden border border-gray-100 relative"
            style={{ boxShadow: '0 2px 20px rgba(0,0,0,0.06)' }}
          >
            {/* 頂部：航空公司 + 方向 */}
            <div className="px-5 pt-4 pb-3.5 flex items-center justify-between border-b border-gray-100">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-milk-tea-50 flex items-center justify-center">
                  <Plane className="w-3.5 h-3.5 text-milk-tea-500" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 leading-tight">{f.airline}</p>
                  <p className="text-[10px] text-gray-400 font-mono">{f.flightNumber}</p>
                </div>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="text-[11px] font-bold text-milk-tea-500 bg-milk-tea-50 px-2.5 py-0.5 rounded-full">
                  {f.direction}
                </span>
                <span className="text-[10px] text-gray-300">{f.cabin}</span>
                <button
                  onClick={() => removeFlight(f.id)}
                  aria-label="移除班機"
                  className="ml-1 text-gray-300 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 路線 */}
            <div className="px-5 py-4 flex items-center">
              {/* 出發 */}
              <div className="flex-1">
                <p className="text-[11px] text-gray-400 mb-0.5">{f.date}</p>
                <p className="text-3xl font-semibold text-gray-900 font-mono tabular-nums leading-none">{f.departure}</p>
                <p className="text-lg font-bold text-gray-800 mt-1 leading-none">{f.from.code}</p>
                <p className="text-[10px] text-gray-400 mt-0.5 leading-tight">{f.from.name}</p>
              </div>

              {/* 中間箭頭 */}
              <div className="flex flex-col items-center px-4">
                <p className="text-[10px] text-gray-300 mb-2">{f.duration}</p>
                <div className="flex items-center w-20">
                  <div className="flex-1 h-px bg-gray-200" />
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-300 mx-0.5" />
                  <Plane className="w-3 h-3 text-gray-300 mx-0.5 rotate-0" />
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-300 mx-0.5" />
                  <div className="flex-1 h-px bg-gray-200" />
                </div>
              </div>

              {/* 抵達 */}
              <div className="flex-1 text-right">
                <p className="text-[11px] text-gray-400 mb-0.5 opacity-0">-</p>
                <p className="text-3xl font-semibold text-gray-900 font-mono tabular-nums leading-none">{f.arrival}</p>
                <p className="text-lg font-bold text-gray-800 mt-1 leading-none">{f.to.code}</p>
                <p className="text-[10px] text-gray-400 mt-0.5 leading-tight text-right">{f.to.name}</p>
              </div>
            </div>

            {f.passengers && f.passengers.length > 0 && (
              <>
                {/* 撕票線 */}
                <div className="flex items-center mx-0 overflow-hidden">
                  <div className="w-5 h-5 rounded-full bg-milk-tea-50 -ml-2.5 flex-shrink-0" />
                  <div className="flex-1 border-t border-dashed border-gray-200" />
                  <div className="w-5 h-5 rounded-full bg-milk-tea-50 -mr-2.5 flex-shrink-0" />
                </div>

                {/* 旅客行李 */}
                <div className="px-5 py-3.5 space-y-1.5">
                  {f.passengers.map(p => (
                    <div key={p.name} className="flex items-center justify-between">
                      <p className="text-[11px] text-gray-500 font-medium truncate flex-1 mr-3">{p.name}</p>
                      <div className="flex items-center space-x-2.5 text-[11px] text-gray-400 flex-shrink-0">
                        <span>🎒 {p.carryOn}</span>
                        <span className="text-gray-200">·</span>
                        <span>🧳 {p.checked}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* 指示點 */}
      <div className="flex justify-center items-center space-x-1.5 mt-3">
        {flights.map((flight, i) => (
          <button key={flight.id} onClick={() => setIdx(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === idx ? 'w-5 bg-milk-tea-500' : 'w-1.5 bg-milk-tea-200'
            }`} />
        ))}
      </div>

      {/* 新增班機 */}
      <div className="mt-3">
        {showForm ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-4" style={{ boxShadow: '0 2px 20px rgba(0,0,0,0.06)' }}>
            <FlightImportForm onAdd={addFlight} onCancel={() => setShowForm(false)} />
          </div>
        ) : (
          <button
            onClick={() => setShowForm(true)}
            className="w-full py-2 bg-white rounded-2xl border border-dashed border-milk-tea-200 text-xs text-milk-tea-500 font-bold flex items-center justify-center space-x-1.5 hover:bg-milk-tea-50 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新增班機</span>
          </button>
        )}
      </div>
    </div>
  );
}

/* ── 圓餅圖 ── */
function DonutChart({ data, total }: { data: { color: string; percent: number }[]; total: number }) {
  const cx = 44, cy = 44, r = 32, sw = 12, C = 2 * Math.PI * r;
  let cum = 0;
  return (
    <svg width={88} height={88} viewBox="0 0 88 88" className="flex-shrink-0">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#FED7DD" strokeWidth={sw} />
      <g transform={`rotate(-90,${cx},${cy})`}>
        {data.map((s, i) => {
          const off = -cum * C; cum += s.percent;
          return <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={s.color}
            strokeWidth={sw} strokeDasharray={`${s.percent * C} ${C}`} strokeDashoffset={off} />;
        })}
      </g>
      <text x={cx} y={cy-5} textAnchor="middle" fontSize="7" fill="#E8538C" fontWeight="bold">已花</text>
      <text x={cx} y={cy+8} textAnchor="middle" fontSize="10" fill="#9C2B58" fontWeight="bold" fontFamily="monospace">
        {total >= 10000 ? `${(total/10000).toFixed(1)}萬` : total.toLocaleString()}
      </text>
    </svg>
  );
}

/* ── 平台偵測 ── */
function detectPlatform(url: string): { emoji: string; label: string } {
  const u = url.toLowerCase();
  if (u.includes('instagram.com') || u.includes('instagr.am')) return { emoji: '📸', label: 'Instagram' };
  if (u.includes('xiaohongshu.com') || u.includes('xhslink.com') || u.includes('rednote')) return { emoji: '📕', label: '小紅書' };
  if (u.includes('threads.net')) return { emoji: '🧵', label: 'Threads' };
  if (u.includes('youtube.com') || u.includes('youtu.be')) return { emoji: '▶️', label: 'YouTube' };
  return { emoji: '🔗', label: '連結' };
}

/* ── 通用連結收藏區（景點 / 商家共用）── */
function CollectionSection({
  categories, onUpdate, hint,
}: {
  categories: CollectionCategory[];
  onUpdate: (cats: CollectionCategory[]) => void;
  hint: string;
}) {
  const PALETTE = ['#FFD4B8','#AAB6FB','#99F2E6','#FFFEE1','#C5B8FF','#B8DCFF','#FFE4A0','#FFACBB'];
  const [openCatId, setOpenCatId] = useState<string | null>(null);
  const [editingCat, setEditingCat] = useState<{ id: string; name: string; emoji: string } | null>(null);
  const [addCatMode, setAddCatMode] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatEmoji, setNewCatEmoji] = useState('📌');
  const [addLinkFor, setAddLinkFor] = useState<string | null>(null);
  const [newLinkName, setNewLinkName] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  const addCat = () => {
    if (!newCatName.trim()) return;
    onUpdate([...categories, { id: `cat_${Date.now()}`, name: newCatName.trim(), emoji: newCatEmoji, color: PALETTE[categories.length % PALETTE.length], links: [] }]);
    setNewCatName(''); setNewCatEmoji('📌'); setAddCatMode(false);
  };
  const removeCat = (id: string) => onUpdate(categories.filter(c => c.id !== id));
  const saveCatEdit = () => {
    if (!editingCat) return;
    onUpdate(categories.map(c => c.id === editingCat.id ? { ...c, name: editingCat.name, emoji: editingCat.emoji } : c));
    setEditingCat(null);
  };
  const addLink = (catId: string) => {
    if (!newLinkName.trim() || !newLinkUrl.trim()) return;
    const link: CollectionLink = { id: `lnk_${Date.now()}`, name: newLinkName.trim(), url: newLinkUrl.trim() };
    onUpdate(categories.map(c => c.id === catId ? { ...c, links: [...(c.links ?? []), link] } : c));
    setNewLinkName(''); setNewLinkUrl(''); setAddLinkFor(null);
  };
  const removeLink = (catId: string, linkId: string) =>
    onUpdate(categories.map(c => c.id === catId ? { ...c, links: (c.links ?? []).filter(l => l.id !== linkId) } : c));

  return (
    <div className="space-y-2">
      <p className="text-[10px] text-milk-tea-400 pb-1">{hint}</p>

      {categories.map(cat => (
        <div key={cat.id} className="bg-white rounded-2xl border border-milk-tea-100 shadow-sm overflow-hidden">
          {/* 分類標頭 */}
          <div className="flex items-center px-4 py-3 space-x-2">
            {editingCat?.id === cat.id ? (
              <>
                <input value={editingCat.emoji} onChange={e => setEditingCat({ ...editingCat, emoji: e.target.value })}
                  className="w-10 text-center text-lg bg-milk-tea-50 border border-milk-tea-100 rounded-xl p-1 flex-shrink-0" maxLength={2} />
                <input value={editingCat.name} onChange={e => setEditingCat({ ...editingCat, name: e.target.value })}
                  className="flex-1 text-sm bg-milk-tea-50 border border-milk-tea-100 rounded-xl px-3 py-1.5" autoFocus />
                <button onClick={saveCatEdit} className="p-1.5 bg-milk-tea-500 text-white rounded-lg flex-shrink-0"><Check className="w-3.5 h-3.5" /></button>
                <button onClick={() => setEditingCat(null)} className="p-1.5 bg-milk-tea-100 text-milk-tea-400 rounded-lg flex-shrink-0"><X className="w-3.5 h-3.5" /></button>
              </>
            ) : (
              <>
                <button onClick={() => setOpenCatId(openCatId === cat.id ? null : cat.id)}
                  className="flex items-center flex-1 space-x-3 text-left min-w-0">
                  <span className="text-xl flex-shrink-0">{cat.emoji}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-milk-tea-900">{cat.name}</p>
                    <p className="text-[10px] text-milk-tea-400">{cat.links?.length ?? 0} 個連結</p>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-milk-tea-400 ml-auto flex-shrink-0 transition-transform duration-200 ${openCatId === cat.id ? 'rotate-180' : ''}`} />
                </button>
                <button onClick={() => setEditingCat({ id: cat.id, name: cat.name, emoji: cat.emoji })}
                  className="ml-1 text-milk-tea-300 hover:text-milk-tea-500 transition-colors flex-shrink-0"><Edit2 className="w-3.5 h-3.5" /></button>
                <button onClick={() => removeCat(cat.id)}
                  className="ml-1 text-milk-tea-200 hover:text-red-400 transition-colors flex-shrink-0"><Trash2 className="w-3.5 h-3.5" /></button>
              </>
            )}
          </div>

          {/* 連結列表（展開） */}
          <AnimatePresence>
            {openCatId === cat.id && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }} className="overflow-hidden">
                <div className="border-t border-milk-tea-100 px-4 py-3 space-y-2">
                  {(cat.links ?? []).map(link => {
                    const p = detectPlatform(link.url);
                    return (
                      <div key={link.id} className="flex items-center space-x-2.5">
                        <span className="text-lg flex-shrink-0">{p.emoji}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-milk-tea-800 truncate">{link.name}</p>
                          <p className="text-[9px] text-milk-tea-300 truncate font-mono">{link.url}</p>
                        </div>
                        <a href={link.url} target="_blank" rel="noopener noreferrer"
                          className="flex-shrink-0 px-2.5 py-1 bg-milk-tea-50 text-milk-tea-500 rounded-full text-[10px] font-bold border border-milk-tea-200 hover:bg-milk-tea-100 transition-colors">
                          開啟
                        </a>
                        <button onClick={() => removeLink(cat.id, link.id)}
                          className="flex-shrink-0 text-milk-tea-200 hover:text-red-400 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    );
                  })}

                  {addLinkFor === cat.id ? (
                    <div className="space-y-2 pt-1 border-t border-milk-tea-50 mt-1">
                      <input value={newLinkName} onChange={e => setNewLinkName(e.target.value)} placeholder="名稱（例：釜山網紅咖啡廳）" autoFocus
                        className="w-full bg-milk-tea-50 border border-milk-tea-100 rounded-xl px-3 py-2 text-xs" />
                      <input value={newLinkUrl} onChange={e => setNewLinkUrl(e.target.value)} placeholder="貼上 IG / 小紅書 / Threads 連結"
                        className="w-full bg-milk-tea-50 border border-milk-tea-100 rounded-xl px-3 py-2 text-[11px] font-mono" />
                      <div className="flex space-x-2">
                        <button onClick={() => addLink(cat.id)} className="flex-1 py-1.5 bg-milk-tea-500 text-white rounded-xl text-xs font-bold">儲存</button>
                        <button onClick={() => { setAddLinkFor(null); setNewLinkName(''); setNewLinkUrl(''); }}
                          className="flex-1 py-1.5 bg-milk-tea-100 text-milk-tea-400 rounded-xl text-xs font-bold">取消</button>
                      </div>
                    </div>
                  ) : (
                    <button onClick={() => setAddLinkFor(cat.id)}
                      className="w-full flex items-center justify-center space-x-1.5 py-2 border border-dashed border-milk-tea-200 rounded-xl text-[11px] text-milk-tea-400 hover:border-milk-tea-400 transition-colors">
                      <Plus className="w-3 h-3" /><span>新增連結</span>
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}

      {addCatMode ? (
        <div className="bg-white rounded-2xl p-4 border border-milk-tea-200 shadow-sm space-y-2">
          <div className="flex items-center space-x-2">
            <input value={newCatEmoji} onChange={e => setNewCatEmoji(e.target.value)} maxLength={2}
              className="w-12 text-center text-lg bg-milk-tea-50 border border-milk-tea-100 rounded-xl p-1.5 flex-shrink-0" />
            <input value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="分類名稱" autoFocus
              className="flex-1 bg-milk-tea-50 border border-milk-tea-100 rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="flex space-x-2">
            <button onClick={addCat} className="flex-1 py-2 bg-milk-tea-500 text-white rounded-xl text-sm font-bold">新增</button>
            <button onClick={() => { setAddCatMode(false); setNewCatName(''); }} className="flex-1 py-2 bg-milk-tea-100 text-milk-tea-400 rounded-xl text-sm font-bold">取消</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAddCatMode(true)}
          className="w-full flex items-center justify-center space-x-2 py-3 bg-milk-tea-50 border-2 border-dashed border-milk-tea-200 rounded-2xl text-xs text-milk-tea-400 font-bold hover:border-milk-tea-400 transition-colors">
          <Plus className="w-4 h-4" /><span>新增分類</span>
        </button>
      )}
    </div>
  );
}

/* ── 住宿收藏 ── */
function AccommodationSection({ trip, onUpdateTrip }: { trip: Trip; onUpdateTrip: (t: Trip) => void }) {
  const saved = (trip.savedSpots ?? []).filter(s => s.category === 'hotel');
  const all   = trip.savedSpots ?? [];
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAddr, setNewAddr] = useState('');

  const add = () => {
    if (!newName.trim()) return;
    onUpdateTrip({ ...trip, savedSpots: [...all, { id: `ss_${Date.now()}`, name: newName.trim(), address: newAddr.trim() || undefined, category: 'hotel' }] });
    setNewName(''); setNewAddr(''); setShowAdd(false);
  };
  const remove = (id: string) => onUpdateTrip({ ...trip, savedSpots: all.filter(s => s.id !== id) });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] text-milk-tea-400">收藏住宿，與行程分開儲存</p>
        <button onClick={() => setShowAdd(v => !v)}
          className="flex items-center space-x-1 text-[11px] text-milk-tea-500 font-bold bg-milk-tea-50 px-2.5 py-1 rounded-full border border-milk-tea-200">
          <Plus className="w-3 h-3" /><span>新增</span>
        </button>
      </div>
      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="bg-white rounded-2xl p-4 border border-milk-tea-200 shadow-sm space-y-2">
              <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="住宿名稱"
                className="w-full bg-milk-tea-50 border border-milk-tea-100 rounded-xl px-3 py-2 text-sm" autoFocus />
              <input value={newAddr} onChange={e => setNewAddr(e.target.value)} placeholder="地址（選填）"
                className="w-full bg-milk-tea-50 border border-milk-tea-100 rounded-xl px-3 py-2 text-sm" />
              <div className="flex space-x-2 pt-1">
                <button onClick={add} className="flex-1 py-2 bg-milk-tea-500 text-white rounded-xl text-sm font-bold">儲存</button>
                <button onClick={() => setShowAdd(false)} className="flex-1 py-2 bg-milk-tea-100 text-milk-tea-400 rounded-xl text-sm font-bold">取消</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {saved.length === 0 && !showAdd && (
        <div className="flex flex-col items-center py-8 text-milk-tea-300">
          <BedDouble className="w-10 h-10 opacity-30 mb-2" />
          <p className="text-xs">尚無收藏住宿</p>
        </div>
      )}
      {saved.map(h => (
        <div key={h.id} className="bg-white rounded-2xl p-4 border border-milk-tea-100 shadow-sm flex items-center space-x-3">
          <div className="w-11 h-11 rounded-xl bg-milk-tea-100 flex items-center justify-center flex-shrink-0 text-xl">🏨</div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-milk-tea-900 truncate">{h.name}</p>
            {h.address && <p className="text-[10px] text-milk-tea-300 truncate mt-0.5">{h.address}</p>}
          </div>
          <button onClick={() => remove(h.id)} className="text-milk-tea-200 hover:text-red-400 transition-colors flex-shrink-0">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ── pill 選單設定 ── */
const SECTIONS = [
  { id: 'flight',        label: '航班資訊', Icon: Plane     },
  { id: 'expenses',      label: '已花費用', Icon: Wallet    },
  { id: 'accommodation', label: '住宿資訊', Icon: BedDouble },
  { id: 'merchants',     label: '商家',     Icon: Store     },
  { id: 'attractions',   label: '景點',     Icon: Compass   },
] as const;

/* ── 主元件 ── */
export const Home: React.FC<HomeProps> = ({ trip, onUpdateTrip, onNavigate }) => {
  const { addToast } = useUIStore();
  const [activeSection, setActiveSection] = useState<string>('flight');

  const displayName = useMemo(() => {
    const raw = getAuthName();
    if (!raw) return null;
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, []);

  React.useEffect(() => {
    document.title = displayName ? `${displayName}'s World 🌸` : 'Paradise 🌸';
  }, [displayName]);

  const daysUntil = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return Math.ceil((new Date(trip.startDate).getTime() - today.getTime()) / 86400000);
  }, [trip.startDate]);

  const { expensesByCategory, totalExpenses } = useMemo(() => {
    const shared = trip.expenses.filter(e => e.isShared !== false);
    const map: Record<string, number> = {};
    shared.forEach(e => { map[e.category] = (map[e.category] || 0) + e.amount; });
    const sorted = Object.entries(map)
      .map(([cat, amount]) => ({ cat, amount, color: CATEGORY_COLORS[cat] || '#D2A97D', label: CATEGORY_LABELS[cat] || cat }))
      .sort((a, b) => b.amount - a.amount);
    return { expensesByCategory: sorted, totalExpenses: sorted.reduce((s, x) => s + x.amount, 0) };
  }, [trip.expenses]);

  const pieData = expensesByCategory.map(e => ({
    color: e.color,
    percent: totalExpenses > 0 ? e.amount / totalExpenses : 0,
  }));

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(trip, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const prefix = displayName ? `${displayName.toLowerCase()}_` : '';
    a.href = url; a.download = `${prefix}trip_${trip.id}.json`; a.click();
    URL.revokeObjectURL(url);
    addToast('行程已匯出', 'success');
  };
  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (!isValidTrip(parsed)) {
          addToast('匯入失敗：這不是有效的行程檔案。', 'error');
          return;
        }
        onUpdateTrip(parsed);
        addToast('行程匯入成功！', 'success');
      } catch {
        addToast('匯入失敗，請檢查檔案格式。', 'error');
      }
    };
    reader.onerror = () => addToast('讀取檔案失敗，請再試一次。', 'error');
    reader.readAsText(file);
    // Reset so re-importing the same file fires onChange again.
    e.target.value = '';
  };

  return (
    <div className="pb-8 bg-milk-tea-50">

      {/* Header */}
      <header
        className="px-6 pb-4 flex justify-between items-center"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 2.5rem)' }}
      >
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-milk-tea-900">
            {displayName ? `🎀✨${displayName}'s Paradise☁️💖` : `🎀✨Paradise☁️💖`}
          </h1>
        </div>
        <div className="flex space-x-2">
          <label className="w-9 h-9 bg-white rounded-full shadow-sm flex items-center justify-center border border-milk-tea-100 cursor-pointer">
            <Upload className="w-4 h-4 text-milk-tea-500" />
            <input type="file" accept=".json" onChange={handleImport} className="hidden" />
          </label>
          <button onClick={handleExport} className="w-9 h-9 bg-white rounded-full shadow-sm flex items-center justify-center border border-milk-tea-100">
            <Download className="w-4 h-4 text-milk-tea-500" />
          </button>
        </div>
      </header>

      <div className="px-6 space-y-4 mt-2">

        {/* Card 1：行程（固定） */}
        <motion.div
          whileTap={{ scale: 0.985 }}
          onClick={() => onNavigate('itinerary')}
          className="relative h-52 rounded-3xl overflow-hidden shadow-lg cursor-pointer"
        >
          <img src={trip.coverImage} alt={trip.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <div className="absolute top-4 right-4">
            {daysUntil > 0
              ? <div className="bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-white text-xs font-bold">還有 {daysUntil} 天</div>
              : daysUntil === 0
              ? <div className="bg-accent-coral/80 backdrop-blur-md px-3 py-1 rounded-full text-white text-xs font-bold">今天出發！</div>
              : <div className="bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-white text-xs font-bold">旅行中</div>
            }
          </div>
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <div className="flex items-center text-[10px] font-bold bg-white/20 backdrop-blur-md w-fit px-2 py-0.5 rounded-full mb-2">
              <MapPin className="w-3 h-3 mr-1" />{trip.destination}
            </div>
            <div className="flex items-end justify-between">
              <div>
                <h3 className="text-xl font-extrabold leading-tight">{trip.title}</h3>
                <p className="text-xs opacity-75 mt-0.5">{trip.startDate} → {trip.endDate}・{trip.days.length} 天</p>
              </div>
              <div className="flex items-center space-x-1 bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-full">
                <span className="text-xs font-bold">行程</span>
                <ChevronRight className="w-3 h-3" />
              </div>
            </div>
          </div>
        </motion.div>

        {/* 橢圓 pill 選單（橫排小型） */}
        <div className="flex space-x-2 overflow-x-auto pb-1 -mx-1 px-1" style={{ scrollbarWidth: 'none' }}>
          {SECTIONS.map(({ id, label, Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                onClick={() => setActiveSection(id)}
                className={`flex-shrink-0 flex items-center space-x-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-all duration-200 ${
                  active
                    ? 'bg-milk-tea-500 text-white shadow-sm'
                    : 'bg-white text-milk-tea-500 border border-milk-tea-200 hover:border-milk-tea-400'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* 選單內容 Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {activeSection === 'flight' && <FlightCard />}

            {activeSection === 'expenses' && (
              <div className="bg-white rounded-3xl shadow-sm border border-milk-tea-100 p-5">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-extrabold text-milk-tea-800">共用費用</p>
                  <button onClick={() => onNavigate('budget')}
                    className="text-[10px] text-milk-tea-400 hover:text-milk-tea-600 flex items-center">
                    明細 <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
                {trip.expenses.filter(e => e.isShared !== false).length === 0 ? (
                  <div className="flex flex-col items-center py-4 text-milk-tea-300">
                    <Wallet className="w-10 h-10 opacity-30 mb-2" />
                    <p className="text-xs">尚無共用支出紀錄</p>
                    <button onClick={() => onNavigate('budget')}
                      className="mt-3 px-4 py-1.5 bg-milk-tea-100 text-milk-tea-500 rounded-full text-xs font-bold">
                      前往記帳
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center space-x-5">
                    <DonutChart data={pieData} total={totalExpenses} />
                    <div className="flex-1 space-y-1.5 min-w-0">
                      {expensesByCategory.slice(0, 4).map(e => {
                        const pct = totalExpenses > 0 ? Math.round((e.amount / totalExpenses) * 100) : 0;
                        return (
                          <div key={e.cat} className="flex items-center space-x-2">
                            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: e.color }} />
                            <span className="text-xs text-milk-tea-700 font-medium truncate flex-1">{e.label}</span>
                            <span className="text-[10px] font-mono text-milk-tea-400">{pct}%</span>
                          </div>
                        );
                      })}
                      <div className="pt-1 border-t border-milk-tea-100">
                        <p className="text-[10px] text-milk-tea-400">
                          {trip.expenses.filter(e => e.isShared !== false).length} 筆·
                          <span className="font-mono font-bold text-milk-tea-600 ml-0.5">
                            {trip.expenses[0]?.currency || 'KRW'} {totalExpenses.toLocaleString()}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeSection === 'accommodation' && (
              <AccommodationSection trip={trip} onUpdateTrip={onUpdateTrip} />
            )}
            {activeSection === 'merchants' && (
              <CollectionSection
                categories={trip.merchantCategories ?? []}
                onUpdate={(cats) => onUpdateTrip({ ...trip, merchantCategories: cats })}
                hint="收藏商家 IG / 小紅書 / Threads 連結，依分類整理"
              />
            )}
            {activeSection === 'attractions' && (
              <CollectionSection
                categories={trip.attractionCategories ?? []}
                onUpdate={(cats) => onUpdateTrip({ ...trip, attractionCategories: cats })}
                hint="收藏景點 IG / 小紅書 / Threads 連結，依分類整理"
              />
            )}
          </motion.div>
        </AnimatePresence>

      </div>
    </div>
  );
};
