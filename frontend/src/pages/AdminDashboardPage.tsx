import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

interface Hotel {
  id: string;
  name: string;
  description?: string;
  address: string;
  city: string;
  rating: number;
  imageUrl?: string;
}

interface GuestUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: string;
  createdAt: string;
  _count: { bookings: number };
}

interface Room {
  id: string;
  roomNumber: string;
  type: string;
  pricePerNight: number;
  capacity?: number;
  description?: string;
  imageUrl?: string;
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
  room: { roomNumber: string; type: string; hotel: { name: string } };
}

interface Review {
  id: string;
  rating: number;
  comment: string;
  user: { fullName: string };
}

type AdminTab = 'overview' | 'guests' | 'rooms' | 'bookings' | 'reviews';

const PAGE_SIZE = 7;

function formatDateShort(value: string) {
  return new Date(value).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function calcNights(checkIn: string, checkOut: string) {
  return Math.max(
    1,
    Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000),
  );
}

function formatCompactRp(value: number) {
  if (value >= 1_000_000) {
    const jt = value / 1_000_000;
    return `Rp ${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1).replace('.', ',')} jt`;
  }
  return `Rp ${value.toLocaleString('id-ID')}`;
}

function getBookingStatusStyle(status: string) {
  if (status === 'CONFIRMED') {
    return {
      label: 'Lunas',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    };
  }
  if (status === 'PENDING') {
    return {
      label: 'Menunggu',
      cls: 'bg-amber-50 text-amber-700 border-amber-200/70',
    };
  }
  return {
    label: 'Dibatalkan',
    cls: 'bg-rose-50 text-rose-700 border-rose-200/70',
  };
}

type OutlineTone = 'emerald' | 'amber' | 'sky' | 'bronze' | 'rose';

const KPI_TONES: Record<OutlineTone, { border: string; icon: string }> = {
  emerald: {
    border: 'border-[1.5px] border-emerald-500/75 shadow-[0_2px_10px_rgba(16,185,129,0.07)]',
    icon: 'text-emerald-700',
  },
  amber: {
    border: 'border-[1.5px] border-amber-500/80 shadow-[0_2px_10px_rgba(245,158,11,0.08)]',
    icon: 'text-amber-700',
  },
  sky: {
    border: 'border-[1.5px] border-sky-500/75 shadow-[0_2px_10px_rgba(14,165,233,0.07)]',
    icon: 'text-sky-700',
  },
  bronze: {
    border: 'border-[1.5px] border-[#C49354] shadow-[0_2px_10px_rgba(182,141,84,0.09)]',
    icon: 'text-[#9C7240]',
  },
  rose: {
    border: 'border-[1.5px] border-rose-400/85 shadow-[0_2px_10px_rgba(244,63,94,0.07)]',
    icon: 'text-rose-600',
  },
};

function KpiCard({
  title,
  value,
  hint,
  hintHighlight = false,
  outlineTone = 'bronze',
  icon,
}: {
  title: string;
  value: string | number;
  hint: string;
  hintHighlight?: boolean;
  outlineTone?: OutlineTone;
  icon: React.ReactNode;
}) {
  const tone = KPI_TONES[outlineTone];
  return (
    <div
      className={`rounded-2xl bg-white px-4 py-3.5 flex flex-col justify-between min-h-[94px] transition ${tone.border}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[#78716C]">{title}</span>
        <span className={tone.icon}>{icon}</span>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-medium tracking-tight text-[#1F1915]">{value}</span>
        <span
          className={`text-[11px] truncate ${
            hintHighlight ? 'text-emerald-700' : 'text-[#78716C]'
          }`}
        >
          {hint}
        </span>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [overviewChartMetric, setOverviewChartMetric] = useState<'occupancy' | 'revenue'>(
    'occupancy',
  );
  const [overviewAgendaTab, setOverviewAgendaTab] = useState<'upcoming' | 'confirmed'>('upcoming');

  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [guests, setGuests] = useState<GuestUser[]>([]);

  const [search, setSearch] = useState('');
  const [guestSegmentFilter, setGuestSegmentFilter] = useState<
    'ALL' | 'ACTIVE' | 'VIP' | 'NEW' | 'ADMIN'
  >('ALL');
  const [guestPage, setGuestPage] = useState(1);
  const [inspectedGuestId, setInspectedGuestId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'profil' | 'statistik' | 'riwayat'>('profil');
  const [copiedEmail, setCopiedEmail] = useState(false);

  const [roomTypeFilter, setRoomTypeFilter] = useState('ALL');
  const [inspectedRoomId, setInspectedRoomId] = useState<string | null>(null);

  const [bookingFilter, setBookingFilter] = useState('ALL');
  const [bookingPage, setBookingPage] = useState(1);
  const [inspectedBookingId, setInspectedBookingId] = useState<string | null>(null);

  const [selectedGuestModal, setSelectedGuestModal] = useState<GuestUser | null>(null);
  const [error, setError] = useState('');

  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [rHotelId, setRHotelId] = useState('');
  const [rNumber, setRNumber] = useState('');
  const [rType, setRType] = useState('STANDARD');
  const [rPrice, setRPrice] = useState('');

  const loadData = async () => {
    setError('');
    try {
      const [hData, rData, bData, revData, gData] = await Promise.all([
        apiFetch<Hotel[]>('/hotels'),
        apiFetch<Room[]>('/rooms'),
        apiFetch<Booking[]>('/bookings'),
        apiFetch<Review[]>('/reviews').catch(() => [] as Review[]),
        apiFetch<GuestUser[]>('/auth/users').catch(() => [] as GuestUser[]),
      ]);
      setHotels(hData);
      setRooms(rData);
      setBookings(bData);
      setReviews(revData);
      setGuests(gData);
      if (hData.length > 0 && !rHotelId) {
        setRHotelId(hData[0].id);
      }
      if (gData.length > 0 && !inspectedGuestId) {
        setInspectedGuestId(gData[0].id);
      }
      if (rData.length > 0 && !inspectedRoomId) {
        setInspectedRoomId(rData[0].id);
      }
      if (bData.length > 0 && !inspectedBookingId) {
        setInspectedBookingId(bData[0].id);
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
      if (inspectedRoomId === id) setInspectedRoomId(null);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kamar');
    }
  };

  const handleToggleRoomStatus = async (room: Room) => {
    try {
      await apiFetch(`/rooms/${room.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !room.isAvailable }),
      });
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status kamar');
    }
  };

  const handleSaveEditRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoom) return;
    try {
      await apiFetch(`/rooms/${editingRoom.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          roomNumber: editingRoom.roomNumber,
          type: editingRoom.type,
          pricePerNight: Number(editingRoom.pricePerNight),
          capacity: Number(editingRoom.capacity ?? 2),
          description: editingRoom.description ?? undefined,
          imageUrl: editingRoom.imageUrl || undefined,
          isAvailable: editingRoom.isAvailable,
        }),
      });
      setEditingRoom(null);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui kamar');
    }
  };

  const handleExportCsv = () => {
    const header = 'Tamu,Email,Kamar,Tipe,CheckIn,CheckOut,Total,Status\n';
    const rows = filteredBookings
      .map(
        (b) =>
          `"${b.user.fullName}","${b.user.email}","${b.room.roomNumber}","${b.room.type}","${b.checkIn.slice(0, 10)}","${b.checkOut.slice(0, 10)}",${b.totalPrice},"${b.status}"`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'laporan-booking.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCancelBooking = async (id: string) => {
    try {
      await apiFetch(`/bookings/${id}/cancel`, { method: 'PATCH' });
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membatalkan booking');
    }
  };

  const hotelName = hotels[0]?.name ?? 'Grand Nusantara';
  const hotelRating = hotels[0]?.rating?.toFixed(1) ?? '4.9';

  const availableRoomsCount = rooms.filter((r) => r.isAvailable).length;
  const availPct = rooms.length > 0 ? Math.round((availableRoomsCount / rooms.length) * 100) : 0;

  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const pendingCount = bookings.filter((b) => b.status === 'PENDING').length;
  const cancelledCount = bookings.filter((b) => b.status === 'CANCELLED').length;
  const totalRevenue = confirmedBookings.reduce((sum, b) => sum + b.totalPrice, 0);

  const q = search.trim().toLowerCase();

  const filteredRooms = rooms.filter(
    (r) =>
      (roomTypeFilter === 'ALL' || r.type === roomTypeFilter) &&
      (r.roomNumber.toLowerCase().includes(q) || r.type.toLowerCase().includes(q)),
  );

  const filteredBookings = bookings.filter(
    (b) =>
      (bookingFilter === 'ALL' || b.status === bookingFilter) &&
      (b.user.fullName.toLowerCase().includes(q) ||
        b.user.email.toLowerCase().includes(q) ||
        b.room.roomNumber.toLowerCase().includes(q)),
  );

  const filteredGuests = guests.filter((g) => {
    const matchSearch =
      g.fullName.toLowerCase().includes(q) ||
      g.email.toLowerCase().includes(q) ||
      (g.phone && g.phone.toLowerCase().includes(q));
    if (!matchSearch) return false;
    if (guestSegmentFilter === 'ACTIVE') return g._count.bookings > 0;
    if (guestSegmentFilter === 'VIP') return g._count.bookings >= 2;
    if (guestSegmentFilter === 'NEW') return g.role === 'GUEST' && g._count.bookings === 0;
    if (guestSegmentFilter === 'ADMIN') return g.role === 'ADMIN';
    return true;
  });

  const getGuestMeta = (g: GuestUser) => {
    const initials =
      g.fullName
        .trim()
        .split(/\s+/)
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'TM';
    const guestBookings = bookings.filter((b) => b.user.email === g.email);
    const confirmedGuestBookings = guestBookings.filter((b) => b.status === 'CONFIRMED');
    const totalSpend = confirmedGuestBookings.reduce((sum, b) => sum + b.totalPrice, 0);
    const totalNights = guestBookings.reduce(
      (sum, b) => sum + calcNights(b.checkIn, b.checkOut),
      0,
    );
    const joinDate = formatDateShort(g.createdAt);
    const lastBooking = guestBookings[0] ?? null;
    const code = `GNH-${g.id.slice(-4).toUpperCase()}`;

    let tier = {
      label: 'Member Baru',
      shortLabel: 'Member',
      pill: 'bg-[#F5F2EC] text-[#6E665E] border-[#E6DFD5]',
      isVip: false,
    };
    if (g.role === 'ADMIN') {
      tier = {
        label: 'Administrator',
        shortLabel: 'Admin',
        pill: 'bg-sky-50 text-sky-700 border-sky-200/70',
        isVip: false,
      };
    } else if (g._count.bookings >= 2) {
      tier = {
        label: 'VIP Platinum',
        shortLabel: 'VIP',
        pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
        isVip: true,
      };
    } else if (g._count.bookings === 1) {
      tier = {
        label: 'Reguler',
        shortLabel: 'Aktif',
        pill: 'bg-amber-50 text-amber-700 border-amber-200/70',
        isVip: false,
      };
    }

    return {
      initials,
      guestBookings,
      confirmedGuestBookings,
      totalSpend,
      totalNights,
      joinDate,
      lastBooking,
      code,
      tier,
    };
  };

  const todayFormatted = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const tabMeta: Record<AdminTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Ringkasan Operasional',
      subtitle: `${todayFormatted} • Kesiapan kamar ${availPct}% (${availableRoomsCount} dari ${rooms.length} kamar tersedia)`,
    },
    guests: {
      title: 'Data Tamu',
      subtitle: `${todayFormatted} • ${guests.length} akun terdaftar (${guests.filter((g) => g._count.bookings > 0).length} pernah reservasi)`,
    },
    rooms: {
      title: 'Kelola Kamar',
      subtitle: `${todayFormatted} • ${availableRoomsCount} tersedia & ${rooms.length - availableRoomsCount} maintenance`,
    },
    bookings: {
      title: 'Semua Booking',
      subtitle: `${todayFormatted} • ${confirmedBookings.length} lunas & ${pendingCount} menunggu pembayaran`,
    },
    reviews: {
      title: 'Ulasan Tamu',
      subtitle: `${todayFormatted} • Rating rata-rata ${hotelRating} dari ${reviews.length} ulasan masuk`,
    },
  };

  const navItems: {
    id: AdminTab;
    label: string;
    badge?: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'overview',
      label: 'Ringkasan',
      icon: (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      id: 'guests',
      label: 'Data Tamu',
      badge: guests.length,
      icon: (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
        </svg>
      ),
    },
    {
      id: 'rooms',
      label: 'Kelola Kamar',
      badge: rooms.length,
      icon: (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <path d="M3 7v11m0-4h18m0 4v-8a2 2 0 00-2-2H5a2 2 0 00-2 2m4-3h2m4 0h2" />
        </svg>
      ),
    },
    {
      id: 'bookings',
      label: 'Semua Booking',
      badge: bookings.length,
      icon: (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      ),
    },
    {
      id: 'reviews',
      label: 'Ulasan Tamu',
      badge: reviews.length,
      icon: (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F6F4EF] text-[#1F1915]">
      {/* Architectural Warm Linen Sidebar */}
      <aside
        className={`${
          collapsed ? 'w-20' : 'w-60'
        } h-full shrink-0 border-r border-[#E8E2D9] bg-[#F6F4EF] flex flex-col justify-between p-4 transition-all duration-300 overflow-y-auto`}
      >
        <div>
          {/* Top Brand Identity */}
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#EAE4DA]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#241B15] text-white shadow-2xs">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9v.01M9 12v.01M9 15v.01M9 18v.01" />
                </svg>
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#1F1915] truncate">{hotelName}</div>
                  <div className="text-[11px] text-[#8B8278] truncate">Admin Front Office</div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              title="Perkecil / Perbesar Sidebar"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E5DFD6] bg-white text-xs text-[#6E665E] hover:text-[#1F1915] transition"
            >
              {collapsed ? '›' : '‹'}
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="mt-5 space-y-1 text-xs">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  title={item.label}
                  className={
                    active
                      ? 'flex w-full items-center justify-between rounded-xl bg-[#241B15] px-3 py-2.5 font-medium text-white shadow-2xs transition'
                      : 'flex w-full items-center justify-between rounded-xl px-3 py-2.5 font-normal text-[#574F47] hover:bg-[#ECE7DF] hover:text-[#1F1915] transition'
                  }
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && typeof item.badge === 'number' && (
                    <span
                      className={
                        active
                          ? 'rounded-full bg-[#F7F3EC] px-2 py-0.5 text-[10px] font-medium text-[#241B15]'
                          : 'rounded-full bg-[#EBE6DD] px-2 py-0.5 text-[10px] text-[#6E665E]'
                      }
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              title="Lihat Situs Tamu"
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 font-normal text-[#574F47] hover:bg-[#ECE7DF] hover:text-[#1F1915] transition mt-2"
            >
              <span className="flex items-center gap-2.5">
                <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                  <path d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
                {!collapsed && <span>Lihat Situs Tamu</span>}
              </span>
            </a>
          </nav>
        </div>

        {/* Bottom Admin User Card */}
        <div className="pt-4">
          <div className="flex items-center justify-between rounded-2xl border-[1.5px] border-[#C9A26D] bg-white p-2.5 text-xs shadow-[0_2px_8px_rgba(156,120,83,0.08)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFEAE2] text-[11px] font-medium text-[#241B15]">
                AH
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="font-medium text-[#1F1915] truncate">Admin Hotel</div>
                  <div className="text-[10px] text-[#8B8278] truncate">Front Office Lead</div>
                </div>
              )}
            </div>
            {!collapsed && (
              <button
                type="button"
                title="Keluar"
                onClick={() => {
                  localStorage.removeItem('token');
                  localStorage.removeItem('user');
                  window.location.href = '/login';
                }}
                className="rounded-lg p-1.5 text-[#8B8278] hover:bg-[#F5F2EC] hover:text-[#241B15] transition"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                  <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Surface */}
      <div className="flex-1 h-full flex flex-col bg-[#FCFBF9] min-w-0 overflow-hidden">
        {/* Unified Top Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAE4DA] bg-white px-7 py-5">
          <div>
            <h1 className="text-[22px] font-medium tracking-tight text-[#1F1915]">
              {tabMeta[tab].title}
            </h1>
            <p className="mt-0.5 text-xs text-[#78716C]">{tabMeta[tab].subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-64">
              <svg
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#968E85]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setGuestPage(1);
                  setBookingPage(1);
                }}
                placeholder="Cari nama tamu, kamar, email..."
                className="w-full rounded-xl border border-[#E5DFD6] bg-white pl-9 pr-3 py-2 text-xs text-[#1F1915] placeholder:text-[#968E85] focus:border-[#241B15] focus:outline-none transition"
              />
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DFD6] bg-white px-3.5 py-2 text-xs font-medium text-[#1F1915] hover:bg-[#FAF8F4] transition"
            >
              <svg className="h-3.5 w-3.5 text-[#6E665E]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
              Ekspor Data
            </button>

            <button
              type="button"
              onClick={() => setShowRoomModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#241B15] px-4 py-2 text-xs font-medium text-white hover:bg-[#382B22] transition shadow-2xs"
            >
              + Tambah Kamar
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-auto px-7 py-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 flex items-center justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError('')}
                className="text-rose-500 hover:text-rose-800"
              >
                &times;
              </button>
            </div>
          )}

          {/* ==================== TAB: OVERVIEW ==================== */}
          {tab === 'overview' && (() => {
            const maintenanceCount = rooms.length - availableRoomsCount;
            const avgAdr =
              rooms.length > 0
                ? Math.round(rooms.reduce((sum, r) => sum + r.pricePerNight, 0) / rooms.length)
                : 0;

            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const todayEnd = new Date(today);
            todayEnd.setHours(23, 59, 59, 999);

            const occupiedTodayCount = bookings.filter((b) => {
              if (b.status === 'CANCELLED') return false;
              const ci = new Date(b.checkIn);
              const co = new Date(b.checkOut);
              return ci <= todayEnd && co > today;
            }).length;
            const occTodayPct =
              rooms.length > 0 ? Math.min(100, Math.round((occupiedTodayCount / rooms.length) * 100)) : 0;

            const days = Array.from({ length: 7 }, (_, i) => {
              const d = new Date(today);
              d.setDate(today.getDate() - (6 - i));
              const dStart = new Date(d);
              dStart.setHours(0, 0, 0, 0);
              const dEnd = new Date(d);
              dEnd.setHours(23, 59, 59, 999);

              const activeOnDay = bookings.filter((b) => {
                if (b.status === 'CANCELLED') return false;
                const ci = new Date(b.checkIn);
                const co = new Date(b.checkOut);
                return ci <= dEnd && co > dStart;
              });

              const occPct =
                rooms.length > 0
                  ? Math.min(100, Math.round((activeOnDay.length / rooms.length) * 100))
                  : 0;
              const dailyRev = activeOnDay.reduce(
                (sum, b) => sum + Math.round(b.totalPrice / calcNights(b.checkIn, b.checkOut)),
                0,
              );

              const dayName = d.toLocaleDateString('id-ID', { weekday: 'short' }).replace('.', '');
              const dd = String(d.getDate()).padStart(2, '0');
              return {
                label: `${dayName} ${dd}`,
                occPct,
                dailyRev,
                isToday: i === 6,
              };
            });

            const maxDailyRev = Math.max(1, ...days.map((d) => d.dailyRev));
            const avg7DayOcc = Math.round(
              days.reduce((sum, d) => sum + d.occPct, 0) / days.length,
            );
            const peakDay = days.reduce(
              (best, d) => (d.occPct > best.occPct ? d : best),
              days[0],
            );

            const roomStatusBars = [
              {
                label: 'Siap Huni (Vacant Ready)',
                count: availableRoomsCount,
                pct: availPct,
                barColor: 'bg-[#23744D]',
              },
              {
                label: 'Terisi (Occupied Hari Ini)',
                count: occupiedTodayCount,
                pct: occTodayPct,
                barColor: 'bg-[#241B15]',
              },
              {
                label: 'Menunggu Pembayaran',
                count: pendingCount,
                pct: bookings.length > 0 ? Math.round((pendingCount / bookings.length) * 100) : 0,
                barColor: 'bg-[#C49245]',
              },
              {
                label: 'Perawatan (Maintenance)',
                count: maintenanceCount,
                pct: rooms.length > 0 ? Math.round((maintenanceCount / rooms.length) * 100) : 0,
                barColor: 'bg-[#8B8278]',
              },
            ];

            const activeAgendaBookings = bookings.filter((b) => b.status !== 'CANCELLED');
            const confirmedAgendaBookings = bookings.filter((b) => b.status === 'CONFIRMED');
            const agendaList =
              overviewAgendaTab === 'upcoming'
                ? activeAgendaBookings.slice(0, 3)
                : confirmedAgendaBookings.slice(0, 3);

            const priorityItems = [
              ...bookings
                .filter((b) => b.status === 'PENDING')
                .slice(0, 2)
                .map((b) => ({
                  id: `bk-${b.id}`,
                  title: `Menunggu Bayar • Kamar ${b.room.roomNumber}`,
                  subtitle: `${b.user.fullName} • ${formatCompactRp(b.totalPrice)}`,
                  pillLabel: 'Menunggu',
                  pillCls: 'bg-[#FBF1DF] text-[#9A6B26]',
                  onClick: () => {
                    setInspectedBookingId(b.id);
                    setTab('bookings');
                  },
                })),
              ...guests
                .filter((g) => g._count.bookings >= 2)
                .slice(0, 1)
                .map((g) => ({
                  id: `vip-${g.id}`,
                  title: `Tamu VIP • ${g.fullName}`,
                  subtitle: `${g._count.bookings} reservasi tercatat • ${g.email}`,
                  pillLabel: 'VIP Aktif',
                  pillCls: 'bg-[#EBF6FB] text-[#286B8A]',
                  onClick: () => {
                    setInspectedGuestId(g.id);
                    setTab('guests');
                  },
                })),
              ...reviews.slice(0, 2).map((rev) => ({
                id: `rev-${rev.id}`,
                title: `Ulasan Tamu • ★ ${rev.rating}.0`,
                subtitle: `${rev.user.fullName} — "${rev.comment.slice(0, 42)}${rev.comment.length > 42 ? '…' : ''}"`,
                pillLabel: 'Terverifikasi',
                pillCls: 'bg-[#EAF7F0] text-[#23744D]',
                onClick: () => setTab('reviews'),
              })),
            ].slice(0, 3);

            return (
              <div className="space-y-5">
                {/* 4 Executive KPI Cards */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <KpiCard
                    title="Okupansi Hari Ini"
                    value={`${occTodayPct}%`}
                    hint={`${occupiedTodayCount} terisi / ${rooms.length} kamar`}
                    hintHighlight
                    outlineTone="amber"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M3 7v11m0-4h18m0 4v-8a2 2 0 00-2-2H5a2 2 0 00-2 2m4-3h2m4 0h2" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Total Pendapatan"
                    value={formatCompactRp(totalRevenue)}
                    hint={`${confirmedBookings.length} booking lunas`}
                    hintHighlight
                    outlineTone="emerald"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <rect x="2" y="5" width="20" height="14" rx="2" />
                        <path d="M2 10h20" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Lunas / Menunggu"
                    value={`${confirmedBookings.length} / ${pendingCount}`}
                    hint={`${pendingCount} menunggu bayar`}
                    outlineTone="sky"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Rata-rata Tarif (ADR)"
                    value={formatCompactRp(avgAdr)}
                    hint={`★ ${hotelRating} • ${reviews.length} ulasan`}
                    outlineTone="bronze"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M3 17l6-6 4 4 8-8M17 7h4v4" />
                      </svg>
                    }
                  />
                </div>

                {/* Middle Split: 7-Day Bar Chart (8 cols) + Status Kamar Progress Bars (4 cols) */}
                <div className="grid gap-5 lg:grid-cols-12 items-stretch">
                  <div className="lg:col-span-8 rounded-2xl border-[1.5px] border-[#C9A26D] bg-white p-5 shadow-[0_1px_2px_rgba(36,27,21,0.03)] flex flex-col justify-between">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-medium text-[#1F1915]">
                          Tren {overviewChartMetric === 'occupancy' ? 'Okupansi' : 'Pendapatan'} 7 Hari Terakhir
                        </h2>
                        <p className="mt-0.5 text-[11px] text-[#8B8278]">
                          Rata-rata 7 hari {avg7DayOcc}% • Puncak {peakDay.occPct}% pada {peakDay.label}
                        </p>
                      </div>

                      <div className="flex gap-1 rounded-xl border border-[#E8E2D9] bg-[#FAF8F4] p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setOverviewChartMetric('occupancy')}
                          className={
                            overviewChartMetric === 'occupancy'
                              ? 'rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] shadow-2xs transition'
                              : 'rounded-lg px-3 py-1 text-[#6E665E] hover:text-[#1F1915] transition'
                          }
                        >
                          Okupansi (%)
                        </button>
                        <button
                          type="button"
                          onClick={() => setOverviewChartMetric('revenue')}
                          className={
                            overviewChartMetric === 'revenue'
                              ? 'rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] shadow-2xs transition'
                              : 'rounded-lg px-3 py-1 text-[#6E665E] hover:text-[#1F1915] transition'
                          }
                        >
                          Pendapatan
                        </button>
                      </div>
                    </div>

                    {/* 7 Vertical Column Bars */}
                    <div className="mt-6 grid grid-cols-7 gap-3 items-end">
                      {days.map((d) => {
                        const heightPct =
                          overviewChartMetric === 'occupancy'
                            ? d.occPct
                            : Math.round((d.dailyRev / maxDailyRev) * 100);
                        const valueLabel =
                          overviewChartMetric === 'occupancy'
                            ? `${d.occPct}%`
                            : d.dailyRev > 0
                              ? formatCompactRp(d.dailyRev).replace('Rp ', '')
                              : '0';

                        return (
                          <div key={d.label} className="flex flex-col items-center gap-2">
                            <span
                              className={`text-[11px] ${
                                d.isToday ? 'font-medium text-[#1F1915]' : 'text-[#8B8278]'
                              }`}
                            >
                              {valueLabel}
                            </span>
                            <div className="relative flex h-36 w-full max-w-[64px] items-end overflow-hidden rounded-xl bg-[#FAF6EE]">
                              <div
                                className={`w-full rounded-t-xl transition-all duration-300 ${
                                  d.isToday ? 'bg-[#241B15]' : 'bg-[#FCE2B4]'
                                }`}
                                style={{
                                  height: heightPct > 0 ? `${Math.max(14, heightPct)}%` : '6px',
                                }}
                              />
                            </div>
                            <span
                              className={`text-[11px] ${
                                d.isToday ? 'font-medium text-[#1F1915]' : 'text-[#78716C]'
                              }`}
                            >
                              {d.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right 4 Cols: Status Kamar Bars */}
                  <div className="lg:col-span-4 rounded-2xl border-[1.5px] border-[#C9A26D] bg-white p-5 shadow-[0_1px_2px_rgba(36,27,21,0.03)] flex flex-col justify-between space-y-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-medium text-[#1F1915]">
                          Status {rooms.length} Kamar
                        </h2>
                        <p className="mt-0.5 text-[11px] text-[#8B8278]">
                          Pembaruan langsung inventori kamar
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('rooms')}
                        title="Kelola Kamar"
                        className="text-[#8B8278] hover:text-[#1F1915] transition"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                          <path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4" />
                        </svg>
                      </button>
                    </div>

                    <div className="space-y-4">
                      {roomStatusBars.map((item) => (
                        <div key={item.label} className="space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#574F47]">{item.label}</span>
                            <span className="text-[#1F1915] font-medium">
                              {item.count}{' '}
                              <span className="font-normal text-[#8B8278]">({item.pct}%)</span>
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F0ECE5]">
                            <div
                              className={`h-full rounded-full ${item.barColor} transition-all duration-300`}
                              style={{
                                width: item.count > 0 ? `${Math.max(4, item.pct)}%` : '0%',
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-[#F2EEE7] pt-3 flex items-center justify-between text-[11px]">
                      <span className="text-[#8B8278]">
                        {availableRoomsCount} unit siap menerima tamu
                      </span>
                      <button
                        type="button"
                        onClick={() => setTab('rooms')}
                        className="font-medium text-[#1F1915] hover:underline"
                      >
                        Kelola Kamar →
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bottom Split: Agenda Tamu (7 cols) + Antrean Prioritas (5 cols) */}
                <div className="grid gap-5 lg:grid-cols-12 items-start">
                  {/* Left 7 Cols: Agenda Tamu */}
                  <div className="lg:col-span-7 rounded-2xl border-[1.5px] border-[#C9A26D] bg-white p-5 shadow-[0_1px_2px_rgba(36,27,21,0.03)] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-medium text-[#1F1915]">
                        Agenda Tamu & Reservasi
                      </h2>
                      <div className="flex gap-1 rounded-xl border border-[#E8E2D9] bg-[#FAF8F4] p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setOverviewAgendaTab('upcoming')}
                          className={
                            overviewAgendaTab === 'upcoming'
                              ? 'rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] shadow-2xs transition'
                              : 'rounded-lg px-3 py-1 text-[#6E665E] hover:text-[#1F1915] transition'
                          }
                        >
                          Aktif ({activeAgendaBookings.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setOverviewAgendaTab('confirmed')}
                          className={
                            overviewAgendaTab === 'confirmed'
                              ? 'rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] shadow-2xs transition'
                              : 'rounded-lg px-3 py-1 text-[#6E665E] hover:text-[#1F1915] transition'
                          }
                        >
                          Lunas ({confirmedAgendaBookings.length})
                        </button>
                      </div>
                    </div>

                    <div className="divide-y divide-[#F2EEE7]">
                      {agendaList.map((b, idx) => {
                        const nights = calcNights(b.checkIn, b.checkOut);
                        const matchingGuest = guests.find((g) => g.email === b.user.email);
                        const tierText =
                          matchingGuest && matchingGuest._count.bookings >= 2
                            ? 'VIP Member'
                            : b.status === 'CONFIRMED'
                              ? 'Lunas'
                              : 'Menunggu Bayar';

                        return (
                          <div
                            key={b.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFEAE2] text-xs font-medium text-[#241B15]">
                                {b.user.fullName
                                  .trim()
                                  .split(/\s+/)
                                  .map((n) => n[0])
                                  .join('')
                                  .slice(0, 2)
                                  .toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs">
                                  <span className="font-medium text-[#1F1915] truncate">
                                    {b.user.fullName}
                                  </span>
                                  <span className="text-[#9C7853]">• {tierText}</span>
                                </div>
                                <div className="text-[11px] text-[#8B8278] truncate">
                                  Kamar {b.room.roomNumber} ({b.room.type}) • {formatDateShort(b.checkIn)} •{' '}
                                  {nights} malam
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setInspectedBookingId(b.id);
                                setTab('bookings');
                              }}
                              className={
                                idx === 0
                                  ? 'rounded-xl bg-[#241B15] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#382B22] transition'
                                  : 'rounded-xl border border-[#E5DFD6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1F1915] hover:bg-[#FAF8F4] transition'
                              }
                            >
                              {idx === 0 && b.status === 'PENDING' ? 'Tindak Lanjut' : 'Lihat Detail'}
                            </button>
                          </div>
                        );
                      })}
                      {agendaList.length === 0 && (
                        <div className="py-8 text-center text-xs text-[#8B8278]">
                          Belum ada agenda reservasi pada kategori ini.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right 5 Cols: Antrean Prioritas & VIP */}
                  <div className="lg:col-span-5 rounded-2xl border-[1.5px] border-[#C9A26D] bg-white p-5 shadow-[0_1px_2px_rgba(36,27,21,0.03)] space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-medium text-[#1F1915]">
                          Antrean Prioritas & VIP
                        </h2>
                        <p className="mt-0.5 text-[11px] text-[#8B8278]">
                          {pendingCount} menunggu bayar • {reviews.length} ulasan masuk
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('guests')}
                        className="text-xs font-medium text-[#1F1915] hover:underline"
                      >
                        Semua Tamu
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {priorityItems.map((item) => (
                        <div
                          key={item.id}
                          onClick={item.onClick}
                          className="cursor-pointer flex items-center justify-between gap-3 rounded-xl border-[1.5px] border-[#D8BA8E] bg-[#FAF8F4] px-4 py-3 hover:border-[#9C7240] transition"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#1F1915] truncate">
                              {item.title}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#78716C] truncate">
                              {item.subtitle}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-medium ${item.pillCls}`}
                          >
                            {item.pillLabel}
                          </span>
                        </div>
                      ))}

                      {priorityItems.length === 0 && (
                        <div className="rounded-xl border-[1.5px] border-dashed border-[#D8BA8E] bg-[#FAF8F4] py-8 text-center text-xs text-[#8B8278]">
                          Semua reservasi dan antrean tamu telah tertangani.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB: GUESTS (REFERENCE MATCH) ==================== */}
          {tab === 'guests' && (() => {
            const activeGuestsCount = guests.filter((g) => g._count.bookings > 0).length;
            const vipGuestsCount = guests.filter((g) => g._count.bookings >= 2).length;
            const regularGuestsCount = guests.filter((g) => g._count.bookings === 1).length;
            const newGuestsCount = guests.filter(
              (g) => g.role === 'GUEST' && g._count.bookings === 0,
            ).length;

            const totalPages = Math.max(1, Math.ceil(filteredGuests.length / PAGE_SIZE));
            const safePage = Math.min(guestPage, totalPages);
            const startIdx = (safePage - 1) * PAGE_SIZE;
            const pagedGuests = filteredGuests.slice(startIdx, startIdx + PAGE_SIZE);

            const activeGuest =
              guests.find((g) => g.id === inspectedGuestId) ??
              pagedGuests[0] ??
              filteredGuests[0] ??
              null;
            const activeMeta = activeGuest ? getGuestMeta(activeGuest) : null;

            return (
              <div className="space-y-5">
                {/* 4 Executive KPI Cards */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <KpiCard
                    title="Tamu Terdaftar"
                    value={guests.length}
                    hint={`${activeGuestsCount} pernah menginap`}
                    hintHighlight
                    outlineTone="sky"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Tamu Aktif Pesan"
                    value={activeGuestsCount}
                    hint={`${regularGuestsCount} reguler • ${vipGuestsCount} VIP`}
                    outlineTone="emerald"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Tamu VIP Aktif"
                    value={vipGuestsCount}
                    hint="≥ 2 reservasi tercatat"
                    outlineTone="amber"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <circle cx="12" cy="8" r="5" />
                        <path d="M8.5 14L7 22l5-3 5 3-1.5-8" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Akun Baru"
                    value={newGuestsCount}
                    hint="Belum reservasi"
                    outlineTone="bronze"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M16 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                        <circle cx="8.5" cy="7" r="4" />
                        <path d="M20 8v6M23 11h-6" />
                      </svg>
                    }
                  />
                </div>

                {/* Split Table (8 cols) + Sticky Profile Inspector (4 cols) */}
                <div className="grid gap-5 lg:grid-cols-12 items-start">
                  <div className="lg:col-span-8 space-y-3">
                    {/* Filter Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1 rounded-xl border border-[#E8E2D9] bg-[#F6F4EF] p-1 text-xs">
                        {(
                          [
                            { id: 'ALL', label: `Semua (${guests.length})` },
                            { id: 'ACTIVE', label: 'Pernah Pesan' },
                            { id: 'VIP', label: 'VIP' },
                            { id: 'NEW', label: 'Member Baru' },
                            { id: 'ADMIN', label: 'Admin' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setGuestSegmentFilter(f.id);
                              setGuestPage(1);
                            }}
                            className={
                              guestSegmentFilter === f.id
                                ? 'rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] shadow-2xs transition'
                                : 'rounded-lg px-3 py-1 text-[#6E665E] hover:text-[#1F1915] transition'
                            }
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <div className="text-xs text-[#78716C]">
                        Total cocok:{' '}
                        <span className="font-medium text-[#1F1915]">
                          {filteredGuests.length} akun
                        </span>
                      </div>
                    </div>

                    {/* Table Container */}
                    <div className="overflow-hidden rounded-2xl border-[1.5px] border-[#C9A26D] bg-white shadow-[0_1px_2px_rgba(36,27,21,0.03)]">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#EFECE6] bg-[#FAF8F4] text-[11px] text-[#78716C]">
                          <tr>
                            <th className="px-4 py-3 font-medium">Tamu & Keanggotaan</th>
                            <th className="px-4 py-3 font-medium">Kamar / Transaksi</th>
                            <th className="px-4 py-3 font-medium">Periode & Gabung</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 font-medium text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F2EEE7]">
                          {pagedGuests.map((g) => {
                            const meta = getGuestMeta(g);
                            const isSelected = activeGuest?.id === g.id;
                            return (
                              <tr
                                key={g.id}
                                onClick={() => setInspectedGuestId(g.id)}
                                className={`cursor-pointer transition ${
                                  isSelected ? 'bg-[#FBF5EF]' : 'hover:bg-[#FAF8F4]'
                                }`}
                              >
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFEAE2] text-[11px] font-medium text-[#241B15]">
                                      {meta.initials}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-medium text-[#1F1915] truncate">
                                        {g.fullName}
                                      </div>
                                      <div className="text-[11px] text-[#8B8278] truncate">
                                        <span className="text-[#9C7853]">{meta.tier.shortLabel}</span> •{' '}
                                        {meta.code}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  {meta.lastBooking ? (
                                    <>
                                      <div className="text-[#1F1915]">
                                        Kamar {meta.lastBooking.room.roomNumber}
                                      </div>
                                      <div className="text-[11px] text-[#8B8278]">
                                        {meta.lastBooking.room.type} • {g._count.bookings}x pesan
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <div className="text-[#78716C]">Belum ada kamar</div>
                                      <div className="text-[11px] text-[#A39A90]">0 reservasi</div>
                                    </>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  {meta.lastBooking ? (
                                    <>
                                      <div className="text-[#1F1915]">
                                        {formatDateShort(meta.lastBooking.checkIn)}
                                      </div>
                                      <div className="text-[11px] text-[#8B8278]">
                                        {calcNights(
                                          meta.lastBooking.checkIn,
                                          meta.lastBooking.checkOut,
                                        )}{' '}
                                        malam
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <div className="text-[#1F1915]">{meta.joinDate}</div>
                                      <div className="text-[11px] text-[#8B8278]">Tanggal daftar</div>
                                    </>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${meta.tier.pill}`}
                                  >
                                    {meta.tier.label}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    type="button"
                                    title="Lihat detail"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setInspectedGuestId(g.id);
                                      setSelectedGuestModal(g);
                                    }}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5DFD6] bg-white text-[#574F47] hover:border-[#241B15] hover:text-[#241B15] transition"
                                  >
                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                      <circle cx="12" cy="12" r="3" />
                                    </svg>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                          {pagedGuests.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-5 py-10 text-center text-[#8B8278]">
                                Tidak ada data tamu yang sesuai filter.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>

                      {/* Table Pagination Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE6] bg-white px-4 py-3 text-[11px] text-[#78716C]">
                        <span>
                          Menampilkan{' '}
                          {filteredGuests.length === 0 ? 0 : startIdx + 1}–
                          {Math.min(startIdx + PAGE_SIZE, filteredGuests.length)} dari{' '}
                          {filteredGuests.length} pengguna
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setGuestPage((p) => Math.max(1, p - 1))}
                            className="rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] hover:bg-[#FAF8F4] disabled:opacity-45 transition"
                          >
                            Sebelumnya
                          </button>
                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setGuestPage((p) => Math.min(totalPages, p + 1))}
                            className="rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] hover:bg-[#FAF8F4] disabled:opacity-45 transition"
                          >
                            Berikutnya
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right 4 Cols: Sticky Executive Guest Inspector */}
                  <div className="lg:col-span-4 lg:sticky lg:top-0">
                    {activeGuest && activeMeta ? (
                      <div className="rounded-2xl border-[1.5px] border-[#C9A26D] bg-white p-5 shadow-[0_1px_2px_rgba(36,27,21,0.03)] space-y-4">
                        <div className="flex items-center gap-3.5">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EFEAE2] text-sm font-medium text-[#241B15]">
                            {activeMeta.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="text-base font-medium text-[#1F1915] truncate">
                              {activeGuest.fullName}
                            </div>
                            <div className="text-xs font-medium text-[#9C7853]">
                              {activeMeta.tier.isVip ? '★ ' : ''}
                              {activeMeta.tier.label}
                            </div>
                            <div className="text-[11px] text-[#8B8278]">
                              {activeMeta.code} •{' '}
                              {activeMeta.lastBooking
                                ? `Kamar ${activeMeta.lastBooking.room.roomNumber}`
                                : 'Belum Menginap'}
                            </div>
                          </div>
                        </div>

                        {/* Internal Sub-Tabs */}
                        <div className="grid grid-cols-3 gap-1 rounded-xl border-[1.5px] border-[#D8BA8E] bg-[#FAF8F4] p-1 text-xs">
                          {(
                            [
                              { id: 'profil', label: 'Profil' },
                              { id: 'statistik', label: 'Statistik' },
                              { id: 'riwayat', label: 'Riwayat' },
                            ] as const
                          ).map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setInspectorTab(t.id)}
                              className={
                                inspectorTab === t.id
                                  ? 'rounded-lg border border-[#E5DFD6] bg-white py-1.5 font-medium text-[#1F1915] shadow-2xs transition'
                                  : 'rounded-lg py-1.5 text-[#6E665E] hover:text-[#1F1915] transition'
                              }
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>

                        {inspectorTab === 'profil' && (
                          <div className="space-y-4">
                            {/* Warm Linen Summary Box */}
                            <div className="grid grid-cols-2 gap-3.5 rounded-xl border-[1.5px] border-[#D8BA8E] bg-[#FAF8F4] p-3.5 text-xs">
                              <div>
                                <div className="text-[10px] text-[#8B8278]">Check-in Terakhir</div>
                                <div className="mt-0.5 font-medium text-[#1F1915]">
                                  {activeMeta.lastBooking
                                    ? formatDateShort(activeMeta.lastBooking.checkIn)
                                    : '-'}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] text-[#8B8278]">Check-out Terakhir</div>
                                <div className="mt-0.5 font-medium text-[#1F1915]">
                                  {activeMeta.lastBooking
                                    ? formatDateShort(activeMeta.lastBooking.checkOut)
                                    : '-'}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] text-[#8B8278]">Tipe Kamar</div>
                                <div className="mt-0.5 font-medium text-[#1F1915]">
                                  {activeMeta.lastBooking
                                    ? activeMeta.lastBooking.room.type
                                    : 'Belum Ada'}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] text-[#8B8278]">Total Folio</div>
                                <div className="mt-0.5 font-medium text-[#1F1915]">
                                  Rp {activeMeta.totalSpend.toLocaleString('id-ID')}
                                </div>
                              </div>
                            </div>

                            {/* Contact Hairline Rows */}
                            <div className="divide-y divide-[#F2EEE7] text-xs">
                              <div className="flex items-center justify-between py-2.5">
                                <span className="text-[#8B8278]">Telepon</span>
                                <span className="font-medium text-[#1F1915]">
                                  {activeGuest.phone ?? 'Belum diisi'}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 py-2.5">
                                <span className="text-[#8B8278] shrink-0">Email</span>
                                <span className="font-medium text-[#1F1915] truncate">
                                  {activeGuest.email}
                                </span>
                              </div>
                              <div className="flex items-center justify-between py-2.5">
                                <span className="text-[#8B8278]">Bergabung</span>
                                <span className="font-medium text-emerald-700">
                                  Terdaftar • {activeMeta.joinDate}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {inspectorTab === 'statistik' && (
                          <div className="space-y-2.5 rounded-xl border-[1.5px] border-[#D8BA8E] bg-[#FAF8F4] p-4 text-xs">
                            <div className="flex justify-between">
                              <span className="text-[#78716C]">Total Reservasi</span>
                              <span className="font-medium text-[#1F1915]">
                                {activeGuest._count.bookings} kali
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#78716C]">Transaksi Lunas</span>
                              <span className="font-medium text-emerald-700">
                                {activeMeta.confirmedGuestBookings.length} transaksi
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#78716C]">Total Lama Menginap</span>
                              <span className="font-medium text-[#1F1915]">
                                {activeMeta.totalNights} malam
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#78716C]">Role Akun</span>
                              <span className="font-medium text-[#9C7853]">{activeGuest.role}</span>
                            </div>
                          </div>
                        )}

                        {inspectorTab === 'riwayat' && (
                          <div className="space-y-2 max-h-56 overflow-y-auto pr-1 text-xs">
                            {activeMeta.guestBookings.map((b) => {
                              const st = getBookingStatusStyle(b.status);
                              return (
                                <div
                                  key={b.id}
                                  className="flex items-center justify-between rounded-xl border-[1.5px] border-[#D8BA8E] bg-[#FAF8F4] p-3"
                                >
                                  <div>
                                    <div className="font-medium text-[#1F1915]">
                                      Kamar {b.room.roomNumber} ({b.room.type})
                                    </div>
                                    <div className="text-[10px] text-[#8B8278]">
                                      {formatDateShort(b.checkIn)} – {formatDateShort(b.checkOut)}
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <div className="font-medium text-[#1F1915]">
                                      Rp {b.totalPrice.toLocaleString('id-ID')}
                                    </div>
                                    <span className={`text-[10px] px-1.5 rounded ${st.cls}`}>
                                      {st.label}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                            {activeMeta.guestBookings.length === 0 && (
                              <div className="rounded-xl border-[1.5px] border-dashed border-[#D8BA8E] py-6 text-center text-[#8B8278]">
                                Belum memiliki riwayat reservasi.
                              </div>
                            )}
                          </div>
                        )}

                        {/* Bottom Inspector Actions */}
                        <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                          <button
                            type="button"
                            onClick={() => setSelectedGuestModal(activeGuest)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#241B15] py-2.5 font-medium text-white hover:bg-[#382B22] transition"
                          >
                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                            Ringkasan
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(activeGuest.email);
                              setCopiedEmail(true);
                              setTimeout(() => setCopiedEmail(false), 1800);
                            }}
                            className="rounded-xl border border-[#E5DFD6] bg-white py-2.5 font-medium text-[#1F1915] hover:bg-[#FAF8F4] transition"
                          >
                            {copiedEmail ? 'Email Tersalin ✓' : 'Salin Email'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border-[1.5px] border-dashed border-[#C9A26D] bg-white p-8 text-center text-xs text-[#8B8278]">
                        Pilih tamu di tabel untuk melihat profil detail.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB: ROOMS ==================== */}
          {tab === 'rooms' && (() => {
            const maintCount = rooms.length - availableRoomsCount;
            const avgRate =
              rooms.length > 0
                ? Math.round(
                    rooms.reduce((sum, r) => sum + r.pricePerNight, 0) / rooms.length,
                  )
                : 0;
            const activeRoom =
              rooms.find((r) => r.id === inspectedRoomId) ??
              filteredRooms[0] ??
              null;

            return (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <KpiCard
                    title="Total Unit Kamar"
                    value={rooms.length}
                    hint={`${hotelName}`}
                    outlineTone="sky"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Kamar Tersedia"
                    value={availableRoomsCount}
                    hint={`${availPct}% siap huni`}
                    hintHighlight
                    outlineTone="emerald"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Dalam Maintenance"
                    value={maintCount}
                    hint="Butuh inspeksi"
                    outlineTone="amber"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 8v4l2 2" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Rata-rata Tarif"
                    value={`Rp ${avgRate.toLocaleString('id-ID')}`}
                    hint="per malam"
                    outlineTone="bronze"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />
                      </svg>
                    }
                  />
                </div>

                <div className="grid gap-5 lg:grid-cols-12 items-start">
                  {/* Left 8 Cols: Room Cards & Filter */}
                  <div className="lg:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1 rounded-xl border border-[#E8E2D9] bg-[#F6F4EF] p-1 text-xs">
                        {(['ALL', 'STANDARD', 'DELUXE', 'SUITE'] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setRoomTypeFilter(t)}
                            className={
                              roomTypeFilter === t
                                ? 'rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] shadow-2xs transition'
                                : 'rounded-lg px-3 py-1 text-[#6E665E] hover:text-[#1F1915] transition'
                            }
                          >
                            {t === 'ALL' ? `Semua (${rooms.length})` : t}
                          </button>
                        ))}
                      </div>
                      <span className="text-xs text-[#78716C]">
                        Klik kartu kamar untuk kelola detail
                      </span>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {filteredRooms.map((r) => {
                        const isSelected = activeRoom?.id === r.id;
                        return (
                          <div
                            key={r.id}
                            onClick={() => setInspectedRoomId(r.id)}
                            className={`group cursor-pointer overflow-hidden rounded-2xl bg-white transition flex flex-col justify-between ${
                              isSelected
                                ? 'border-2 border-[#241B15] ring-2 ring-[#C9A26D]/60 shadow-md'
                                : 'border-[1.5px] border-[#C9A26D] hover:border-[#9C7240] shadow-[0_2px_8px_rgba(156,120,83,0.08)]'
                            }`}
                          >
                            <div>
                              <div className="relative h-36 overflow-hidden bg-[#F2EEE7]">
                                {r.imageUrl ? (
                                  <img
                                    src={r.imageUrl}
                                    alt={`Kamar ${r.roomNumber}`}
                                    className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-xs text-[#8B8278]">
                                    Tidak ada foto
                                  </div>
                                )}
                                <span className="absolute left-3 top-3 rounded-full border border-white/70 bg-white/95 px-2.5 py-0.5 text-[10px] font-medium text-[#241B15]">
                                  {r.type}
                                </span>
                                <span
                                  className={`absolute right-3 top-3 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                                    r.isAvailable
                                      ? 'border-emerald-200 bg-emerald-50/95 text-emerald-700'
                                      : 'border-amber-200 bg-amber-50/95 text-amber-700'
                                  }`}
                                >
                                  {r.isAvailable ? 'Tersedia' : 'Maintenance'}
                                </span>
                              </div>
                              <div className="p-4">
                                <div className="flex items-center justify-between">
                                  <span className="text-sm font-medium text-[#1F1915]">
                                    Kamar {r.roomNumber}
                                  </span>
                                  <span className="text-[11px] text-[#8B8278]">
                                    Maks. {r.capacity ?? 2} tamu
                                  </span>
                                </div>
                                <div className="mt-1 text-xs font-medium text-[#9C7853]">
                                  Rp {r.pricePerNight.toLocaleString('id-ID')} / malam
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {filteredRooms.length === 0 && (
                        <div className="col-span-full rounded-2xl border-[1.5px] border-dashed border-[#C9A26D] bg-white p-10 text-center text-xs text-[#8B8278]">
                          Tidak ada kamar yang cocok dengan filter.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right 4 Cols: Sticky Room Inspector */}
                  <div className="lg:col-span-4 lg:sticky lg:top-0">
                    {activeRoom ? (
                      <div className="overflow-hidden rounded-2xl border-[1.5px] border-[#C9A26D] bg-white shadow-[0_1px_2px_rgba(36,27,21,0.03)]">
                        <div className="relative h-40 bg-[#F2EEE7]">
                          {activeRoom.imageUrl ? (
                            <img
                              src={activeRoom.imageUrl}
                              alt={`Kamar ${activeRoom.roomNumber}`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-[#8B8278]">
                              Tidak ada foto
                            </div>
                          )}
                        </div>
                        <div className="p-5 space-y-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-base font-medium text-[#1F1915]">
                                Kamar {activeRoom.roomNumber}
                              </h3>
                              <div className="text-xs font-medium text-[#9C7853]">
                                ★ Tipe {activeRoom.type}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleRoomStatus(activeRoom)}
                              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition ${
                                activeRoom.isAvailable
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                              }`}
                            >
                              {activeRoom.isAvailable ? 'Tersedia (Ubah)' : 'Maintenance (Ubah)'}
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-3 rounded-xl border-[1.5px] border-[#D8BA8E] bg-[#FAF8F4] p-3.5 text-xs">
                            <div>
                              <div className="text-[10px] text-[#8B8278]">Tarif / Malam</div>
                              <div className="mt-0.5 font-medium text-[#1F1915]">
                                Rp {activeRoom.pricePerNight.toLocaleString('id-ID')}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-[#8B8278]">Kapasitas</div>
                              <div className="mt-0.5 font-medium text-[#1F1915]">
                                {activeRoom.capacity ?? 2} Tamu
                              </div>
                            </div>
                          </div>

                          <p className="text-xs leading-relaxed text-[#6E665E]">
                            {activeRoom.description || 'Belum ada deskripsi khusus untuk kamar ini.'}
                          </p>

                          <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                            <button
                              type="button"
                              onClick={() => setEditingRoom(activeRoom)}
                              className="rounded-xl bg-[#241B15] py-2.5 font-medium text-white hover:bg-[#382B22] transition"
                            >
                              Edit Kamar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRoom(activeRoom.id)}
                              className="rounded-xl border border-rose-200 bg-rose-50/70 py-2.5 font-medium text-rose-700 hover:bg-rose-100 transition"
                            >
                              Hapus Unit
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border-[1.5px] border-dashed border-[#C9A26D] bg-white p-8 text-center text-xs text-[#8B8278]">
                        Pilih kamar untuk melihat detail.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB: BOOKINGS ==================== */}
          {tab === 'bookings' && (() => {
            const totalPages = Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE));
            const safePage = Math.min(bookingPage, totalPages);
            const startIdx = (safePage - 1) * PAGE_SIZE;
            const pagedBookings = filteredBookings.slice(startIdx, startIdx + PAGE_SIZE);

            const activeBooking =
              bookings.find((b) => b.id === inspectedBookingId) ??
              pagedBookings[0] ??
              filteredBookings[0] ??
              null;

            return (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <KpiCard
                    title="Total Reservasi"
                    value={bookings.length}
                    hint="Semua status"
                    outlineTone="sky"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <path d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Terkonfirmasi / Lunas"
                    value={confirmedBookings.length}
                    hint={`Rp ${totalRevenue.toLocaleString('id-ID')}`}
                    hintHighlight
                    outlineTone="emerald"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Menunggu Pembayaran"
                    value={pendingCount}
                    hint="Perlu tindak lanjut"
                    outlineTone="amber"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3 2" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Dibatalkan"
                    value={cancelledCount}
                    hint="Riwayat batal"
                    outlineTone="rose"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M15 9l-6 6M9 9l6 6" />
                      </svg>
                    }
                  />
                </div>

                <div className="grid gap-5 lg:grid-cols-12 items-start">
                  <div className="lg:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1 rounded-xl border border-[#E8E2D9] bg-[#F6F4EF] p-1 text-xs">
                        {(['ALL', 'CONFIRMED', 'PENDING', 'CANCELLED'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => {
                              setBookingFilter(st);
                              setBookingPage(1);
                            }}
                            className={
                              bookingFilter === st
                                ? 'rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] shadow-2xs transition'
                                : 'rounded-lg px-3 py-1 text-[#6E665E] hover:text-[#1F1915] transition'
                            }
                          >
                            {st === 'ALL'
                              ? 'Semua'
                              : st === 'CONFIRMED'
                                ? 'Lunas'
                                : st === 'PENDING'
                                  ? 'Menunggu'
                                  : 'Dibatalkan'}
                          </button>
                        ))}
                      </div>
                      <span className="text-xs text-[#78716C]">
                        Total: <span className="font-medium text-[#1F1915]">{filteredBookings.length} booking</span>
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-2xl border-[1.5px] border-[#C9A26D] bg-white shadow-[0_1px_2px_rgba(36,27,21,0.03)]">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#EFECE6] bg-[#FAF8F4] text-[11px] text-[#78716C]">
                          <tr>
                            <th className="px-4 py-3 font-medium">Tamu</th>
                            <th className="px-4 py-3 font-medium">Kamar</th>
                            <th className="px-4 py-3 font-medium">Periode</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 font-medium text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F2EEE7]">
                          {pagedBookings.map((b) => {
                            const st = getBookingStatusStyle(b.status);
                            const isSelected = activeBooking?.id === b.id;
                            return (
                              <tr
                                key={b.id}
                                onClick={() => setInspectedBookingId(b.id)}
                                className={`cursor-pointer transition ${
                                  isSelected ? 'bg-[#FBF5EF]' : 'hover:bg-[#FAF8F4]'
                                }`}
                              >
                                <td className="px-4 py-3">
                                  <div className="font-medium text-[#1F1915]">{b.user.fullName}</div>
                                  <div className="text-[11px] text-[#8B8278] truncate">
                                    {b.user.email}
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="text-[#1F1915]">Kamar {b.room.roomNumber}</div>
                                  <div className="text-[11px] text-[#8B8278]">{b.room.type}</div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="text-[#1F1915]">{formatDateShort(b.checkIn)}</div>
                                  <div className="text-[11px] text-[#8B8278]">
                                    {calcNights(b.checkIn, b.checkOut)} malam • Rp{' '}
                                    {b.totalPrice.toLocaleString('id-ID')}
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${st.cls}`}
                                  >
                                    {st.label}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setInspectedBookingId(b.id);
                                    }}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5DFD6] bg-white text-[#574F47] hover:border-[#241B15] transition"
                                  >
                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                      <circle cx="12" cy="12" r="3" />
                                    </svg>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                          {pagedBookings.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-5 py-10 text-center text-[#8B8278]">
                                Tidak ada data reservasi yang cocok.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE6] bg-white px-4 py-3 text-[11px] text-[#78716C]">
                        <span>
                          Menampilkan{' '}
                          {filteredBookings.length === 0 ? 0 : startIdx + 1}–
                          {Math.min(startIdx + PAGE_SIZE, filteredBookings.length)} dari{' '}
                          {filteredBookings.length} reservasi
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setBookingPage((p) => Math.max(1, p - 1))}
                            className="rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] hover:bg-[#FAF8F4] disabled:opacity-45 transition"
                          >
                            Sebelumnya
                          </button>
                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setBookingPage((p) => Math.min(totalPages, p + 1))}
                            className="rounded-lg border border-[#E5DFD6] bg-white px-3 py-1 font-medium text-[#1F1915] hover:bg-[#FAF8F4] disabled:opacity-45 transition"
                          >
                            Berikutnya
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right 4 Cols: Booking Folio Inspector */}
                  <div className="lg:col-span-4 lg:sticky lg:top-0">
                    {activeBooking ? (() => {
                      const st = getBookingStatusStyle(activeBooking.status);
                      return (
                        <div className="rounded-2xl border-[1.5px] border-[#C9A26D] bg-white p-5 shadow-[0_1px_2px_rgba(36,27,21,0.03)] space-y-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[11px] text-[#9C7853] font-medium">
                                Folio Reservasi
                              </div>
                              <h3 className="text-base font-medium text-[#1F1915] mt-0.5">
                                {activeBooking.user.fullName}
                              </h3>
                              <div className="text-[11px] text-[#8B8278]">
                                {activeBooking.user.email}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${st.cls}`}
                            >
                              {st.label}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-3.5 rounded-xl border-[1.5px] border-[#D8BA8E] bg-[#FAF8F4] p-3.5 text-xs">
                            <div>
                              <div className="text-[10px] text-[#8B8278]">Check-in</div>
                              <div className="mt-0.5 font-medium text-[#1F1915]">
                                {formatDateShort(activeBooking.checkIn)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-[#8B8278]">Check-out</div>
                              <div className="mt-0.5 font-medium text-[#1F1915]">
                                {formatDateShort(activeBooking.checkOut)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-[#8B8278]">Kamar</div>
                              <div className="mt-0.5 font-medium text-[#1F1915]">
                                {activeBooking.room.roomNumber} ({activeBooking.room.type})
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-[#8B8278]">Total Folio</div>
                              <div className="mt-0.5 font-medium text-[#1F1915]">
                                Rp {activeBooking.totalPrice.toLocaleString('id-ID')}
                              </div>
                            </div>
                          </div>

                          <div className="divide-y divide-[#F2EEE7] text-xs">
                            <div className="flex justify-between py-2">
                              <span className="text-[#8B8278]">Durasi Menginap</span>
                              <span className="font-medium text-[#1F1915]">
                                {calcNights(activeBooking.checkIn, activeBooking.checkOut)} malam
                              </span>
                            </div>
                            <div className="flex justify-between py-2">
                              <span className="text-[#8B8278]">Kode Booking</span>
                              <span className="font-medium text-[#1F1915]">
                                #{activeBooking.id.slice(-8).toUpperCase()}
                              </span>
                            </div>
                          </div>

                          <div className="flex gap-2.5 pt-1 text-xs">
                            <button
                              type="button"
                              onClick={handleExportCsv}
                              className="flex-1 rounded-xl bg-[#241B15] py-2.5 font-medium text-white hover:bg-[#382B22] transition"
                            >
                              Unduh CSV
                            </button>
                            {activeBooking.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                onClick={() => handleCancelBooking(activeBooking.id)}
                                className="flex-1 rounded-xl border border-rose-200 bg-rose-50/70 py-2.5 font-medium text-rose-700 hover:bg-rose-100 transition"
                              >
                                Batalkan
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })() : (
                      <div className="rounded-2xl border-[1.5px] border-dashed border-[#C9A26D] bg-white p-8 text-center text-xs text-[#8B8278]">
                        Pilih booking untuk melihat detail folio.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB: REVIEWS ==================== */}
          {tab === 'reviews' && (() => {
            const avgReviewRating =
              reviews.length > 0
                ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
                : hotelRating;
            const fiveStarCount = reviews.filter((r) => r.rating === 5).length;
            const positiveCount = reviews.filter((r) => r.rating >= 4).length;

            return (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <KpiCard
                    title="Total Ulasan"
                    value={reviews.length}
                    hint="Masukan tamu terverifikasi"
                    outlineTone="sky"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Rating Rata-rata"
                    value={`★ ${avgReviewRating}`}
                    hint="dari skala 5.0"
                    hintHighlight
                    outlineTone="emerald"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Ulasan Bintang 5"
                    value={fiveStarCount}
                    hint="Pengalaman sempurna"
                    outlineTone="amber"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <circle cx="12" cy="8" r="5" />
                        <path d="M8.5 14L7 22l5-3 5 3-1.5-8" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Respon Positif"
                    value={`${reviews.length > 0 ? Math.round((positiveCount / reviews.length) * 100) : 100}%`}
                    hint={`${positiveCount} ulasan ≥ 4 bintang`}
                    outlineTone="bronze"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    }
                  />
                </div>

                <div className="grid gap-5 lg:grid-cols-12 items-start">
                  <div className="lg:col-span-8 grid gap-4 sm:grid-cols-2">
                    {reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-2xl border-[1.5px] border-[#C9A26D] bg-white p-5 shadow-[0_1px_2px_rgba(36,27,21,0.03)] flex flex-col justify-between space-y-4"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs tracking-wider text-[#B5884E]">
                              {'★'.repeat(rev.rating)}
                              <span className="text-[#E5DFD6]">
                                {'★'.repeat(Math.max(0, 5 - rev.rating))}
                              </span>
                            </span>
                            <span className="rounded-full border border-[#EAE4DA] bg-[#FAF8F4] px-2 py-0.5 text-[10px] font-medium text-[#1F1915]">
                              {rev.rating}.0 / 5
                            </span>
                          </div>
                          <p className="mt-3 text-xs leading-relaxed text-[#574F47] italic">
                            "{rev.comment}"
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 border-t border-[#F2EEE7] pt-3">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFEAE2] text-[10px] font-medium text-[#241B15]">
                            {rev.user.fullName.slice(0, 2).toUpperCase()}
                          </div>
                          <span className="text-xs font-medium text-[#1F1915]">
                            {rev.user.fullName}
                          </span>
                        </div>
                      </div>
                    ))}

                    {reviews.length === 0 && (
                      <div className="col-span-full rounded-2xl border-[1.5px] border-dashed border-[#C9A26D] bg-white p-10 text-center text-xs text-[#8B8278]">
                        Belum ada ulasan dari tamu saat ini.
                      </div>
                    )}
                  </div>

                  {/* Right 4 Cols: Rating Distribution */}
                  <div className="lg:col-span-4 lg:sticky lg:top-0 rounded-2xl border-[1.5px] border-[#C9A26D] bg-white p-5 shadow-[0_1px_2px_rgba(36,27,21,0.03)] space-y-4">
                    <div>
                      <h3 className="text-sm font-medium text-[#1F1915]">
                        Distribusi Penilaian
                      </h3>
                      <p className="text-[11px] text-[#8B8278]">
                        Akumulasi skor kepuasan tamu {hotelName}
                      </p>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      {[5, 4, 3, 2, 1].map((star) => {
                        const count = reviews.filter((r) => r.rating === star).length;
                        const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                        return (
                          <div key={star} className="flex items-center gap-2.5">
                            <span className="w-8 text-[#574F47] font-medium">{star} ★</span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F2EEE7]">
                              <div
                                className="h-full rounded-full bg-[#B5884E] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="w-7 text-right text-[11px] text-[#8B8278]">
                              {count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </main>
      </div>

      {/* ==================== MODAL: TAMBAH KAMAR ==================== */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/30 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAddRoom}
            className="w-full max-w-sm rounded-2xl border-[1.5px] border-[#C9A26D] bg-white p-6 space-y-4 text-xs shadow-xl"
          >
            <div className="flex justify-between items-center border-b border-[#F2EEE7] pb-3">
              <div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-[#9C7853]">
                  Inventori Kamar
                </div>
                <h3 className="text-base font-medium text-[#1F1915]">Tambah Kamar Baru</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E5DFD6] text-base text-[#8B8278] hover:text-[#1F1915]"
              >
                &times;
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">Nomor Kamar</label>
                <input
                  required
                  placeholder="Mis. 401"
                  value={rNumber}
                  onChange={(e) => setRNumber(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DFD6] bg-[#FAF8F4] px-3 py-2 text-[#1F1915] focus:border-[#241B15] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">Tipe Kamar</label>
                <select
                  value={rType}
                  onChange={(e) => setRType(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DFD6] bg-[#FAF8F4] px-3 py-2 text-[#1F1915] focus:border-[#241B15] focus:bg-white focus:outline-none"
                >
                  <option value="STANDARD">STANDARD</option>
                  <option value="DELUXE">DELUXE</option>
                  <option value="SUITE">SUITE</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">
                  Harga per Malam (Rp)
                </label>
                <input
                  required
                  type="number"
                  placeholder="850000"
                  value={rPrice}
                  onChange={(e) => setRPrice(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DFD6] bg-[#FAF8F4] px-3 py-2 text-[#1F1915] focus:border-[#241B15] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#F2EEE7] pt-3">
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="rounded-xl border border-[#E5DFD6] bg-white px-4 py-2 font-medium text-[#574F47] hover:bg-[#FAF8F4]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#241B15] px-4 py-2 font-medium text-white hover:bg-[#382B22]"
              >
                Simpan Kamar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: EDIT KAMAR ==================== */}
      {editingRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/30 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveEditRoom}
            className="w-full max-w-xl overflow-hidden rounded-2xl border-[1.5px] border-[#C9A26D] bg-white shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#EFECE6] bg-[#FAF8F4] px-6 py-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E5DFD6] bg-[#EFEAE2]">
                  {editingRoom.imageUrl ? (
                    <img
                      src={editingRoom.imageUrl}
                      alt={`Kamar ${editingRoom.roomNumber}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-[#8B8278]">
                      No Photo
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-[#9C7853]">
                    Pengaturan Kamar
                  </div>
                  <h3 className="text-base font-medium text-[#1F1915] truncate">
                    Kamar {editingRoom.roomNumber}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setEditingRoom({
                      ...editingRoom,
                      isAvailable: !editingRoom.isAvailable,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                    editingRoom.isAvailable
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      editingRoom.isAvailable ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  {editingRoom.isAvailable ? 'Tersedia' : 'Maintenance'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingRoom(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5DFD6] bg-white text-base text-[#8B8278] hover:text-[#1F1915] transition"
                >
                  &times;
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-medium text-[#78716C] mb-1.5">
                  Klasifikasi Tipe Kamar
                </label>
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#E8E2D9] bg-[#FAF8F4] p-1">
                  {(['STANDARD', 'DELUXE', 'SUITE'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setEditingRoom({ ...editingRoom, type: t })}
                      className={
                        editingRoom.type === t
                          ? 'rounded-lg bg-[#241B15] py-2 text-xs font-medium text-white shadow-2xs transition'
                          : 'rounded-lg py-2 text-xs font-medium text-[#6E665E] hover:bg-white hover:text-[#1F1915] transition'
                      }
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#78716C] mb-1">
                    No. Kamar
                  </label>
                  <input
                    required
                    value={editingRoom.roomNumber}
                    onChange={(e) =>
                      setEditingRoom({ ...editingRoom, roomNumber: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E5DFD6] bg-[#FAF8F4] px-3 py-2 text-xs text-[#1F1915] focus:border-[#241B15] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#78716C] mb-1">
                    Harga / Malam (Rp)
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={editingRoom.pricePerNight}
                    onChange={(e) =>
                      setEditingRoom({
                        ...editingRoom,
                        pricePerNight: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-[#E5DFD6] bg-[#FAF8F4] px-3 py-2 text-xs text-[#1F1915] focus:border-[#241B15] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#78716C] mb-1">
                    Kapasitas (Tamu)
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={10}
                    value={editingRoom.capacity ?? 2}
                    onChange={(e) =>
                      setEditingRoom({
                        ...editingRoom,
                        capacity: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-[#E5DFD6] bg-[#FAF8F4] px-3 py-2 text-xs text-[#1F1915] focus:border-[#241B15] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#78716C] mb-1">
                  Deskripsi Kamar
                </label>
                <textarea
                  rows={2}
                  value={editingRoom.description ?? ''}
                  onChange={(e) =>
                    setEditingRoom({ ...editingRoom, description: e.target.value })
                  }
                  placeholder="Tuliskan deskripsi singkat fasilitas kamar..."
                  className="w-full rounded-xl border border-[#E5DFD6] bg-[#FAF8F4] px-3 py-2 text-xs text-[#1F1915] focus:border-[#241B15] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#78716C] mb-1">
                  URL Foto Kamar
                </label>
                <input
                  value={editingRoom.imageUrl ?? ''}
                  onChange={(e) =>
                    setEditingRoom({ ...editingRoom, imageUrl: e.target.value })
                  }
                  placeholder="https://images.unsplash.com/..."
                  className="w-full rounded-xl border border-[#E5DFD6] bg-[#FAF8F4] px-3 py-2 text-xs text-[#1F1915] focus:border-[#241B15] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between border-t border-[#F2EEE7] pt-4">
                <span className="text-[11px] text-[#8B8278]">
                  Tarif tampil: Rp{' '}
                  {Number(editingRoom.pricePerNight || 0).toLocaleString('id-ID')} /malam
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingRoom(null)}
                    className="rounded-xl border border-[#E5DFD6] bg-white px-4 py-2 text-xs font-medium text-[#574F47] hover:bg-[#FAF8F4] transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#241B15] px-5 py-2 text-xs font-medium text-white hover:bg-[#382B22] transition"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: DETAIL RIWAYAT TAMU ==================== */}
      {selectedGuestModal && (() => {
        const meta = getGuestMeta(selectedGuestModal);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/30 backdrop-blur-xs p-4">
            <div className="w-full max-w-xl overflow-hidden rounded-2xl border-[1.5px] border-[#C9A26D] bg-white shadow-2xl text-xs">
              <div className="border-b border-[#EFECE6] bg-[#FAF8F4] px-6 py-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#EFEAE2] text-base font-medium text-[#241B15]">
                      {meta.initials}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-medium text-[#1F1915]">
                          {selectedGuestModal.fullName}
                        </h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${meta.tier.pill}`}
                        >
                          {meta.tier.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#78716C] mt-0.5">
                        {selectedGuestModal.email}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-[#78716C]">
                        <span className="rounded-lg border border-[#E5DFD6] bg-white px-2 py-0.5">
                          Telepon: {selectedGuestModal.phone ?? 'Belum diisi'}
                        </span>
                        <span className="rounded-lg border border-[#E5DFD6] bg-white px-2 py-0.5">
                          Bergabung: {meta.joinDate}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedGuestModal(null)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5DFD6] bg-white text-base text-[#8B8278] hover:text-[#1F1915] transition"
                  >
                    &times;
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border-[1.5px] border-[#D8BA8E] bg-white px-3.5 py-2.5">
                    <div className="text-[10px] text-[#8B8278]">Total Reservasi</div>
                    <div className="text-sm font-medium text-[#1F1915] mt-0.5">
                      {selectedGuestModal._count.bookings} Kali
                    </div>
                  </div>
                  <div className="rounded-xl border-[1.5px] border-[#D8BA8E] bg-white px-3.5 py-2.5">
                    <div className="text-[10px] text-[#8B8278]">Transaksi Lunas</div>
                    <div className="text-sm font-medium text-[#9C7853] mt-0.5">
                      Rp {meta.totalSpend.toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div className="rounded-xl border-[1.5px] border-[#D8BA8E] bg-white px-3.5 py-2.5">
                    <div className="text-[10px] text-[#8B8278]">Role Akun</div>
                    <div className="text-sm font-medium text-[#1F1915] mt-0.5">
                      {selectedGuestModal.role === 'ADMIN' ? 'Administrator' : 'Tamu Hotel'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-3 max-h-[55vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#8B8278]">
                    Riwayat Reservasi
                  </span>
                  <span className="text-[11px] text-[#8B8278]">
                    {meta.guestBookings.length} catatan
                  </span>
                </div>

                <div className="space-y-2.5">
                  {meta.guestBookings.map((b) => {
                    const st = getBookingStatusStyle(b.status);
                    return (
                      <div
                        key={b.id}
                        className="flex items-center justify-between rounded-xl border-[1.5px] border-[#D8BA8E] bg-[#FAF8F4] p-3.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[#1F1915]">
                              Kamar {b.room.roomNumber}
                            </span>
                            <span className="rounded-full border border-[#E5DFD6] bg-white px-2 py-0.5 text-[10px] text-[#78716C]">
                              {b.room.type} • {calcNights(b.checkIn, b.checkOut)} malam
                            </span>
                          </div>
                          <div className="text-[11px] text-[#78716C]">
                            {formatDateShort(b.checkIn)} – {formatDateShort(b.checkOut)}
                          </div>
                        </div>
                        <div className="text-right space-y-1">
                          <div className="font-medium text-[#1F1915]">
                            Rp {b.totalPrice.toLocaleString('id-ID')}
                          </div>
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${st.cls}`}
                          >
                            {st.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {meta.guestBookings.length === 0 && (
                    <div className="rounded-xl border-[1.5px] border-dashed border-[#D8BA8E] py-8 text-center text-[#8B8278]">
                      Tamu ini belum memiliki riwayat reservasi.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
