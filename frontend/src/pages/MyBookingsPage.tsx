import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

interface Payment {
  id: string;
  amount: number;
  method: string;
  status: string;
  transactionId?: string;
  paidAt?: string;
}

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
  payment?: Payment | null;
}

const PAYMENT_METHODS = [
  { value: 'TRANSFER_BANK', label: 'Transfer Bank (VA)' },
  { value: 'E_WALLET', label: 'E-Wallet (GoPay / OVO / Dana)' },
  { value: 'CREDIT_CARD', label: 'Kartu Kredit / Debit' },
];

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [methods, setMethods] = useState<Record<string, string>>({});
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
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

  const handlePrintTicket = (b: Booking) => {
    const win = window.open('', '_blank', 'width=720,height=820');
    if (!win) return;
    const checkInStr = new Date(b.checkIn).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    const checkOutStr = new Date(b.checkOut).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>E-Ticket & Invoice - Kamar ${b.room.roomNumber}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; padding: 32px; max-width: 640px; margin: auto; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #4f46e5; padding-bottom: 16px; margin-bottom: 24px; }
            .brand { font-size: 20px; font-weight: 700; color: #4f46e5; }
            .badge { padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #eef2ff; color: #4338ca; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
            .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; }
            .label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
            .val { font-size: 14px; font-weight: 600; margin-top: 4px; }
            .total { display: flex; justify-content: space-between; align-items: center; background: #eef2ff; padding: 16px; border-radius: 12px; font-weight: 700; color: #312e81; }
            .footer { margin-top: 28px; font-size: 12px; color: #64748b; text-align: center; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="brand">Grand Nusantara Hotel</div>
              <div style="font-size:12px;color:#64748b;">E-Ticket & Bukti Reservasi Resmi</div>
            </div>
            <span class="badge">${b.status}</span>
          </div>
          <div class="grid">
            <div class="box"><div class="label">Kode Booking</div><div class="val">${b.id.slice(0, 8).toUpperCase()}</div></div>
            <div class="box"><div class="label">Kamar</div><div class="val">Kamar ${b.room.roomNumber} (${b.room.type})</div></div>
            <div class="box"><div class="label">Check-in</div><div class="val">${checkInStr} • 14:00 WIB</div></div>
            <div class="box"><div class="label">Check-out</div><div class="val">${checkOutStr} • 12:00 WIB</div></div>
          </div>
          <div class="total">
            <span>Total Tagihan</span>
            <span>Rp ${b.totalPrice.toLocaleString('id-ID')}</span>
          </div>
          <div class="footer">
            Tunjukkan E-Ticket ini kepada petugas resepsionis saat proses check-in.
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleCancel = async (id: string) => {
    try {
      await apiFetch(`/bookings/${id}/cancel`, { method: 'PATCH' });
      setConfirmCancelId(null);
      fetchBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membatalkan booking');
      setConfirmCancelId(null);
    }
  };

  const handlePay = async (bookingId: string) => {
    const method = methods[bookingId] ?? 'TRANSFER_BANK';
    try {
      await apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({ bookingId, method }),
      });
      fetchBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pembayaran gagal');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Booking Saya</h1>
        <p className="text-xs text-slate-500">
          Kelola reservasi kamar, pilih metode pembayaran, dan lihat bukti transaksi Anda.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Memuat riwayat booking...</p>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Anda belum memiliki riwayat pemesanan.
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="card-3d rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-200 space-y-4"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-bold text-slate-900">
                    {b.room.hotel.name} — Kamar {b.room.roomNumber} ({b.room.type})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {new Date(b.checkIn).toLocaleDateString('id-ID')} s/d{' '}
                    {new Date(b.checkOut).toLocaleDateString('id-ID')}
                  </p>
                  <p className="mt-1.5 text-sm font-bold text-indigo-600">
                    Total: Rp {b.totalPrice.toLocaleString('id-ID')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={
                      b.status === 'CONFIRMED'
                        ? 'rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700'
                        : b.status === 'CANCELLED'
                          ? 'rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700'
                          : 'rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700'
                    }
                  >
                    {b.status}
                  </span>

                  {b.status === 'PENDING' && (
                    <>
                      <select
                        value={methods[b.id] ?? 'TRANSFER_BANK'}
                        onChange={(e) =>
                          setMethods((prev) => ({ ...prev, [b.id]: e.target.value }))
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => handlePay(b.id)}
                        className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                      >
                        Bayar Sekarang
                      </button>
                    </>
                  )}

                  {b.status !== 'CANCELLED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handlePrintTicket(b)}
                        className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 transition"
                      >
                        Cetak E-Ticket
                      </button>
                      <button
                        onClick={() => setConfirmCancelId(b.id)}
                        className="rounded-xl border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition"
                      >
                        Batalkan
                      </button>
                    </>
                  )}
                </div>
              </div>

              {b.payment?.status === 'PAID' && (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 px-4 py-2.5 text-xs text-emerald-800 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    ✓ Lunas via <strong>{b.payment.method}</strong> • No. Transaksi:{' '}
                    <code>{b.payment.transactionId}</code>
                  </span>
                  {b.payment.paidAt && (
                    <span className="text-[11px] text-emerald-700">
                      {new Date(b.payment.paidAt).toLocaleString('id-ID')}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {confirmCancelId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Batalkan Booking?</h3>
            <p className="text-xs text-slate-600">
              Apakah Anda yakin ingin membatalkan reservasi kamar ini? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmCancelId(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                Tidak
              </button>
              <button
                onClick={() => handleCancel(confirmCancelId)}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Ya, Batalkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
