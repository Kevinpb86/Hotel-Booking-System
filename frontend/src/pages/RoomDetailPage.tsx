import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../lib/api';

interface RoomDetail {
  id: string;
  roomNumber: string;
  type: string;
  pricePerNight: number;
  capacity: number;
  description?: string;
  imageUrl?: string;
  isAvailable: boolean;
  hotel: {
    id: string;
    name: string;
    city: string;
    address: string;
    rating: number;
  };
}

export default function RoomDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [infoTab, setInfoTab] = useState<'utama' | 'mandi' | 'kebijakan'>('utama');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(2);
  const [specialRequest, setSpecialRequest] = useState('');
  const [otherRooms, setOtherRooms] = useState<RoomDetail[]>([]);
  const [copied, setCopied] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; percent: number } | null>(null);
  const [promoError, setPromoError] = useState('');
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'info' } | null>(null);

  const showToast = (text: string, type: 'success' | 'info' = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  const PROMO_CODES: Record<string, number> = {
    GRAND10: 10,
    VIP15: 15,
    WEEKEND20: 20,
  };

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setSlideIdx(0);
    apiFetch<RoomDetail>(`/rooms/${id}`)
      .then((data) => {
        setRoom(data);
        return apiFetch<RoomDetail[]>(`/rooms?hotelId=${data.hotel.id}`);
      })
      .then((all) => {
        setOtherRooms(all.filter((r) => r.id !== id).slice(0, 3));
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Gagal memuat detail kamar'),
      )
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl py-12 text-center text-sm text-slate-500">
        Memuat detail kamar...
      </div>
    );
  }

  if (!room) {
    return (
      <div className="mx-auto max-w-6xl py-12 text-center text-sm text-red-600">
        {error || 'Kamar tidak ditemukan'}
      </div>
    );
  }

  const bedPool = [
    'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1400',
    'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1400',
    'https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=1400',
    'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1400',
    'https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=1400',
    'https://images.unsplash.com/photo-1595576508898-0ad5c879a061?w=1400',
  ];
  const bathPool = [
    'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=1400',
    'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=1400',
    'https://images.unsplash.com/photo-1620626011761-996317b8d101?w=1400',
    'https://images.unsplash.com/photo-1507652313519-d4e9174996dd?w=1400',
    'https://images.unsplash.com/photo-1600566752355-35792bedcfea?w=1400',
    'https://images.unsplash.com/photo-1564540586988-aa4e53c3d799?w=1400',
  ];
  const tvPool = [
    'https://images.unsplash.com/photo-1593784991095-a205069470b6?w=1400',
    'https://images.unsplash.com/photo-1591088398332-8a7791972843?w=1400',
    'https://images.unsplash.com/photo-1590490359683-658d3d23f972?w=1400',
    'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?w=1400',
    'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1400',
    'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1400',
  ];

  const mainBase = (room.imageUrl ?? '').split('?')[0];
  const pickUnique = (pool: string[], offset: number) => {
    const filtered = pool.filter((u) => u.split('?')[0] !== mainBase);
    const list = filtered.length > 0 ? filtered : pool;
    return list[offset % list.length];
  };

  const seedNum = Number.parseInt(room.roomNumber.replace(/\D/g, ''), 10) || 1;
  const typePhotos = {
    bed: pickUnique(bedPool, seedNum),
    bath: pickUnique(bathPool, seedNum + 1),
    tv: pickUnique(tvPool, seedNum + 2),
  };

  const slides = [
    {
      src:
        room.imageUrl ??
        'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1400',
      label: 'Kamar',
      title: `Kamar ${room.roomNumber} (${room.type})`,
      desc: room.description ?? 'Ruang nyaman dengan pencahayaan alami dan pemandangan kota.',
    },
    {
      src: typePhotos.bed,
      label: 'Bed',
      title: `Tempat Tidur ${room.type}`,
      desc: 'Kasur ortopedi empuk dengan seprai katun berkualitas tinggi.',
    },
    {
      src: typePhotos.bath,
      label: 'Kamar Mandi',
      title: `Kamar Mandi ${room.type}`,
      desc: 'Dilengkapi shower air hangat, perlengkapan mandi, dan handuk bersih.',
    },
    {
      src: typePhotos.tv,
      label: 'TV & Lounge',
      title: 'Smart TV & Ruang Santai',
      desc: 'Nikmati Netflix, YouTube, dan Wi-Fi Fiber 100 Mbps.',
    },
  ];

  const currentSlide = slides[slideIdx];
  const nights =
    checkIn && checkOut && checkOut > checkIn
      ? Math.ceil(
          (new Date(checkOut).getTime() - new Date(checkIn).getTime()) /
            (1000 * 60 * 60 * 24),
        )
      : 1;
  const extraGuestFeePerNight = guests > 1 ? (guests - 1) * 150000 : 0;
  const totalRoomPrice = nights * room.pricePerNight;
  const totalExtraGuestFee = nights * extraGuestFeePerNight;
  const totalPrice = totalRoomPrice + totalExtraGuestFee;
  const discountAmount = appliedPromo
    ? Math.round((totalPrice * appliedPromo.percent) / 100)
    : 0;
  const finalTotalPrice = Math.max(0, totalPrice - discountAmount);

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    setPromoError('');
    if (!code) return;
    const pct = PROMO_CODES[code];
    if (!pct) {
      setPromoError('Kode promo tidak valid. Coba GRAND10, VIP15, atau WEEKEND20.');
      return;
    }
    setAppliedPromo({ code, percent: pct });
    showToast(`Promo ${code} (-${pct}%) berhasil diterapkan!`);
  };

  const handleBook = async () => {
    setMessage('');
    setError('');
    if (!localStorage.getItem('token')) {
      navigate('/login');
      return;
    }
    if (!checkIn || !checkOut) {
      setError('Pilih tanggal Check-in dan Check-out terlebih dahulu.');
      return;
    }
    setBookingLoading(true);
    try {
      await apiFetch('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          roomId: room.id,
          checkIn,
          checkOut,
          ...(appliedPromo ? { promoCode: appliedPromo.code } : {}),
        }),
      });
      setMessage('Booking berhasil dibuat! Silakan cek halaman Booking Saya untuk pembayaran.');
      showToast('Reservasi berhasil dibuat!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat booking');
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            ← Kembali ke Daftar Kamar
          </Link>
          <div className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-slate-500 ml-3">
            <span>{room.hotel.name}</span>
            <span>•</span>
            <span>{room.hotel.city}</span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Kamar {room.roomNumber} — {room.type}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            {copied ? '✓ Link Disalin!' : '🔗 Bagikan'}
          </button>
          <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-700">
            ★ {room.hotel.rating.toFixed(1)} • Luar Biasa
          </span>
          <span className="rounded-full bg-slate-900 px-3.5 py-1 text-xs font-semibold text-white">
            {room.type}
          </span>
        </div>
      </div>

      {/* Bento Gallery + Slider */}
      <div className="grid gap-3 md:grid-cols-12">
        <div className="md:col-span-8 relative h-80 sm:h-[420px] overflow-hidden rounded-3xl bg-slate-900 shadow-lg">
          <img
            src={currentSlide.src}
            alt={currentSlide.title}
            onClick={() => setLightboxOpen(true)}
            className="h-full w-full object-cover transition duration-500 cursor-zoom-in"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/20" />

          {/* Category Pills */}
          <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1 rounded-full bg-slate-950/60 p-1 backdrop-blur-md">
              {slides.map((s, i) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setSlideIdx(i)}
                  className={
                    slideIdx === i
                      ? 'rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-slate-900'
                      : 'rounded-full px-3 py-1 text-[11px] font-medium text-white/85 hover:text-white'
                  }
                >
                  {s.label}
                </button>
              ))}
            </div>
            <span className="rounded-full bg-slate-950/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
              {slideIdx + 1} / {slides.length}
            </span>
          </div>

          {/* Arrows */}
          <button
            type="button"
            onClick={() =>
              setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)
            }
            className="absolute left-4 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg hover:bg-white transition text-lg font-bold"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
            className="absolute right-4 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg hover:bg-white transition text-lg font-bold"
          >
            ›
          </button>

          {/* Caption */}
          <div className="absolute bottom-5 left-6 right-6 text-white">
            <div className="text-lg font-bold">{currentSlide.title}</div>
            <div className="text-xs text-slate-200">{currentSlide.desc}</div>
          </div>
        </div>

        {/* Side Stacked Thumbnails */}
        <div className="hidden md:grid md:col-span-4 grid-rows-2 gap-3 h-[420px]">
          <button
            type="button"
            onClick={() => setSlideIdx(2)}
            className="card-3d group relative overflow-hidden rounded-3xl bg-slate-200 shadow-sm text-left"
          >
            <img
              src={slides[2].src}
              alt="Kamar Mandi"
              className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
            <span className="absolute bottom-3 left-4 text-xs font-semibold text-white">
              🛁 Kamar Mandi & Bathtub
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSlideIdx(3)}
            className="card-3d group relative overflow-hidden rounded-3xl bg-slate-200 shadow-sm text-left"
          >
            <img
              src={slides[3].src}
              alt="Smart TV"
              className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
            <span className="absolute bottom-3 left-4 text-xs font-semibold text-white">
              📺 Smart TV 55" & Lounge
            </span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="card-3d rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-sm hover:border-indigo-200">
              <div className="text-lg">📐</div>
              <div className="mt-1 text-xs font-bold text-slate-900">42 m²</div>
              <div className="text-[11px] text-slate-500">Luas Kamar</div>
            </div>
            <div className="card-3d rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-sm hover:border-indigo-200">
              <div className="text-lg">🛏️</div>
              <div className="mt-1 text-xs font-bold text-slate-900">King Bed</div>
              <div className="text-[11px] text-slate-500">Kasur Ortopedi</div>
            </div>
            <div className="card-3d rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-sm hover:border-indigo-200">
              <div className="text-lg">👥</div>
              <div className="mt-1 text-xs font-bold text-slate-900">
                Maks. {room.capacity}
              </div>
              <div className="text-[11px] text-slate-500">Kapasitas</div>
            </div>
            <div className="card-3d rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-sm hover:border-indigo-200">
              <div className="text-lg">🌆</div>
              <div className="mt-1 text-xs font-bold text-slate-900">City View</div>
              <div className="text-[11px] text-slate-500">Balkon</div>
            </div>
          </div>

          {/* Tabbed Facilities */}
          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5 bg-slate-50/50">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Fasilitas & Kebijakan
                </h2>
                <p className="text-[11px] text-slate-500">
                  Semua kenyamanan yang tersedia di kamar ini
                </p>
              </div>
              <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 text-xs font-semibold">
                {(['utama', 'mandi', 'kebijakan'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setInfoTab(t)}
                    className={
                      infoTab === t
                        ? 'rounded-full bg-slate-900 px-4 py-1.5 text-white transition'
                        : 'rounded-full px-4 py-1.5 text-slate-600 hover:text-slate-900 transition'
                    }
                  >
                    {t === 'utama'
                      ? 'Fasilitas Utama'
                      : t === 'mandi'
                        ? 'Kamar Mandi'
                        : 'Kebijakan'}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6">
              {infoTab === 'utama' && (
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-indigo-200 hover:bg-indigo-50/30 transition">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                      🛏️
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Kasur King Size
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Ortopedi premium & bantal bulu angsa
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-indigo-200 hover:bg-indigo-50/30 transition">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                      📺
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Smart TV 55"
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Netflix, YouTube & Disney+ siap pakai
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-indigo-200 hover:bg-indigo-50/30 transition">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                      📶
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Wi-Fi Fiber 100 Mbps
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Koneksi cepat & stabil di seluruh kamar
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-indigo-200 hover:bg-indigo-50/30 transition">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                      ☕
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Coffee Maker & Minibar
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Gratis isi ulang setiap hari
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-indigo-200 hover:bg-indigo-50/30 transition">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                      ❄️
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        AC Inverter & Balkon
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Balkon pribadi menghadap skyline kota
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-indigo-200 hover:bg-indigo-50/30 transition">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                      🥐
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Sarapan Gratis
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Buffet pagi untuk 2 orang tamu
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {infoTab === 'mandi' && (
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                      🛁
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Bathtub Marmer
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Desain elegan dengan garam mandi
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                      🚿
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Rain Shower
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Air panas & dingin bertekanan stabil
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                      🧴
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Amenities Organik
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Sabun, sampo & lotion ramah lingkungan
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                      💨
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Hair Dryer & Jubah
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Jubah mandi katun & handuk lembut
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {infoTab === 'kebijakan' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-xs">
                    <span className="font-semibold text-slate-700">
                      🕒 Waktu Check-in
                    </span>
                    <span className="font-bold text-slate-900">
                      Mulai 14:00 WIB
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-xs">
                    <span className="font-semibold text-slate-700">
                      🕛 Waktu Check-out
                    </span>
                    <span className="font-bold text-slate-900">
                      Maksimal 12:00 WIB
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-xs">
                    <span className="font-semibold text-emerald-800">
                      🛡️ Kebijakan Pembatalan
                    </span>
                    <span className="font-bold text-emerald-700">
                      Gratis sebelum hari check-in
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Futuristic Premium Booking Card */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl">
            <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600" />

            <div className="bg-gradient-to-br from-indigo-50/80 via-violet-50/50 to-white px-6 py-5 border-b border-indigo-100/70 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  Harga Terbaik
                </span>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold tracking-tight text-slate-900">
                    Rp {room.pricePerNight.toLocaleString('id-ID')}
                  </span>
                  <span className="text-xs font-medium text-slate-500">/ malam</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 px-3 py-1 text-xs font-semibold text-emerald-700 shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {room.isAvailable ? 'Tersedia' : 'Penuh'}
              </span>
            </div>

            <div className="p-6 space-y-4">
              {message && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-700">
                  {message}
                </div>
              )}
              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 focus-within:border-indigo-500 focus-within:bg-white transition">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Check-in
                  </label>
                  <input
                    type="date"
                    min={today}
                    value={checkIn}
                    onChange={(e) => {
                      setCheckIn(e.target.value);
                      if (checkOut && e.target.value >= checkOut) setCheckOut('');
                    }}
                    className="mt-1 w-full bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
                  />
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 focus-within:border-indigo-500 focus-within:bg-white transition">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Check-out
                  </label>
                  <input
                    type="date"
                    min={checkIn || today}
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="mt-1 w-full bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-800">Jumlah Tamu</div>
                  <div className="text-[11px] text-slate-400">
                    Maksimal {room.capacity} tamu
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setGuests((g) => Math.max(1, g - 1))}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-100"
                  >
                    −
                  </button>
                  <span className="w-4 text-center font-bold text-slate-900">
                    {guests}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setGuests((g) => Math.min(room.capacity, g + 1))
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-100"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 focus-within:border-indigo-500 focus-within:bg-white transition">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Catatan Khusus (Opsional)
                </label>
                <input
                  type="text"
                  value={specialRequest}
                  onChange={(e) => setSpecialRequest(e.target.value)}
                  placeholder="Mis. Lantai atas, bantal tambahan, non-smoking..."
                  className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
                />
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 space-y-2.5 text-xs border border-slate-100">
                <div className="flex justify-between text-slate-600">
                  <span>
                    Rp {room.pricePerNight.toLocaleString('id-ID')} × {nights} malam
                  </span>
                  <span className="font-semibold text-slate-900">
                    Rp {totalRoomPrice.toLocaleString('id-ID')}
                  </span>
                </div>
                {guests > 1 && (
                  <div className="flex justify-between text-slate-600">
                    <span>
                      Tamu tambahan ({guests - 1} orang × {nights} malam)
                    </span>
                    <span className="font-semibold text-slate-900">
                      + Rp {totalExtraGuestFee.toLocaleString('id-ID')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Sarapan & Pajak</span>
                  <span className="font-semibold text-emerald-600">Termasuk</span>
                </div>

                {/* Promo Code Input */}
                <div className="pt-1">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Kode promo (cth: GRAND10)"
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 uppercase placeholder:normal-case focus:border-indigo-500 focus:outline-none"
                    />
                    {appliedPromo ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoInput('');
                          setPromoError('');
                        }}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-medium text-rose-600 hover:bg-rose-100 transition"
                      >
                        Hapus
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        className="rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 transition"
                      >
                        Pakai
                      </button>
                    )}
                  </div>
                  {promoError && (
                    <p className="mt-1 text-[11px] text-rose-600">{promoError}</p>
                  )}
                  {appliedPromo && (
                    <div className="mt-1.5 flex justify-between text-emerald-600 font-medium">
                      <span>Diskon {appliedPromo.code} ({appliedPromo.percent}%)</span>
                      <span>- Rp {discountAmount.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                </div>

                <div className="border-t border-dashed border-slate-200 pt-2.5 flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    Total Estimasi
                  </span>
                  <span className="text-lg font-extrabold text-indigo-600">
                    Rp {finalTotalPrice.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleBook}
                disabled={!room.isAvailable || bookingLoading}
                className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:opacity-95 disabled:opacity-50 transition"
              >
                {bookingLoading ? 'Memproses...' : 'Pesan Kamar Ini →'}
              </button>

              <div className="flex items-center justify-center gap-4 text-[11px] text-slate-400">
                <span>✓ Konfirmasi Instan</span>
                <span>•</span>
                <span>✓ Bebas Biaya Tersembunyi</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Rekomendasi Kamar Lainnya */}
      {otherRooms.length > 0 && (
        <section className="border-t border-slate-200 pt-8 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Rekomendasi Kamar Lainnya
            </h2>
            <p className="text-xs text-slate-500">
              Pilihan kamar lain di {room.hotel.name}
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            {otherRooms.map((r) => (
              <Link
                key={r.id}
                to={`/rooms/${r.id}`}
                className="card-3d group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-indigo-300"
              >
                <div className="relative h-40 overflow-hidden bg-slate-200">
                  {r.imageUrl && (
                    <img
                      src={r.imageUrl}
                      alt={`Kamar ${r.roomNumber}`}
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  )}
                  <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {r.type}
                  </span>
                </div>
                <div className="p-4 flex items-center justify-between">
                  <div>
                    <div className="font-medium text-sm text-slate-700">
                      Kamar {r.roomNumber}
                    </div>
                    <div className="text-xs text-slate-500">
                      Maks. {r.capacity} orang
                    </div>
                  </div>
                  <div className="text-sm font-medium text-indigo-600">
                    Rp {r.pricePerNight.toLocaleString('id-ID')}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      {/* Lightbox Preview */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-xl text-white hover:bg-white/20"
          >
            &times;
          </button>
          <button
            type="button"
            onClick={() =>
              setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)
            }
            className="absolute left-5 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25"
          >
            ‹
          </button>
          <img
            src={currentSlide.src}
            alt={currentSlide.title}
            className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
          />
          <button
            type="button"
            onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
            className="absolute right-5 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25"
          >
            ›
          </button>
        </div>
      )}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl border border-indigo-200 bg-white px-4 py-3 text-xs font-medium text-slate-800 shadow-xl">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            ✓
          </span>
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
