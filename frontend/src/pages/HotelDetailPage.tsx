import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../lib/api';

interface Room {
  id: string;
  roomNumber: string;
  type: string;
  pricePerNight: number;
  capacity: number;
  description?: string;
  isAvailable: boolean;
}

interface HotelDetail {
  id: string;
  name: string;
  description?: string;
  address: string;
  city: string;
  rating: number;
  rooms: Room[];
}

export default function HotelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [hotel, setHotel] = useState<HotelDetail | null>(null);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    apiFetch<HotelDetail>(`/hotels/${id}`)
      .then(setHotel)
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Gagal memuat detail hotel'),
      )
      .finally(() => setLoading(false));
  }, [id]);

  const handleBook = async (roomId: string) => {
    setMessage('');
    setError('');
    if (!localStorage.getItem('token')) {
      navigate('/login');
      return;
    }
    if (!checkIn || !checkOut) {
      setError('Pilih tanggal check-in dan check-out terlebih dahulu.');
      return;
    }

    try {
      await apiFetch('/bookings', {
        method: 'POST',
        body: JSON.stringify({ roomId, checkIn, checkOut }),
      });
      setMessage('Booking berhasil dibuat! Cek halaman Booking Saya.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat booking');
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Memuat...</p>;
  if (!hotel) return <p className="text-sm text-red-600">{error || 'Hotel tidak ditemukan'}</p>;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-blue-600">{hotel.city}</span>
          <span className="text-sm font-semibold text-amber-600">
            ★ {hotel.rating.toFixed(1)}
          </span>
        </div>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">{hotel.name}</h1>
        <p className="mt-1 text-sm text-slate-600">{hotel.address}</p>
        {hotel.description && (
          <p className="mt-3 text-sm text-slate-700">{hotel.description}</p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-800">
          Pilih Tanggal Menginap
        </h2>
        <div className="mt-3 flex flex-wrap gap-4">
          <div>
            <label className="block text-xs text-slate-500">Check-in</label>
            <input
              type="date"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500">Check-out</label>
            <input
              type="date"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      </div>

      {message && (
        <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Daftar Kamar</h2>
        {hotel.rooms.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada kamar di hotel ini.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {hotel.rooms.map((room) => (
              <div
                key={room.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      Kamar {room.roomNumber}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {room.type}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Kapasitas: {room.capacity} orang
                  </p>
                  {room.description && (
                    <p className="mt-2 text-sm text-slate-600">{room.description}</p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-base font-bold text-blue-600">
                    Rp {room.pricePerNight.toLocaleString('id-ID')}{' '}
                    <span className="text-xs font-normal text-slate-500">/malam</span>
                  </span>
                  <button
                    onClick={() => handleBook(room.id)}
                    disabled={!room.isAvailable}
                    className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {room.isAvailable ? 'Pesan' : 'Penuh'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
