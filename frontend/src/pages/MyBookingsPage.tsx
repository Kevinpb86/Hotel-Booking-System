import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

interface Booking {
  id: string;
  checkIn: string;
  checkOut: string;
  totalPrice: number;
  status: string;
  room: {
    roomNumber: string;
    type: string;
    hotel: {
      name: string;
      city: string;
    };
  };
}

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchBookings = () => {
    setLoading(true);
    apiFetch<Booking[]>('/bookings/my')
      .then(setBookings)
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Gagal memuat booking'),
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleCancel = async (id: string) => {
    try {
      await apiFetch(`/bookings/${id}/cancel`, { method: 'PATCH' });
      fetchBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membatalkan booking');
    }
  };

  const handlePay = async (bookingId: string) => {
    try {
      await apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({ bookingId, method: 'TRANSFER_BANK' }),
      });
      fetchBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pembayaran gagal');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Booking Saya</h1>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Memuat riwayat booking...</p>
      ) : bookings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Anda belum memiliki riwayat pemesanan.
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div>
                <h2 className="font-semibold text-slate-900">
                  {b.room.hotel.name} — Kamar {b.room.roomNumber} ({b.room.type})
                </h2>
                <p className="text-sm text-slate-600">
                  {new Date(b.checkIn).toLocaleDateString('id-ID')} s/d{' '}
                  {new Date(b.checkOut).toLocaleDateString('id-ID')}
                </p>
                <p className="mt-1 text-sm font-semibold text-blue-600">
                  Total: Rp {b.totalPrice.toLocaleString('id-ID')}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {b.status}
                </span>
                {b.status === 'PENDING' && (
                  <button
                    onClick={() => handlePay(b.id)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    Bayar Sekarang
                  </button>
                )}
                {b.status !== 'CANCELLED' && (
                  <button
                    onClick={() => handleCancel(b.id)}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Batalkan
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
