import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api';

interface Room {
  id: string;
  roomNumber: string;
  type: string;
  pricePerNight: number;
  capacity: number;
  description?: string;
  imageUrl?: string;
  isAvailable: boolean;
}

interface Hotel {
  id: string;
  name: string;
  description?: string;
  address: string;
  city: string;
  rating: number;
  imageUrl?: string;
  rooms: Room[];
}

interface ReviewItem {
  id: string;
  rating: number;
  comment: string;
  user: { fullName: string };
}

const ROOM_TYPES = ['Semua', 'STANDARD', 'DELUXE', 'SUITE'];

const FACILITIES = [
  { icon: '🏊', name: 'Infinity Pool', desc: 'Kolam renang rooftop dengan pemandangan kota.' },
  { icon: '💆', name: 'Spa & Wellness', desc: 'Relaksasi pijat tradisional dan sauna.' },
  { icon: '🍽️', name: 'Fine Dining', desc: 'Restoran 24 jam dengan menu Nusantara & Internasional.' },
  { icon: '🏋️', name: 'Fitness Center', desc: 'Peralatan gym modern buka 24 jam untuk tamu.' },
  { icon: '📶', name: 'High-Speed Wi-Fi', desc: 'Koneksi internet cepat di seluruh area hotel.' },
  { icon: '🚐', name: 'Airport Shuttle', desc: 'Layanan antar-jemput bandara tepat waktu.' },
];

const REVIEWS = [
  {
    name: 'Andi Pratama',
    role: 'Business Traveler',
    rating: 5,
    comment: 'Kamarnya sangat bersih, proses check-in cepat, dan lokasinya strategis di pusat Jakarta.',
  },
  {
    name: 'Nadia Kusuma',
    role: 'Family Vacation',
    rating: 5,
    comment: 'Anak-anak suka sekali dengan infinity pool-nya. Sarapannya juga sangat variatif dan enak!',
  },
  {
    name: 'Rizky Hidayat',
    role: 'Weekend Staycation',
    rating: 4.9,
    comment: 'Pelayanan staf sangat ramah. Suite room-nya luas dan nyaman untuk bersantai.',
  },
];

const PERKS = [
  {
    icon: '⚡',
    title: 'Konfirmasi Instan',
    desc: 'Pemesanan kamar langsung tercatat dan terverifikasi otomatis tanpa menunggu lama.',
  },
  {
    icon: '💎',
    title: 'Harga Transparan',
    desc: 'Total biaya per malam dihitung jelas sejak awal tanpa biaya tersembunyi.',
  },
  {
    icon: '🛡️',
    title: 'Pembatalan Fleksibel',
    desc: 'Ubah rencana perjalanan dengan mudah melalui fitur pembatalan di halaman Booking Saya.',
  },
];

export default function HotelsPage() {
  const navigate = useNavigate();
  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeType, setActiveType] = useState('Semua');
  const [minCapacity, setMinCapacity] = useState(0);
  const [maxPrice, setMaxPrice] = useState(0);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortBy, setSortBy] = useState('default');
  const [visibleCount, setVisibleCount] = useState(6);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [confirmRoom, setConfirmRoom] = useState<Room | null>(null);
  const [detailRoom, setDetailRoom] = useState<Room | null>(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const today = new Date().toISOString().split('T')[0];

  const loadHotelAndRooms = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await apiFetch<Hotel[]>('/hotels');
      if (list.length > 0) {
        const detail = await apiFetch<Hotel>(`/hotels/${list[0].id}`);
        setHotel(detail);
        setRooms(detail.rooms ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data hotel');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHotelAndRooms();
    apiFetch<ReviewItem[]>('/reviews')
      .then(setReviews)
      .catch(() => {});
  }, []);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMsg('');
    try {
      const created = await apiFetch<ReviewItem>('/reviews', {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
      });
      setReviews((prev) => [created, ...prev]);
      setReviewComment('');
      setReviewMsg('Terima kasih! Ulasan Anda telah ditambahkan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim ulasan');
    }
  };

  const handleCheckAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setVisibleCount(6);

    if (!checkIn || !checkOut) {
      loadHotelAndRooms();
      return;
    }

    setLoading(true);
    try {
      const available = await apiFetch<Room[]>(
        `/rooms/available?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}${hotel ? `&hotelId=${hotel.id}` : ''}`,
      );
      setRooms(available);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengecek ketersediaan',
      );
    } finally {
      setLoading(false);
    }
  };

  const openConfirmModal = (room: Room) => {
    setMessage('');
    setError('');
    if (!localStorage.getItem('token')) {
      navigate('/login');
      return;
    }
    if (!checkIn || !checkOut) {
      setError('Pilih tanggal Check-in dan Check-out di atas terlebih dahulu.');
      window.scrollTo({ top: 280, behavior: 'smooth' });
      return;
    }
    setConfirmRoom(room);
  };

  const handleConfirmBooking = async () => {
    if (!confirmRoom) return;
    setBookingLoading(true);
    setError('');
    try {
      await apiFetch('/bookings', {
        method: 'POST',
        body: JSON.stringify({ roomId: confirmRoom.id, checkIn, checkOut }),
      });
      setConfirmRoom(null);
      setMessage('Booking berhasil dibuat! Silakan cek halaman Booking Saya untuk pembayaran.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat booking');
      setConfirmRoom(null);
    } finally {
      setBookingLoading(false);
    }
  };

  const nights =
    checkIn && checkOut
      ? Math.max(
          1,
          Math.ceil(
            (new Date(checkOut).getTime() - new Date(checkIn).getTime()) /
              (1000 * 60 * 60 * 24),
          ),
        )
      : 1;

  const filteredRooms = rooms
    .filter((r) => (activeType === 'Semua' ? true : r.type === activeType))
    .filter((r) => r.capacity >= minCapacity)
    .filter((r) => (maxPrice > 0 ? r.pricePerNight <= maxPrice : true))
    .filter((r) => (onlyAvailable ? r.isAvailable : true))
    .sort((a, b) => {
      if (sortBy === 'price-asc') return a.pricePerNight - b.pricePerNight;
      if (sortBy === 'price-desc') return b.pricePerNight - a.pricePerNight;
      return 0;
    });

  const displayedRooms = filteredRooms.slice(0, visibleCount);

  return (
    <div className="-mx-6 -mt-8">
      {/* Hero Section */}
      <section className="relative bg-indigo-950 text-white">
        <img
          src={
            hotel?.imageUrl ??
            'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1400&q=80'
          }
          alt={hotel?.name ?? 'Grand Nusantara Hotel'}
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-indigo-950/50 to-slate-950/85" />

        <div className="relative z-10 mx-auto max-w-7xl px-6 pt-20 pb-28">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-3.5 py-1 text-xs font-medium text-indigo-100">
              ★ {hotel?.rating?.toFixed(1) ?? '4.9'} • {hotel?.city ?? 'Jakarta'}
            </span>
            <span className="text-xs text-slate-300">
              {hotel?.address ?? 'Jl. Jenderal Sudirman Kav. 10'}
            </span>
          </div>
          <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight max-w-3xl leading-tight">
            {hotel?.name ?? 'Grand Nusantara Hotel'}
          </h1>
          <p className="mt-3 text-base text-slate-200 max-w-2xl">
            {hotel?.description ??
              'Pengalaman menginap bintang 5 dengan kenyamanan terbaik dan konfirmasi instan.'}
          </p>
        </div>
      </section>

      {/* Floating Availability Search Bar */}
      <div className="relative z-20 mx-auto -mt-12 max-w-5xl px-6">
        <form
          onSubmit={handleCheckAvailability}
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:grid-cols-12 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Check-in
            </label>
            <div className="relative">
              <svg
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <input
                type="date"
                min={today}
                value={checkIn}
                onChange={(e) => {
                  setCheckIn(e.target.value);
                  if (checkOut && e.target.value >= checkOut) {
                    setCheckOut('');
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Check-out
            </label>
            <div className="relative">
              <svg
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <input
                type="date"
                min={checkIn || today}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <div className="sm:col-span-4">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              Cek Ketersediaan Kamar
            </button>
          </div>
        </form>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-6 py-12 space-y-16">
        {/* Section 1: Daftar Kamar */}
        <section id="kamar" className="scroll-mt-24 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Pilihan Kamar Kami
              </h2>
              <p className="text-xs text-slate-500">
                {checkIn && checkOut
                  ? `Menampilkan kamar tersedia untuk ${checkIn} s/d ${checkOut}`
                  : 'Pilih tanggal di atas untuk mengecek ketersediaan, lalu klik Pesan'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {ROOM_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setActiveType(type);
                    setVisibleCount(6);
                  }}
                  className={
                    activeType === type
                      ? 'rounded-full bg-slate-900 px-4 py-1.5 text-white transition'
                      : 'rounded-full bg-white border border-slate-200 px-4 py-1.5 text-slate-600 hover:border-slate-300 transition'
                  }
                >
                  {type}
                </button>
              ))}
              <select
                value={minCapacity}
                onChange={(e) => setMinCapacity(Number(e.target.value))}
                className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value={0}>Semua Kapasitas</option>
                <option value={2}>Min. 2 Tamu</option>
                <option value={3}>Min. 3 Tamu</option>
                <option value={4}>Min. 4 Tamu</option>
              </select>
              <select
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value={0}>Harga: Semua</option>
                <option value={1000000}>Maks. Rp 1 Jt</option>
                <option value={2000000}>Maks. Rp 2 Jt</option>
                <option value={3500000}>Maks. Rp 3,5 Jt</option>
              </select>

              <button
                type="button"
                onClick={() => setOnlyAvailable((v) => !v)}
                className={
                  onlyAvailable
                    ? 'rounded-full bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition'
                    : 'rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 transition'
                }
              >
                {onlyAvailable ? '✓ Tersedia Saja' : 'Tersedia Saja'}
              </button>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="default">Urutkan: Default</option>
                <option value="price-asc">Harga Termurah</option>
                <option value="price-desc">Harga Termahal</option>
              </select>
            </div>
          </div>

          {message && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
              {message}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm animate-pulse"
                >
                  <div className="h-48 bg-slate-200" />
                  <div className="p-5 space-y-3">
                    <div className="h-5 w-1/2 rounded bg-slate-200" />
                    <div className="h-3 w-full rounded bg-slate-200" />
                    <div className="h-8 w-1/3 rounded bg-slate-200 mt-4" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredRooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              Tidak ada kamar yang tersedia untuk kriteria ini.
            </div>
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {displayedRooms.map((room) => (
                  <div
                    key={room.id}
                    onClick={() => navigate(`/rooms/${room.id}`)}
                    className="card-3d cursor-pointer group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm hover:border-indigo-300"
                  >
                    <div>
                      <div className="relative h-48 overflow-hidden bg-slate-200">
                        {room.imageUrl ? (
                          <img
                            src={room.imageUrl}
                            alt={`Kamar ${room.roomNumber}`}
                            className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-slate-400">
                            Tidak ada gambar
                          </div>
                        )}
                        <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 shadow-sm">
                          {room.type}
                        </span>
                      </div>
                      <div className="p-5 pb-0">
                        <div className="flex items-center justify-between">
                          <span className="text-base font-bold text-slate-900">
                            Kamar {room.roomNumber}
                          </span>
                          <span className="text-xs text-slate-500">
                            Maks. {room.capacity} orang
                          </span>
                        </div>
                        {room.description && (
                          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                            {room.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="m-5 mb-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <div>
                        <span className="text-[11px] text-slate-400 block">
                          Harga per malam
                        </span>
                        <span className="text-base font-bold text-indigo-600">
                          Rp {room.pricePerNight.toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/rooms/${room.id}`);
                          }}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openConfirmModal(room);
                          }}
                          disabled={!room.isAvailable}
                          className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 transition"
                        >
                          {room.isAvailable ? 'Pesan' : 'Penuh'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {visibleCount < filteredRooms.length && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 6)}
                    className="rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition"
                  >
                    Muat Lebih Banyak ({filteredRooms.length - visibleCount} kamar lagi)
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Section 2: Fasilitas Hotel */}
        <section id="fasilitas" className="scroll-mt-24 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Fasilitas Unggulan</h2>
            <p className="text-xs text-slate-500">
              Nikmati berbagai fasilitas premium selama menginap bersama kami
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FACILITIES.map((f) => (
              <div
                key={f.name}
                className="card-3d flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:border-indigo-200"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-xl">
                  {f.icon}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{f.name}</h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Ulasan Tamu */}
        <section id="ulasan" className="scroll-mt-24 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Kata Tamu Kami</h2>
            <p className="text-xs text-slate-500">
              Pengalaman nyata dari para tamu yang pernah menginap
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            {(reviews.length > 0
              ? reviews.map((r) => ({
                  name: r.user.fullName,
                  role: 'Tamu Terverifikasi',
                  rating: r.rating,
                  comment: r.comment,
                }))
              : REVIEWS
            ).map((r, i) => (
              <div
                key={`${r.name}-${i}`}
                className="card-3d rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:border-indigo-200 flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs font-semibold text-amber-500 mb-2">
                    {'★'.repeat(Math.round(r.rating))}{' '}
                    <span className="text-slate-500 font-normal">({r.rating})</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed italic">
                    "{r.comment}"
                  </p>
                </div>
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="text-xs font-bold text-slate-900">{r.name}</div>
                  <div className="text-[11px] text-slate-400">{r.role}</div>
                </div>
              </div>
            ))}
          </div>

          {Boolean(localStorage.getItem('token')) && (
            <form
              onSubmit={handleSubmitReview}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
            >
              <div className="text-sm font-bold text-slate-900">Tulis Ulasan Anda</div>
              {reviewMsg && (
                <div className="rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-700">
                  {reviewMsg}
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                >
                  <option value={5}>★★★★★ (5)</option>
                  <option value={4}>★★★★ (4)</option>
                  <option value={3}>★★★ (3)</option>
                </select>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Bagikan pengalaman menginap Anda..."
                  className="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Kirim Ulasan
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Section 4: Keunggulan Layanan */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-8 shadow-sm">
          <div className="text-center max-w-xl mx-auto mb-8">
            <h2 className="text-xl font-bold text-slate-900">
              Mengapa Menginap di {hotel?.name ?? 'Hotel Kami'}?
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Pengalaman pemesanan yang cepat, aman, dan transparan.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            {PERKS.map((perk) => (
              <div
                key={perk.title}
                className="card-3d rounded-2xl bg-slate-50 p-5 border border-slate-200/70 hover:border-indigo-200"
              >
                <div className="text-2xl mb-3">{perk.icon}</div>
                <h3 className="text-sm font-bold text-slate-900">{perk.title}</h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  {perk.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Modal Detail Kamar */}
      {detailRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
            {detailRoom.imageUrl && (
              <img
                src={detailRoom.imageUrl}
                alt={`Kamar ${detailRoom.roomNumber}`}
                className="h-56 w-full object-cover"
              />
            )}
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {detailRoom.type}
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">
                    Kamar {detailRoom.roomNumber}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailRoom(null)}
                  className="text-slate-400 hover:text-slate-600 text-xl"
                >
                  &times;
                </button>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {detailRoom.description}
              </p>

              <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1">
                <div>• Kapasitas maksimal: <strong>{detailRoom.capacity} orang</strong></div>
                <div>• Check-in: <strong>14:00 WIB</strong> • Check-out: <strong>12:00 WIB</strong></div>
                <div>• Termasuk: Wi-Fi gratis, AC, Smart TV, dan perlengkapan mandi</div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <div>
                  <span className="text-[11px] text-slate-400 block">Harga per malam</span>
                  <span className="text-lg font-bold text-indigo-600">
                    Rp {detailRoom.pricePerNight.toLocaleString('id-ID')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const r = detailRoom;
                    setDetailRoom(null);
                    openConfirmModal(r);
                  }}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Pesan Kamar Ini
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Booking */}
      {confirmRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Konfirmasi Pemesanan</h3>
              <button
                type="button"
                onClick={() => setConfirmRoom(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                &times;
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Kamar</span>
                <span className="font-semibold text-slate-900">
                  Kamar {confirmRoom.roomNumber} ({confirmRoom.type})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tanggal</span>
                <span className="font-semibold text-slate-900">
                  {checkIn} s/d {checkOut} ({nights} malam)
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
                <span className="font-semibold text-slate-700">Estimasi Total</span>
                <span className="font-bold text-indigo-600">
                  Rp {(nights * confirmRoom.pricePerNight).toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRoom(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmBooking}
                disabled={bookingLoading}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {bookingLoading ? 'Memproses...' : 'Konfirmasi & Pesan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
