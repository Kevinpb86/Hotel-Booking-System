import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

interface Hotel {
  id: string;
  name: string;
  city: string;
  address: string;
  rating: number;
  _count?: { rooms: number };
}

interface Room {
  id: string;
  roomNumber: string;
  type: string;
  pricePerNight: number;
  isAvailable: boolean;
  hotel: { id: string; name: string };
}

interface Booking {
  id: string;
  totalPrice: number;
  status: string;
  checkIn: string;
  checkOut: string;
  user: { fullName: string; email: string };
  room: { roomNumber: string; hotel: { name: string } };
}

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<'overview' | 'rooms' | 'bookings'>('overview');
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState('');

  const [showRoomModal, setShowRoomModal] = useState(false);
  const [rHotelId, setRHotelId] = useState('');
  const [rNumber, setRNumber] = useState('');
  const [rType, setRType] = useState('STANDARD');
  const [rPrice, setRPrice] = useState('');

  const loadData = async () => {
    setError('');
    try {
      const [hData, rData, bData] = await Promise.all([
        apiFetch<Hotel[]>('/hotels'),
        apiFetch<Room[]>('/rooms'),
        apiFetch<Booking[]>('/bookings'),
      ]);
      setHotels(hData);
      setRooms(rData);
      setBookings(bData);
      if (hData.length > 0 && !rHotelId) {
        setRHotelId(hData[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data admin');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/rooms', {
        method: 'POST',
        body: JSON.stringify({
          hotelId: rHotelId,
          roomNumber: rNumber,
          type: rType,
          pricePerNight: Number(rPrice),
        }),
      });
      setRNumber('');
      setRPrice('');
      setShowRoomModal(false);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah kamar');
    }
  };

  const handleDeleteRoom = async (id: string) => {
    try {
      await apiFetch(`/rooms/${id}`, { method: 'DELETE' });
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kamar');
    }
  };

  const handleCancelBooking = async (id: string) => {
    try {
      await apiFetch(`/bookings/${id}/cancel`, { method: 'PATCH' });
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membatalkan booking');
    }
  };

  const totalRevenue = bookings
    .filter((b) => b.status === 'CONFIRMED')
    .reduce((sum, b) => sum + b.totalPrice, 0);

  return (
    <div className="mx-auto max-w-7xl flex min-h-[600px] rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 bg-slate-950 text-slate-300 p-4 flex flex-col justify-between">
        <div>
          <div className="px-2 py-1">
            <div className="text-sm font-bold text-white">HotelBooking</div>
            <div className="text-[11px] text-indigo-300">Admin Console</div>
          </div>
          <nav className="mt-6 space-y-1 text-xs font-medium">
            {(['overview', 'rooms', 'bookings'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={
                  tab === t
                    ? 'flex w-full items-center justify-between rounded-xl bg-indigo-600 px-3 py-2.5 text-white'
                    : 'flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-slate-400 hover:bg-slate-900 hover:text-white'
                }
              >
                <span className="capitalize">
                  {t === 'overview'
                    ? 'Analitik'
                    : t === 'rooms'
                      ? 'Kelola Kamar'
                      : 'Semua Booking'}
                </span>
              </button>
            ))}
          </nav>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 bg-slate-50/60 p-6 overflow-auto space-y-5">
        {error && (
          <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</div>
        )}

        {tab === 'overview' && (
          <div className="space-y-5">
            <h1 className="text-lg font-bold text-slate-900">Analitik & Performa</h1>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-slate-500">Pendapatan Terkonfirmasi</p>
                <p className="mt-2 text-xl font-bold text-emerald-600">
                  Rp {totalRevenue.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-slate-500">Total Hotel</p>
                <p className="mt-2 text-xl font-bold text-slate-900">{hotels.length}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-slate-500">Total Kamar</p>
                <p className="mt-2 text-xl font-bold text-slate-900">{rooms.length}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-slate-500">Total Booking</p>
                <p className="mt-2 text-xl font-bold text-indigo-600">{bookings.length}</p>
              </div>
            </div>
          </div>
        )}

        {tab === 'rooms' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-bold text-slate-900">Kelola Kamar</h1>
              <button
                onClick={() => setShowRoomModal(true)}
                className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                + Tambah Kamar
              </button>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Hotel</th>
                    <th className="px-4 py-3">No.</th>
                    <th className="px-4 py-3">Tipe</th>
                    <th className="px-4 py-3">Harga</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rooms.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3">{r.hotel.name}</td>
                      <td className="px-4 py-3 font-semibold">{r.roomNumber}</td>
                      <td className="px-4 py-3">{r.type}</td>
                      <td className="px-4 py-3">Rp {r.pricePerNight.toLocaleString('id-ID')}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDeleteRoom(r.id)}
                          className="rounded-lg bg-red-50 px-2.5 py-1 text-red-600 hover:bg-red-100"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'bookings' && (
          <div className="space-y-4">
            <h1 className="text-lg font-bold text-slate-900">Semua Booking</h1>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Tamu</th>
                    <th className="px-4 py-3">Hotel & Kamar</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-3 font-semibold">{b.user.fullName}</td>
                      <td className="px-4 py-3">
                        {b.room.hotel.name} — {b.room.roomNumber}
                      </td>
                      <td className="px-4 py-3">Rp {b.totalPrice.toLocaleString('id-ID')}</td>
                      <td className="px-4 py-3">{b.status}</td>
                      <td className="px-4 py-3 text-right">
                        {b.status !== 'CANCELLED' && (
                          <button
                            onClick={() => handleCancelBooking(b.id)}
                            className="rounded-lg bg-red-50 px-2.5 py-1 text-red-600 hover:bg-red-100"
                          >
                            Batalkan
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal Tambah Kamar */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleAddRoom} className="w-full max-w-sm rounded-2xl bg-white p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold">Tambah Kamar</h3>
            <select value={rHotelId} onChange={(e) => setRHotelId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2">
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>
            <input required placeholder="Nomor Kamar" value={rNumber} onChange={(e) => setRNumber(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
            <select value={rType} onChange={(e) => setRType(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2">
              <option value="STANDARD">STANDARD</option>
              <option value="DELUXE">DELUXE</option>
              <option value="SUITE">SUITE</option>
            </select>
            <input required type="number" placeholder="Harga per malam" value={rPrice} onChange={(e) => setRPrice(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowRoomModal(false)} className="rounded-xl bg-slate-100 px-3 py-2">Batal</button>
              <button type="submit" className="rounded-xl bg-indigo-600 px-3 py-2 text-white font-semibold">Simpan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
