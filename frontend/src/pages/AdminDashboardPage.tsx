import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import HotelLogo from '../components/HotelLogo';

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
  notes?: string | null;
  role: string;
  createdAt: string;
  _count: { bookings: number };
  extraCharges?: ExtraCharge[];
  conciergeRequests?: ConciergeNote[];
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
  housekeepingStatus?: string;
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
  payment?: {
    id: string;
    method: string;
    status: string;
    amount: number;
    transactionId?: string;
    paidAt?: string;
  } | null;
}

interface Review {
  id: string;
  rating: number;
  comment: string;
  user: { fullName: string };
}

interface ConciergeNote {
  id: string;
  title: string;
  detail: string;
  status: 'Terjadwal' | 'Selesai';
}

interface ExtraCharge {
  id: string;
  date: string;
  description: string;
  category: 'Kamar' | 'Transport' | 'F&B' | 'Spa & Lainnya';
  amount: number;
}

type HousekeepingCondition = 'Siap Huni' | 'Dibersihkan' | 'Inspeksi' | 'Perawatan';

type AdminTab =
  | 'overview'
  | 'guests'
  | 'rooms'
  | 'bookings'
  | 'reviews'
  | 'housekeeping'
  | 'billing';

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
    border: 'border-[1.5px] border-emerald-400/80 shadow-[0_2px_10px_rgba(16,185,129,0.08)]',
    icon: 'text-emerald-600',
  },
  amber: {
    border: 'border-[1.5px] border-amber-400/85 shadow-[0_2px_10px_rgba(245,158,11,0.08)]',
    icon: 'text-amber-600',
  },
  sky: {
    border: 'border-[1.5px] border-sky-400/80 shadow-[0_2px_10px_rgba(14,165,233,0.08)]',
    icon: 'text-sky-600',
  },
  bronze: {
    border: 'border-[1.5px] border-indigo-400/80 shadow-[0_2px_10px_rgba(79,70,229,0.08)]',
    icon: 'text-indigo-600',
  },
  rose: {
    border: 'border-[1.5px] border-rose-400/80 shadow-[0_2px_10px_rgba(244,63,94,0.08)]',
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
      className={`card-3d rounded-2xl bg-white px-4 py-3.5 flex flex-col justify-between min-h-[94px] ${tone.border}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-500">{title}</span>
        <span className={tone.icon}>{icon}</span>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-medium tracking-tight text-slate-900">{value}</span>
        <span
          className={`text-[11px] truncate ${
            hintHighlight ? 'text-emerald-700' : 'text-slate-500'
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

  const [detailGuestId, setDetailGuestId] = useState<string | null>(null);
  const [guestDetailTab, setGuestDetailTab] = useState<'folio' | 'preferences' | 'history'>('folio');
  const [conciergeByGuest, setConciergeByGuest] = useState<Record<string, ConciergeNote[]>>({});
  const [showAddConcierge, setShowAddConcierge] = useState(false);
  const [newConciergeTitle, setNewConciergeTitle] = useState('');
  const [newConciergeDetail, setNewConciergeDetail] = useState('');
  const [extraChargesByGuest, setExtraChargesByGuest] = useState<Record<string, ExtraCharge[]>>({});
  const [showAddCharge, setShowAddCharge] = useState(false);
  const [newChargeDesc, setNewChargeDesc] = useState('');
  const [newChargeCat, setNewChargeCat] = useState<ExtraCharge['category']>('F&B');
  const [newChargeAmount, setNewChargeAmount] = useState('');
  const [guestNotesById, setGuestNotesById] = useState<Record<string, string>>({});

  // Housekeeping states
  const [hkConditionFilter, setHkConditionFilter] = useState<'ALL' | HousekeepingCondition>('ALL');
  const [hkTypeFilter, setHkTypeFilter] = useState<'ALL' | 'STANDARD' | 'DELUXE' | 'SUITE'>('ALL');
  const [hkPage, setHkPage] = useState(1);
  const [hkConditionMap, setHkConditionMap] = useState<Record<string, HousekeepingCondition>>({});
  const [hkNotice, setHkNotice] = useState('');

  // Folio & Tagihan states
  const [billingFilter, setBillingFilter] = useState<'ALL' | 'PAID' | 'UNPAID' | 'CANCELLED'>('ALL');
  const [billingPage, setBillingPage] = useState(1);
  const [inspectedBillingId, setInspectedBillingId] = useState<string | null>(null);
  const [billingPayMethod, setBillingPayMethod] = useState('TRANSFER_BANK');
  const [billingPaying, setBillingPaying] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'delete-room' | 'cancel-booking';
    id: string;
    label: string;
  } | null>(null);
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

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
      if (bData.length > 0 && !inspectedBillingId) {
        setInspectedBillingId(bData[0].id);
      }

      const nextHk: Record<string, HousekeepingCondition> = {};
      rData.forEach((r) => {
        if (!r.isAvailable) {
          nextHk[r.id] = 'Perawatan';
        } else if (
          r.housekeepingStatus === 'Siap Huni' ||
          r.housekeepingStatus === 'Dibersihkan' ||
          r.housekeepingStatus === 'Inspeksi'
        ) {
          nextHk[r.id] = r.housekeepingStatus;
        }
      });
      setHkConditionMap(nextHk);

      const nextNotes: Record<string, string> = {};
      const nextCharges: Record<string, ExtraCharge[]> = {};
      const nextConcierge: Record<string, ConciergeNote[]> = {};
      gData.forEach((g) => {
        if (g.notes) nextNotes[g.id] = g.notes;
        if (g.extraCharges && g.extraCharges.length > 0) nextCharges[g.id] = g.extraCharges;
        if (g.conciergeRequests && g.conciergeRequests.length > 0) {
          nextConcierge[g.id] = g.conciergeRequests;
        }
      });
      setGuestNotesById(nextNotes);
      setExtraChargesByGuest(nextCharges);
      setConciergeByGuest(nextConcierge);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data admin');
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (!token || !userStr) {
      window.location.replace('/login');
      return;
    }
    try {
      const parsed = JSON.parse(userStr);
      if (parsed?.role !== 'ADMIN') {
        window.location.replace('/');
        return;
      }
    } catch {
      window.location.replace('/login');
      return;
    }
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

  const getRoomHkCondition = (room: Room): HousekeepingCondition => {
    if (!room.isAvailable) return 'Perawatan';
    return hkConditionMap[room.id] ?? 'Siap Huni';
  };

  const handleCycleHousekeeping = async (room: Room) => {
    const order: HousekeepingCondition[] = [
      'Siap Huni',
      'Dibersihkan',
      'Inspeksi',
      'Perawatan',
    ];
    const current = getRoomHkCondition(room);
    const next = order[(order.indexOf(current) + 1) % order.length];

    setHkConditionMap((prev) => ({ ...prev, [room.id]: next }));

    const nextAvailable = next !== 'Perawatan';
    try {
      await apiFetch(`/rooms/${room.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          isAvailable: nextAvailable,
          housekeepingStatus: next,
        }),
      });
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui kondisi kamar');
    }
  };

  const handleAdminSettlePayment = async (bookingId: string) => {
    setBillingPaying(true);
    setError('');
    try {
      await apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({ bookingId, method: billingPayMethod }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat pembayaran');
    } finally {
      setBillingPaying(false);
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
      pill: 'bg-slate-100 text-slate-600 border-slate-200',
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
    housekeeping: {
      title: 'Housekeeping',
      subtitle: `${todayFormatted} • Kesiapan ${rooms.length} kamar & inspeksi lantai`,
    },
    billing: {
      title: 'Folio & Tagihan',
      subtitle: `${todayFormatted} • Rekap tagihan & pelunasan reservasi tamu`,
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
    {
      id: 'housekeeping',
      label: 'Housekeeping',
      icon: (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <path d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
        </svg>
      ),
    },
    {
      id: 'billing',
      label: 'Folio & Tagihan',
      badge: bookings.filter((b) => b.status !== 'CANCELLED').length,
      icon: (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <path d="M9 14l2-2 4 4M7 3h10a2 2 0 012 2v16l-3-2-2 2-2-2-2 2-3-2V5a2 2 0 012-2z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 text-slate-900">
      {/* Light Brand Sidebar */}
      <aside
        className={`${
          collapsed ? 'w-20 px-3 py-4' : 'w-60 p-4'
        } h-full shrink-0 border-r border-indigo-100/90 bg-white flex flex-col justify-between transition-all duration-300 overflow-y-auto overflow-x-hidden`}
      >
        <div>
          {/* Top Brand Identity */}
          <div
            className={`flex pb-4 border-b border-slate-100 ${
              collapsed ? 'flex-col items-center gap-2.5' : 'items-center justify-between gap-2'
            }`}
          >
            <div className={`flex items-center min-w-0 ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
              <HotelLogo className="h-9 w-9 shadow-md shadow-indigo-600/20" />
              {!collapsed && (
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{hotelName}</div>
                  <div className="text-[10px] font-medium uppercase tracking-wider text-indigo-600 truncate">
                    Admin Front Office
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              title="Perkecil / Perbesar Sidebar"
              className={`flex h-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500 hover:border-indigo-300 hover:text-indigo-700 transition ${
                collapsed ? 'w-9' : 'w-7'
              }`}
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
                  onClick={() => {
                    setTab(item.id);
                    setDetailGuestId(null);
                    setEditingRoom(null);
                  }}
                  title={item.label}
                  className={
                    active
                      ? `flex w-full items-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 font-medium text-white shadow-sm shadow-indigo-600/20 transition ${
                          collapsed ? 'justify-center px-0' : 'justify-between px-3'
                        }`
                      : `flex w-full items-center rounded-xl py-2.5 font-normal text-slate-600 hover:bg-indigo-50/70 hover:text-indigo-700 transition ${
                          collapsed ? 'justify-center px-0' : 'justify-between px-3'
                        }`
                  }
                >
                  <span className={`flex items-center min-w-0 ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
                    {item.icon}
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && typeof item.badge === 'number' && (
                    <span
                      className={
                        active
                          ? 'rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-indigo-700'
                          : 'rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] text-indigo-600'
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
              className={`flex w-full items-center rounded-xl py-2.5 font-normal text-slate-600 hover:bg-indigo-50/70 hover:text-indigo-700 transition mt-2 ${
                collapsed ? 'justify-center px-0' : 'justify-between px-3'
              }`}
            >
              <span className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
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
          <div
            className={`card-3d flex items-center rounded-2xl border-[1.5px] border-indigo-200 bg-slate-50/80 text-xs shadow-[0_2px_8px_rgba(79,70,229,0.06)] ${
              collapsed ? 'justify-center p-1.5' : 'justify-between p-2.5'
            }`}
          >
            <div className={`flex items-center min-w-0 ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-medium text-indigo-700">
                AH
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 truncate">Admin Hotel</div>
                  <div className="text-[10px] text-slate-500 truncate">Front Office Lead</div>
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
                className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-100/70 hover:text-indigo-700 transition"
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
      <div className="flex-1 h-full flex flex-col bg-slate-50 min-w-0 overflow-hidden">
        {/* Unified Top Header Bar */}
        {!((tab === 'guests' && detailGuestId) || (tab === 'rooms' && editingRoom)) && (
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-indigo-100/90 bg-white px-7 py-5">
            <div>
              <h1 className="text-[22px] font-medium tracking-tight text-slate-900">
                {tabMeta[tab].title}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">{tabMeta[tab].subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-64">
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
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
                    setHkPage(1);
                    setBillingPage(1);
                  }}
                  placeholder="Cari nama tamu, kamar, email..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none transition"
                />
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-900 hover:bg-slate-50 transition"
              >
                <svg className="h-3.5 w-3.5 text-slate-600" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
                </svg>
                Ekspor Data
              </button>

              <button
                type="button"
                onClick={() => setShowRoomModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-sm shadow-indigo-600/20 px-4 py-2 text-xs font-medium text-white hover:opacity-95 transition shadow-2xs"
              >
                + Tambah Kamar
              </button>
            </div>
          </header>
        )}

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
                barColor: 'bg-emerald-500',
              },
              {
                label: 'Terisi (Occupied Hari Ini)',
                count: occupiedTodayCount,
                pct: occTodayPct,
                barColor: 'bg-indigo-600',
              },
              {
                label: 'Menunggu Pembayaran',
                count: pendingCount,
                pct: bookings.length > 0 ? Math.round((pendingCount / bookings.length) * 100) : 0,
                barColor: 'bg-amber-500',
              },
              {
                label: 'Perawatan (Maintenance)',
                count: maintenanceCount,
                pct: rooms.length > 0 ? Math.round((maintenanceCount / rooms.length) * 100) : 0,
                barColor: 'bg-slate-400',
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
                  pillCls: 'bg-amber-50 text-amber-700 border border-amber-200',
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
                  pillCls: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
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
                pillCls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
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
                  <div className="lg:col-span-8 rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] flex flex-col justify-between">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-medium text-slate-900">
                          Tren {overviewChartMetric === 'occupancy' ? 'Okupansi' : 'Pendapatan'} 7 Hari Terakhir
                        </h2>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Rata-rata 7 hari {avg7DayOcc}% • Puncak {peakDay.occPct}% pada {peakDay.label}
                        </p>
                      </div>

                      <div className="flex gap-1 rounded-xl border border-slate-200/80 bg-slate-50 p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setOverviewChartMetric('occupancy')}
                          className={
                            overviewChartMetric === 'occupancy'
                              ? 'rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 shadow-2xs transition'
                              : 'rounded-lg px-3 py-1 text-slate-600 hover:text-slate-900 transition'
                          }
                        >
                          Okupansi (%)
                        </button>
                        <button
                          type="button"
                          onClick={() => setOverviewChartMetric('revenue')}
                          className={
                            overviewChartMetric === 'revenue'
                              ? 'rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 shadow-2xs transition'
                              : 'rounded-lg px-3 py-1 text-slate-600 hover:text-slate-900 transition'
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
                                d.isToday ? 'font-medium text-slate-900' : 'text-slate-400'
                              }`}
                            >
                              {valueLabel}
                            </span>
                            <div className="relative flex h-36 w-full max-w-[64px] items-end overflow-hidden rounded-xl bg-indigo-50/80">
                              <div
                                className={`w-full rounded-t-xl transition-all duration-300 ${
                                  d.isToday
                                    ? 'bg-gradient-to-t from-indigo-600 to-violet-500'
                                    : 'bg-indigo-200'
                                }`}
                                style={{
                                  height: heightPct > 0 ? `${Math.max(14, heightPct)}%` : '6px',
                                }}
                              />
                            </div>
                            <span
                              className={`text-[11px] ${
                                d.isToday ? 'font-medium text-slate-900' : 'text-slate-500'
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
                  <div className="lg:col-span-4 rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] flex flex-col justify-between space-y-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-medium text-slate-900">
                          Status {rooms.length} Kamar
                        </h2>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Pembaruan langsung inventori kamar
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('rooms')}
                        title="Kelola Kamar"
                        className="text-slate-400 hover:text-slate-900 transition"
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
                            <span className="text-slate-700">{item.label}</span>
                            <span className="text-slate-900 font-medium">
                              {item.count}{' '}
                              <span className="font-normal text-slate-400">({item.pct}%)</span>
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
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

                    <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">
                        {availableRoomsCount} unit siap menerima tamu
                      </span>
                      <button
                        type="button"
                        onClick={() => setTab('rooms')}
                        className="font-medium text-slate-900 hover:underline"
                      >
                        Kelola Kamar →
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bottom Split: Agenda Tamu (7 cols) + Antrean Prioritas (5 cols) */}
                <div className="grid gap-5 lg:grid-cols-12 items-start">
                  {/* Left 7 Cols: Agenda Tamu */}
                  <div className="lg:col-span-7 rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-medium text-slate-900">
                        Agenda Tamu & Reservasi
                      </h2>
                      <div className="flex gap-1 rounded-xl border border-slate-200/80 bg-slate-50 p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setOverviewAgendaTab('upcoming')}
                          className={
                            overviewAgendaTab === 'upcoming'
                              ? 'rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 shadow-2xs transition'
                              : 'rounded-lg px-3 py-1 text-slate-600 hover:text-slate-900 transition'
                          }
                        >
                          Aktif ({activeAgendaBookings.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setOverviewAgendaTab('confirmed')}
                          className={
                            overviewAgendaTab === 'confirmed'
                              ? 'rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 shadow-2xs transition'
                              : 'rounded-lg px-3 py-1 text-slate-600 hover:text-slate-900 transition'
                          }
                        >
                          Lunas ({confirmedAgendaBookings.length})
                        </button>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100">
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
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-medium text-indigo-700">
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
                                  <span className="font-medium text-slate-900 truncate">
                                    {b.user.fullName}
                                  </span>
                                  <span className="text-indigo-600">• {tierText}</span>
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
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
                                  ? 'rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-sm shadow-indigo-600/20 px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-95 transition'
                                  : 'rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-50 transition'
                              }
                            >
                              {idx === 0 && b.status === 'PENDING' ? 'Tindak Lanjut' : 'Lihat Detail'}
                            </button>
                          </div>
                        );
                      })}
                      {agendaList.length === 0 && (
                        <div className="py-8 text-center text-xs text-slate-400">
                          Belum ada agenda reservasi pada kategori ini.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right 5 Cols: Antrean Prioritas & VIP */}
                  <div className="lg:col-span-5 rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-medium text-slate-900">
                          Antrean Prioritas & VIP
                        </h2>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {pendingCount} menunggu bayar • {reviews.length} ulasan masuk
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('guests')}
                        className="text-xs font-medium text-slate-900 hover:underline"
                      >
                        Semua Tamu
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {priorityItems.map((item) => (
                        <div
                          key={item.id}
                          onClick={item.onClick}
                          className="card-3d cursor-pointer flex items-center justify-between gap-3 rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 px-4 py-3 hover:border-indigo-400"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-900 truncate">
                              {item.title}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 truncate">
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
                        <div className="rounded-xl border-[1.5px] border-dashed border-indigo-200/80 bg-slate-50 py-8 text-center text-xs text-slate-400">
                          Semua reservasi dan antrean tamu telah tertangani.
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Log Aktivitas Admin (Audit Trail) */}
                <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-medium text-slate-900">
                        Log Aktivitas Admin
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Catatan operasional terbaru pada kamar, reservasi, dan housekeeping.
                      </p>
                    </div>
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-medium text-indigo-700">
                      Audit Trail
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {bookings.slice(0, 4).map((bk) => (
                      <div key={bk.id} className="flex items-center justify-between py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="h-2 w-2 rounded-full bg-indigo-500" />
                          <span className="text-slate-700">
                            Reservasi <span className="font-medium text-slate-900">Kamar {bk.room.roomNumber}</span> oleh{' '}
                            <span className="font-medium text-slate-900">{bk.user.fullName}</span> ({bk.status})
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatDateShort(bk.checkIn)}
                        </span>
                      </div>
                    ))}
                    {bookings.length === 0 && (
                      <div className="py-4 text-center text-slate-400">
                        Belum ada aktivitas operasional tercatat.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB: GUESTS (LIST OR FULL DETAIL VIEW) ==================== */}
          {tab === 'guests' && (() => {
            const detailGuest = detailGuestId
              ? guests.find((g) => g.id === detailGuestId) ?? null
              : null;

            if (detailGuest) {
              const meta = getGuestMeta(detailGuest);
              const latest = meta.lastBooking;
              const extraCharges = extraChargesByGuest[detailGuest.id] ?? [];
              const extraTotal = extraCharges.reduce((sum, item) => sum + item.amount, 0);
              const baseFolioBookings = meta.guestBookings.filter(
                (b) => b.status !== 'CANCELLED',
              );
              const baseFolioTotal = baseFolioBookings.reduce(
                (sum, b) => sum + b.totalPrice,
                0,
              );
              const runningFolioTotal = baseFolioTotal + extraTotal;

              const defaultConcierge: ConciergeNote[] = latest
                ? [
                    {
                      id: `auto-checkin-${latest.id}`,
                      title: `Persiapan Kamar ${latest.room.roomNumber} (${latest.room.type})`,
                      detail: `Check-in ${formatDateShort(latest.checkIn)} • 14:00 WIB`,
                      status: latest.status === 'CONFIRMED' ? 'Selesai' : 'Terjadwal',
                    },
                    {
                      id: `auto-welcome-${latest.id}`,
                      title: 'Welcome Drink & Kartu Kunci Kamar',
                      detail: `Disiapkan untuk ${detailGuest.fullName}`,
                      status: 'Selesai',
                    },
                  ]
                : [];
              const conciergeItems = conciergeByGuest[detailGuest.id] ?? defaultConcierge;

              const handleDownloadGuestFolio = () => {
                const header = 'Tanggal,Keterangan,Kategori,Nominal\n';
                const rows = [
                  ...baseFolioBookings.map(
                    (b) =>
                      `"${formatDateShort(b.checkIn)}","Akomodasi Kamar ${b.room.roomNumber} (${b.room.type}) - ${calcNights(b.checkIn, b.checkOut)} Malam","Kamar",${b.totalPrice}`,
                  ),
                  ...extraCharges.map(
                    (c) => `"${c.date}","${c.description}","${c.category}",${c.amount}`,
                  ),
                ].join('\n');
                const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `folio-${detailGuest.fullName.toLowerCase().replace(/\s+/g, '-')}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              };

              const handleAddChargeSubmit = async (e: React.FormEvent) => {
                e.preventDefault();
                const amountNum = Number(newChargeAmount);
                if (!newChargeDesc.trim() || Number.isNaN(amountNum) || amountNum <= 0) return;
                try {
                  const created = await apiFetch<ExtraCharge>(
                    `/auth/users/${detailGuest.id}/charges`,
                    {
                      method: 'POST',
                      body: JSON.stringify({
                        date: formatDateShort(new Date().toISOString()),
                        description: newChargeDesc.trim(),
                        category: newChargeCat,
                        amount: amountNum,
                      }),
                    },
                  );
                  setExtraChargesByGuest((prev) => ({
                    ...prev,
                    [detailGuest.id]: [...(prev[detailGuest.id] ?? []), created],
                  }));
                  setNewChargeDesc('');
                  setNewChargeAmount('');
                  setShowAddCharge(false);
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Gagal menyimpan biaya tambahan');
                }
              };

              const handleAddConciergeSubmit = async (e: React.FormEvent) => {
                e.preventDefault();
                if (!newConciergeTitle.trim()) return;
                try {
                  const created = await apiFetch<ConciergeNote>(
                    `/auth/users/${detailGuest.id}/concierge`,
                    {
                      method: 'POST',
                      body: JSON.stringify({
                        title: newConciergeTitle.trim(),
                        detail:
                          newConciergeDetail.trim() ||
                          `${formatDateShort(new Date().toISOString())} • Dicatat Front Office`,
                      }),
                    },
                  );
                  setConciergeByGuest((prev) => ({
                    ...prev,
                    [detailGuest.id]: [created, ...(prev[detailGuest.id] ?? defaultConcierge)],
                  }));
                  setNewConciergeTitle('');
                  setNewConciergeDetail('');
                  setShowAddConcierge(false);
                } catch (err) {
                  setError(
                    err instanceof Error ? err.message : 'Gagal menyimpan permintaan concierge',
                  );
                }
              };

              const toggleConciergeStatus = async (itemId: string) => {
                if (!itemId.startsWith('auto-')) {
                  try {
                    const updated = await apiFetch<ConciergeNote>(
                      `/auth/concierge/${itemId}`,
                      { method: 'PATCH' },
                    );
                    setConciergeByGuest((prev) => ({
                      ...prev,
                      [detailGuest.id]: (prev[detailGuest.id] ?? defaultConcierge).map((item) =>
                        item.id === itemId ? updated : item,
                      ),
                    }));
                    return;
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : 'Gagal memperbarui status concierge',
                    );
                    return;
                  }
                }
                setConciergeByGuest((prev) => {
                  const current = prev[detailGuest.id] ?? defaultConcierge;
                  return {
                    ...prev,
                    [detailGuest.id]: current.map((item) =>
                      item.id === itemId
                        ? {
                            ...item,
                            status: item.status === 'Terjadwal' ? 'Selesai' : 'Terjadwal',
                          }
                        : item,
                    ),
                  };
                });
              };

              const categoryBadge = (cat: string) => {
                if (cat === 'Transport') return 'bg-sky-50 text-sky-700 border-sky-200';
                if (cat === 'F&B') return 'bg-amber-50 text-amber-700 border-amber-200';
                if (cat === 'Spa & Lainnya') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
                return 'bg-indigo-50 text-indigo-700 border-indigo-200';
              };

              return (
                <div className="space-y-5">
                  {/* Top Back Link & Profile Hero Strip */}
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setDetailGuestId(null)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-600 transition"
                    >
                      ← Kembali ke Data Tamu
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-[1.5px] border-indigo-200 bg-white px-6 py-4 shadow-[0_2px_10px_rgba(79,70,229,0.05)]">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-base font-medium text-indigo-700">
                          {meta.initials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-xl font-medium tracking-tight text-slate-900">
                              {detailGuest.fullName}
                            </h1>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${meta.tier.pill}`}
                            >
                              {meta.tier.isVip ? '★ ' : ''}
                              {meta.tier.label}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                                latest && latest.status !== 'CANCELLED'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                              }`}
                            >
                              {latest && latest.status === 'CONFIRMED'
                                ? 'Aktif / Lunas'
                                : latest
                                  ? 'Reservasi Pending'
                                  : 'Terdaftar'}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-slate-500 truncate">
                            {meta.code} •{' '}
                            {latest
                              ? `Kamar ${latest.room.roomNumber} (${latest.room.type})`
                              : 'Belum ada kamar'}{' '}
                            • {detailGuest.email}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-medium text-slate-700 hover:bg-slate-50 transition"
                        >
                          <svg className="h-3.5 w-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                            <path d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" />
                            <rect x="6" y="14" width="12" height="8" />
                          </svg>
                          Cetak Folio
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadGuestFolio}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 font-medium text-white shadow-sm shadow-indigo-600/20 hover:opacity-95 transition"
                        >
                          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
                          </svg>
                          Unduh Folio
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Row 1: 4 Executive Guest KPI Cards */}
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <KpiCard
                      title="Kamar Saat Ini"
                      value={latest ? latest.room.roomNumber : '—'}
                      hint={latest ? `${latest.room.type} • ${hotelName}` : 'Belum ada kamar'}
                      outlineTone="sky"
                      icon={
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                          <path d="M3 7v11m0-4h18m0 4v-8a2 2 0 00-2-2H5a2 2 0 00-2 2m4-3h2m4 0h2" />
                        </svg>
                      }
                    />
                    <KpiCard
                      title="Periode Menginap"
                      value={
                        latest ? `${calcNights(latest.checkIn, latest.checkOut)} Malam` : '0 Malam'
                      }
                      hint={
                        latest
                          ? `${formatDateShort(latest.checkIn)} – ${formatDateShort(latest.checkOut)}`
                          : 'Belum menginap'
                      }
                      outlineTone="amber"
                      icon={
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                          <rect x="3" y="4" width="18" height="18" rx="2" />
                          <path d="M16 2v4M8 2v4M3 10h18" />
                        </svg>
                      }
                    />
                    <KpiCard
                      title="Total Folio Berjalan"
                      value={formatCompactRp(runningFolioTotal)}
                      hint={
                        meta.confirmedGuestBookings.length > 0 ? 'Terjamin • Lunas' : 'Menunggu bayar'
                      }
                      hintHighlight={meta.confirmedGuestBookings.length > 0}
                      outlineTone="emerald"
                      icon={
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                          <rect x="2" y="5" width="20" height="14" rx="2" />
                          <path d="M2 10h20" />
                        </svg>
                      }
                    />
                    <KpiCard
                      title="Total Kunjungan"
                      value={`${detailGuest._count.bookings}x Menginap`}
                      hint={`LTV ${formatCompactRp(meta.totalSpend)}`}
                      outlineTone="bronze"
                      icon={
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                          <circle cx="12" cy="8" r="5" />
                          <path d="M8.5 14L7 22l5-3 5 3-1.5-8" />
                        </svg>
                      }
                    />
                  </div>

                  {/* Row 2: Left 8 Cols (Tabs + Detail + Folio Table) + Right 4 Cols (Identity + Concierge) */}
                  <div className="grid gap-5 lg:grid-cols-12 items-start">
                    <div className="lg:col-span-8 space-y-4">
                      {/* 3-Tab Switcher */}
                      <div className="flex flex-wrap gap-1 w-fit rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 text-xs">
                        {(
                          [
                            { id: 'folio', label: 'Rincian Menginap & Folio' },
                            { id: 'preferences', label: 'Preferensi & Catatan' },
                            {
                              id: 'history',
                              label: `Riwayat Kunjungan (${meta.guestBookings.length})`,
                            },
                          ] as const
                        ).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setGuestDetailTab(t.id)}
                            className={
                              guestDetailTab === t.id
                                ? 'rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 font-medium text-slate-900 shadow-2xs transition'
                                : 'rounded-lg px-3.5 py-1.5 text-slate-600 hover:text-slate-900 transition'
                            }
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>

                      {guestDetailTab === 'folio' && (
                        <div className="space-y-4">
                          {/* Card 1: Detail Reservasi Aktif */}
                          <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-4">
                            <div className="flex items-center justify-between">
                              <h2 className="text-sm font-medium text-slate-900">
                                Detail Reservasi Terkini
                              </h2>
                              {latest && (
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                                    getBookingStatusStyle(latest.status).cls
                                  }`}
                                >
                                  {getBookingStatusStyle(latest.status).label}
                                </span>
                              )}
                            </div>

                            {latest ? (
                              <div className="grid gap-4 sm:grid-cols-3 text-xs">
                                <div>
                                  <div className="text-[11px] text-slate-400">Check-in</div>
                                  <div className="mt-0.5 font-medium text-slate-900">
                                    {formatDateShort(latest.checkIn)} • 14:00 WIB
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-400">Check-out</div>
                                  <div className="mt-0.5 font-medium text-slate-900">
                                    {formatDateShort(latest.checkOut)} • 12:00 WIB
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-400">Kamar & Tipe</div>
                                  <div className="mt-0.5 font-medium text-slate-900">
                                    Kamar {latest.room.roomNumber} ({latest.room.type})
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-400">Kode Reservasi</div>
                                  <div className="mt-0.5 font-medium text-slate-900">
                                    #{latest.id.slice(-8).toUpperCase()}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-400">Durasi Menginap</div>
                                  <div className="mt-0.5 font-medium text-slate-900">
                                    {calcNights(latest.checkIn, latest.checkOut)} Malam
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-400">Sarapan & Pajak</div>
                                  <div className="mt-0.5 font-medium text-emerald-700">
                                    Termasuk Paket Kamar
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="rounded-xl border-[1.5px] border-dashed border-indigo-200/80 bg-slate-50 py-6 text-center text-xs text-slate-400">
                                Tamu ini belum memiliki reservasi kamar aktif maupun terdahulu.
                              </div>
                            )}
                          </div>

                          {/* Card 2: Rincian Tagihan & Folio */}
                          <div className="overflow-hidden rounded-2xl border-[1.5px] border-indigo-200 bg-white shadow-[0_2px_10px_rgba(79,70,229,0.05)]">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                              <h2 className="text-sm font-medium text-slate-900">
                                Rincian Tagihan & Folio
                              </h2>
                              <button
                                type="button"
                                onClick={() => setShowAddCharge((v) => !v)}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition"
                              >
                                {showAddCharge ? 'Tutup Form' : '+ Tambah Biaya'}
                              </button>
                            </div>

                            {showAddCharge && (
                              <form
                                onSubmit={handleAddChargeSubmit}
                                className="grid gap-2.5 sm:grid-cols-12 border-b border-slate-100 bg-indigo-50/40 px-5 py-3 text-xs items-end"
                              >
                                <div className="sm:col-span-5">
                                  <label className="block text-[10px] text-slate-500 mb-1">
                                    Keterangan Layanan / Transaksi
                                  </label>
                                  <input
                                    required
                                    value={newChargeDesc}
                                    onChange={(e) => setNewChargeDesc(e.target.value)}
                                    placeholder="Mis. Fine Dining / Airport Shuttle"
                                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                                  />
                                </div>
                                <div className="sm:col-span-3">
                                  <label className="block text-[10px] text-slate-500 mb-1">
                                    Kategori
                                  </label>
                                  <select
                                    value={newChargeCat}
                                    onChange={(e) =>
                                      setNewChargeCat(e.target.value as ExtraCharge['category'])
                                    }
                                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                                  >
                                    <option value="F&B">F&B</option>
                                    <option value="Transport">Transport</option>
                                    <option value="Spa & Lainnya">Spa & Lainnya</option>
                                    <option value="Kamar">Kamar</option>
                                  </select>
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="block text-[10px] text-slate-500 mb-1">
                                    Nominal (Rp)
                                  </label>
                                  <input
                                    required
                                    type="number"
                                    min={1000}
                                    value={newChargeAmount}
                                    onChange={(e) => setNewChargeAmount(e.target.value)}
                                    placeholder="250000"
                                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                                  />
                                </div>
                                <div className="sm:col-span-2">
                                  <button
                                    type="submit"
                                    className="w-full rounded-lg bg-indigo-600 py-1.5 font-medium text-white hover:bg-indigo-700 transition"
                                  >
                                    Tambah
                                  </button>
                                </div>
                              </form>
                            )}

                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-slate-100 bg-slate-50 text-[11px] text-slate-500">
                                <tr>
                                  <th className="px-5 py-3 font-medium">Tanggal</th>
                                  <th className="px-5 py-3 font-medium">Keterangan Transaksi</th>
                                  <th className="px-5 py-3 font-medium">Kategori</th>
                                  <th className="px-5 py-3 font-medium text-right">Nominal</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {baseFolioBookings.map((b) => (
                                  <tr key={b.id} className="hover:bg-slate-50/70 transition">
                                    <td className="px-5 py-3 text-slate-500">
                                      {formatDateShort(b.checkIn)}
                                    </td>
                                    <td className="px-5 py-3 font-medium text-slate-900">
                                      Akomodasi Kamar {b.room.roomNumber} ({b.room.type}) •{' '}
                                      {calcNights(b.checkIn, b.checkOut)} Malam
                                    </td>
                                    <td className="px-5 py-3">
                                      <span
                                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${categoryBadge(
                                          'Kamar',
                                        )}`}
                                      >
                                        Kamar
                                      </span>
                                    </td>
                                    <td className="px-5 py-3 text-right font-medium text-slate-900">
                                      Rp {b.totalPrice.toLocaleString('id-ID')}
                                    </td>
                                  </tr>
                                ))}

                                {extraCharges.map((c) => (
                                  <tr key={c.id} className="hover:bg-slate-50/70 transition">
                                    <td className="px-5 py-3 text-slate-500">{c.date}</td>
                                    <td className="px-5 py-3 font-medium text-slate-900">
                                      {c.description}
                                    </td>
                                    <td className="px-5 py-3">
                                      <span
                                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${categoryBadge(
                                          c.category,
                                        )}`}
                                      >
                                        {c.category}
                                      </span>
                                    </td>
                                    <td className="px-5 py-3 text-right font-medium text-slate-900">
                                      Rp {c.amount.toLocaleString('id-ID')}
                                    </td>
                                  </tr>
                                ))}

                                {baseFolioBookings.length === 0 && extraCharges.length === 0 && (
                                  <tr>
                                    <td
                                      colSpan={4}
                                      className="px-5 py-8 text-center text-slate-400"
                                    >
                                      Belum ada rincian tagihan pada folio tamu ini.
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>

                            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3.5 text-xs">
                              <span className="font-medium text-slate-700">
                                Total Folio Berjalan (Termasuk Sarapan & Pajak)
                              </span>
                              <span className="text-base font-medium text-indigo-600">
                                Rp {runningFolioTotal.toLocaleString('id-ID')}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {guestDetailTab === 'preferences' && (
                        <div className="space-y-4">
                          <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-4">
                            <h2 className="text-sm font-medium text-slate-900">
                              Ringkasan Loyalitas & Statistik Tamu
                            </h2>
                            <div className="grid gap-3 sm:grid-cols-3 text-xs">
                              <div className="rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-3.5">
                                <div className="text-[10px] text-slate-400">Total Akumulasi Malam</div>
                                <div className="mt-1 text-base font-medium text-slate-900">
                                  {meta.totalNights} Malam
                                </div>
                              </div>
                              <div className="rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-3.5">
                                <div className="text-[10px] text-slate-400">Rata-rata / Kunjungan</div>
                                <div className="mt-1 text-base font-medium text-indigo-600">
                                  {meta.confirmedGuestBookings.length > 0
                                    ? formatCompactRp(
                                        Math.round(
                                          meta.totalSpend / meta.confirmedGuestBookings.length,
                                        ),
                                      )
                                    : 'Rp 0'}
                                </div>
                              </div>
                              <div className="rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-3.5">
                                <div className="text-[10px] text-slate-400">Status Keanggotaan</div>
                                <div className="mt-1 text-base font-medium text-slate-900">
                                  {meta.tier.label}
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-3 text-xs">
                            <label className="block text-sm font-medium text-slate-900">
                              Catatan & Preferensi Front Office
                            </label>
                            <textarea
                              rows={4}
                              value={guestNotesById[detailGuest.id] ?? ''}
                              onChange={(e) =>
                                setGuestNotesById((prev) => ({
                                  ...prev,
                                  [detailGuest.id]: e.target.value,
                                }))
                              }
                              placeholder="Mis. Menyukai kamar lantai tenang, bantal tambahan bulu angsa, alergi seafood..."
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                            />
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] text-slate-400">
                                {savingNoteId === detailGuest.id
                                  ? 'Catatan tersimpan ✓'
                                  : 'Simpan catatan agar tetap ada setelah refresh.'}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await apiFetch(`/auth/users/${detailGuest.id}/notes`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({
                                        notes: guestNotesById[detailGuest.id] ?? '',
                                      }),
                                    });
                                    setSavingNoteId(detailGuest.id);
                                    setTimeout(() => setSavingNoteId(null), 1800);
                                  } catch (err) {
                                    setError(
                                      err instanceof Error ? err.message : 'Gagal menyimpan catatan',
                                    );
                                  }
                                }}
                                className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-1.5 text-xs font-medium text-white shadow-sm hover:opacity-95 transition"
                              >
                                Simpan Catatan
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {guestDetailTab === 'history' && (
                        <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-3">
                          <div className="flex items-center justify-between">
                            <h2 className="text-sm font-medium text-slate-900">
                              Riwayat Seluruh Reservasi
                            </h2>
                            <span className="text-xs text-slate-400">
                              {meta.guestBookings.length} catatan
                            </span>
                          </div>
                          <div className="space-y-2.5 text-xs">
                            {meta.guestBookings.map((b) => {
                              const st = getBookingStatusStyle(b.status);
                              return (
                                <div
                                  key={b.id}
                                  onClick={() => {
                                    setInspectedBookingId(b.id);
                                    setDetailGuestId(null);
                                    setTab('bookings');
                                  }}
                                  className="card-3d cursor-pointer flex items-center justify-between rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-3.5 hover:border-indigo-400"
                                >
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-medium text-slate-900">
                                        Kamar {b.room.roomNumber} ({b.room.type})
                                      </span>
                                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] text-slate-500">
                                        {calcNights(b.checkIn, b.checkOut)} Malam
                                      </span>
                                    </div>
                                    <div className="mt-0.5 text-[11px] text-slate-500">
                                      {formatDateShort(b.checkIn)} – {formatDateShort(b.checkOut)}
                                    </div>
                                  </div>
                                  <div className="text-right space-y-1">
                                    <div className="font-medium text-indigo-600">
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
                              <div className="rounded-xl border-[1.5px] border-dashed border-indigo-200/80 bg-slate-50 py-8 text-center text-slate-400">
                                Tamu ini belum memiliki riwayat kunjungan.
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right 4 Cols: Identitas & Kontak + Permintaan Concierge */}
                    <div className="lg:col-span-4 space-y-5">
                      <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-3">
                        <h2 className="text-sm font-medium text-slate-900">
                          Identitas & Kontak
                        </h2>
                        <div className="divide-y divide-slate-100 text-xs">
                          <div className="flex items-center justify-between py-2.5">
                            <span className="text-slate-400">Telepon</span>
                            <span className="font-medium text-slate-900">
                              {detailGuest.phone ?? 'Belum diisi'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 py-2.5">
                            <span className="text-slate-400 shrink-0">Email</span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(detailGuest.email);
                                setCopiedEmail(true);
                                setTimeout(() => setCopiedEmail(false), 1800);
                              }}
                              title="Klik untuk salin email"
                              className="font-medium text-indigo-600 hover:underline truncate"
                            >
                              {copiedEmail ? 'Email Tersalin ✓' : detailGuest.email}
                            </button>
                          </div>
                          <div className="flex items-center justify-between py-2.5">
                            <span className="text-slate-400">Bergabung</span>
                            <span className="font-medium text-slate-900">{meta.joinDate}</span>
                          </div>
                          <div className="flex items-center justify-between py-2.5">
                            <span className="text-slate-400">Kode Member</span>
                            <span className="font-medium text-slate-900">{meta.code}</span>
                          </div>
                          <div className="flex items-center justify-between py-2.5">
                            <span className="text-slate-400">Jaminan & Status</span>
                            <span className="font-medium text-emerald-700">
                              {meta.confirmedGuestBookings.length > 0
                                ? 'Terjamin • Lunas'
                                : detailGuest.role === 'ADMIN'
                                  ? 'Administrator'
                                  : 'Terdaftar'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-3.5">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-medium text-slate-900">
                            Permintaan Concierge
                          </h2>
                          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                            {conciergeItems.length}
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {conciergeItems.map((c) => (
                            <div
                              key={c.id}
                              onClick={() => toggleConciergeStatus(c.id)}
                              title="Klik untuk ubah status Terjadwal / Selesai"
                              className="card-3d cursor-pointer flex items-start justify-between gap-2.5 rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-3.5 hover:border-indigo-400"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-slate-900 truncate">
                                  {c.title}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500">
                                  {c.detail}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                  c.status === 'Selesai'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-amber-200 bg-amber-50 text-amber-700'
                                }`}
                              >
                                {c.status}
                              </span>
                            </div>
                          ))}

                          {conciergeItems.length === 0 && (
                            <div className="rounded-xl border-[1.5px] border-dashed border-indigo-200/80 bg-slate-50 py-5 text-center text-[11px] text-slate-400">
                              Belum ada permintaan concierge.
                            </div>
                          )}
                        </div>

                        {showAddConcierge ? (
                          <form
                            onSubmit={handleAddConciergeSubmit}
                            className="space-y-2 rounded-xl border-[1.5px] border-indigo-200/80 bg-indigo-50/40 p-3 text-xs"
                          >
                            <input
                              required
                              value={newConciergeTitle}
                              onChange={(e) => setNewConciergeTitle(e.target.value)}
                              placeholder="Judul permintaan (mis. Jemput Bandara)"
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                            />
                            <input
                              value={newConciergeDetail}
                              onChange={(e) => setNewConciergeDetail(e.target.value)}
                              placeholder="Jam / Catatan petugas (opsional)"
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setShowAddConcierge(false)}
                                className="flex-1 rounded-lg border border-slate-200 bg-white py-1.5 font-medium text-slate-600"
                              >
                                Batal
                              </button>
                              <button
                                type="submit"
                                className="flex-1 rounded-lg bg-indigo-600 py-1.5 font-medium text-white hover:bg-indigo-700"
                              >
                                Simpan
                              </button>
                            </div>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowAddConcierge(true)}
                            className="w-full rounded-xl border border-slate-200 bg-white py-2 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition"
                          >
                            + Tambah Permintaan
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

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
                      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 text-xs">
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
                                ? 'rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 shadow-2xs transition'
                                : 'rounded-lg px-3 py-1 text-slate-600 hover:text-slate-900 transition'
                            }
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <div className="text-xs text-slate-500">
                        Total cocok:{' '}
                        <span className="font-medium text-slate-900">
                          {filteredGuests.length} akun
                        </span>
                      </div>
                    </div>

                    {/* Table Container */}
                    <div className="overflow-hidden rounded-2xl border-[1.5px] border-indigo-200 bg-white shadow-[0_2px_10px_rgba(79,70,229,0.05)]">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[11px] text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-medium">Tamu & Keanggotaan</th>
                            <th className="px-4 py-3 font-medium">Kamar / Transaksi</th>
                            <th className="px-4 py-3 font-medium">Periode & Gabung</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 font-medium text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {pagedGuests.map((g) => {
                            const meta = getGuestMeta(g);
                            const isSelected = activeGuest?.id === g.id;
                            return (
                              <tr
                                key={g.id}
                                onClick={() => setInspectedGuestId(g.id)}
                                className={`cursor-pointer transition ${
                                  isSelected ? 'bg-indigo-50/60' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[11px] font-medium text-indigo-700">
                                      {meta.initials}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-medium text-slate-900 truncate">
                                        {g.fullName}
                                      </div>
                                      <div className="text-[11px] text-slate-400 truncate">
                                        <span className="text-indigo-600">{meta.tier.shortLabel}</span> •{' '}
                                        {meta.code}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  {meta.lastBooking ? (
                                    <>
                                      <div className="text-slate-900">
                                        Kamar {meta.lastBooking.room.roomNumber}
                                      </div>
                                      <div className="text-[11px] text-slate-400">
                                        {meta.lastBooking.room.type} • {g._count.bookings}x pesan
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <div className="text-slate-500">Belum ada kamar</div>
                                      <div className="text-[11px] text-slate-400">0 reservasi</div>
                                    </>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  {meta.lastBooking ? (
                                    <>
                                      <div className="text-slate-900">
                                        {formatDateShort(meta.lastBooking.checkIn)}
                                      </div>
                                      <div className="text-[11px] text-slate-400">
                                        {calcNights(
                                          meta.lastBooking.checkIn,
                                          meta.lastBooking.checkOut,
                                        )}{' '}
                                        malam
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <div className="text-slate-900">{meta.joinDate}</div>
                                      <div className="text-[11px] text-slate-400">Tanggal daftar</div>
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
                                      setDetailGuestId(g.id);
                                      setGuestDetailTab('folio');
                                      setShowAddCharge(false);
                                      setShowAddConcierge(false);
                                    }}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-indigo-500 hover:text-indigo-700 transition"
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
                              <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                                Tidak ada data tamu yang sesuai filter.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>

                      {/* Table Pagination Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-4 py-3 text-[11px] text-slate-500">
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
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-45 transition"
                          >
                            Sebelumnya
                          </button>
                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setGuestPage((p) => Math.min(totalPages, p + 1))}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-45 transition"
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
                      <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-4">
                        <div className="flex items-center gap-3.5">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-medium text-indigo-700">
                            {activeMeta.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="text-base font-medium text-slate-900 truncate">
                              {activeGuest.fullName}
                            </div>
                            <div className="text-xs font-medium text-indigo-600">
                              {activeMeta.tier.isVip ? '★ ' : ''}
                              {activeMeta.tier.label}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {activeMeta.code} •{' '}
                              {activeMeta.lastBooking
                                ? `Kamar ${activeMeta.lastBooking.room.roomNumber}`
                                : 'Belum Menginap'}
                            </div>
                          </div>
                        </div>

                        {/* Internal Sub-Tabs */}
                        <div className="grid grid-cols-3 gap-1 rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-1 text-xs">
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
                                  ? 'rounded-lg border border-slate-200 bg-white py-1.5 font-medium text-slate-900 shadow-2xs transition'
                                  : 'rounded-lg py-1.5 text-slate-600 hover:text-slate-900 transition'
                              }
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>

                        {inspectorTab === 'profil' && (
                          <div className="space-y-4">
                            {/* Warm Linen Summary Box */}
                            <div className="grid grid-cols-2 gap-3.5 rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-3.5 text-xs">
                              <div>
                                <div className="text-[10px] text-slate-400">Check-in Terakhir</div>
                                <div className="mt-0.5 font-medium text-slate-900">
                                  {activeMeta.lastBooking
                                    ? formatDateShort(activeMeta.lastBooking.checkIn)
                                    : '-'}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] text-slate-400">Check-out Terakhir</div>
                                <div className="mt-0.5 font-medium text-slate-900">
                                  {activeMeta.lastBooking
                                    ? formatDateShort(activeMeta.lastBooking.checkOut)
                                    : '-'}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] text-slate-400">Tipe Kamar</div>
                                <div className="mt-0.5 font-medium text-slate-900">
                                  {activeMeta.lastBooking
                                    ? activeMeta.lastBooking.room.type
                                    : 'Belum Ada'}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] text-slate-400">Total Folio</div>
                                <div className="mt-0.5 font-medium text-slate-900">
                                  Rp {activeMeta.totalSpend.toLocaleString('id-ID')}
                                </div>
                              </div>
                            </div>

                            {/* Contact Hairline Rows */}
                            <div className="divide-y divide-slate-100 text-xs">
                              <div className="flex items-center justify-between py-2.5">
                                <span className="text-slate-400">Telepon</span>
                                <span className="font-medium text-slate-900">
                                  {activeGuest.phone ?? 'Belum diisi'}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 py-2.5">
                                <span className="text-slate-400 shrink-0">Email</span>
                                <span className="font-medium text-slate-900 truncate">
                                  {activeGuest.email}
                                </span>
                              </div>
                              <div className="flex items-center justify-between py-2.5">
                                <span className="text-slate-400">Bergabung</span>
                                <span className="font-medium text-emerald-700">
                                  Terdaftar • {activeMeta.joinDate}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {inspectorTab === 'statistik' && (
                          <div className="space-y-2.5 rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-4 text-xs">
                            <div className="flex justify-between">
                              <span className="text-slate-500">Total Reservasi</span>
                              <span className="font-medium text-slate-900">
                                {activeGuest._count.bookings} kali
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Transaksi Lunas</span>
                              <span className="font-medium text-emerald-700">
                                {activeMeta.confirmedGuestBookings.length} transaksi
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Total Lama Menginap</span>
                              <span className="font-medium text-slate-900">
                                {activeMeta.totalNights} malam
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Role Akun</span>
                              <span className="font-medium text-indigo-600">{activeGuest.role}</span>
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
                                  className="flex items-center justify-between rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-3"
                                >
                                  <div>
                                    <div className="font-medium text-slate-900">
                                      Kamar {b.room.roomNumber} ({b.room.type})
                                    </div>
                                    <div className="text-[10px] text-slate-400">
                                      {formatDateShort(b.checkIn)} – {formatDateShort(b.checkOut)}
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <div className="font-medium text-slate-900">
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
                              <div className="rounded-xl border-[1.5px] border-dashed border-indigo-200/80 py-6 text-center text-slate-400">
                                Belum memiliki riwayat reservasi.
                              </div>
                            )}
                          </div>
                        )}

                        {/* Bottom Inspector Actions */}
                        <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailGuestId(activeGuest.id);
                              setGuestDetailTab('folio');
                              setShowAddCharge(false);
                              setShowAddConcierge(false);
                            }}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-sm shadow-indigo-600/20 py-2.5 font-medium text-white hover:opacity-95 transition"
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
                            className="rounded-xl border border-slate-200 bg-white py-2.5 font-medium text-slate-900 hover:bg-slate-50 transition"
                          >
                            {copiedEmail ? 'Email Tersalin ✓' : 'Salin Email'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border-[1.5px] border-dashed border-indigo-200 bg-white p-8 text-center text-xs text-slate-400">
                        Pilih tamu di tabel untuk melihat profil detail.
                      </div>
                    )}
                  </div>
                </div>

                {/* Kalender Okupansi Kamar (7 Hari ke Depan) */}
                <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-medium text-slate-900">
                        Kalender Okupansi Kamar (7 Hari)
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Pantau jadwal kamar terisi dan ketersediaan unit dalam sepekan.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" /> Terisi
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 border border-emerald-300" /> Kosong
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-[11px] text-slate-400">
                          <th className="py-2 pr-4 font-medium">Kamar</th>
                          {Array.from({ length: 7 }).map((_, idx) => {
                            const d = new Date();
                            d.setDate(d.getDate() + idx);
                            return (
                              <th key={idx} className="py-2 px-2 text-center font-medium">
                                {d.toLocaleDateString('id-ID', {
                                  weekday: 'short',
                                  day: '2-digit',
                                })}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rooms.slice(0, 8).map((rm) => (
                          <tr key={rm.id}>
                            <td className="py-2 pr-4 font-medium text-slate-800 whitespace-nowrap">
                              Kamar {rm.roomNumber}{' '}
                              <span className="text-[10px] font-normal text-slate-400">
                                ({rm.type})
                              </span>
                            </td>
                            {Array.from({ length: 7 }).map((_, idx) => {
                              const day = new Date();
                              day.setHours(12, 0, 0, 0);
                              day.setDate(day.getDate() + idx);
                              const dayTime = day.getTime();
                              const occupied = bookings.some(
                                (bk) =>
                                  bk.room.roomNumber === rm.roomNumber &&
                                  bk.status !== 'CANCELLED' &&
                                  new Date(bk.checkIn).getTime() <= dayTime &&
                                  new Date(bk.checkOut).getTime() > dayTime,
                              );
                              return (
                                <td key={idx} className="py-1.5 px-1.5 text-center">
                                  <div
                                    title={
                                      occupied
                                        ? `Kamar ${rm.roomNumber}: Terisi`
                                        : `Kamar ${rm.roomNumber}: Kosong`
                                    }
                                    className={
                                      occupied
                                        ? 'mx-auto h-5 w-full max-w-[56px] rounded-md bg-indigo-500/90 text-[10px] leading-5 text-white'
                                        : 'mx-auto h-5 w-full max-w-[56px] rounded-md border border-emerald-200 bg-emerald-50/70 text-[10px] leading-5 text-emerald-700'
                                    }
                                  >
                                    {occupied ? 'Terisi' : 'Kosong'}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB: ROOMS ==================== */}
          {tab === 'rooms' && (() => {
            if (editingRoom) {
              const facilityOptions = [
                'Wi-Fi Kecepatan Tinggi',
                'Pemandangan Kota',
                'Smart TV 43"',
                'AC & Pembuat Kopi',
                'Minibar',
                'Sarapan Termasuk',
                'Balkon Pribadi',
              ];
              const currentDesc = editingRoom.description ?? '';
              const activeFacilities = facilityOptions.filter((f) =>
                currentDesc.toLowerCase().includes(f.toLowerCase()),
              );
              const toggleFacility = (fac: string) => {
                const exists = currentDesc.toLowerCase().includes(fac.toLowerCase());
                let nextDesc = currentDesc;
                if (exists) {
                  nextDesc = currentDesc
                    .split(',')
                    .map((s) => s.trim())
                    .filter((s) => s && s.toLowerCase() !== fac.toLowerCase())
                    .join(', ');
                } else {
                  nextDesc = currentDesc.trim()
                    ? `${currentDesc.trim()}, ${fac}`
                    : fac;
                }
                setEditingRoom({ ...editingRoom, description: nextDesc });
              };
              const floorDefault =
                editingRoom.roomNumber.length >= 3
                  ? `Lantai ${editingRoom.roomNumber[0]}`
                  : 'Lantai 1';

              return (
                <form onSubmit={handleSaveEditRoom} className="space-y-5">
                  {/* Top Bar */}
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <button
                        type="button"
                        onClick={() => setEditingRoom(null)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 transition"
                      >
                        <span>←</span> Kembali ke Kelola Kamar
                      </button>
                      <div className="mt-2 flex flex-wrap items-center gap-2.5">
                        <h2 className="text-[22px] font-medium tracking-tight text-slate-900">
                          Edit Kamar {editingRoom.roomNumber}
                        </h2>
                        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                          {editingRoom.type}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            editingRoom.isAvailable
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-amber-200 bg-amber-50 text-amber-700'
                          }`}
                        >
                          {editingRoom.isAvailable ? 'Tersedia' : 'Maintenance'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Perbarui informasi unit kamar, tarif per malam, kapasitas, dan fasilitas.
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setEditingRoom(null)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-medium text-white shadow-sm shadow-indigo-600/20 hover:opacity-95 transition"
                      >
                        <svg
                          className="h-3.5 w-3.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          viewBox="0 0 24 24"
                        >
                          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                          <path d="M17 21v-8H7v8M7 3v5h8" />
                        </svg>
                        Simpan Perubahan
                      </button>
                    </div>
                  </div>

                  {/* Main 12-Col Grid */}
                  <div className="grid gap-5 lg:grid-cols-12 items-start">
                    {/* Left 8 Cols */}
                    <div className="lg:col-span-8 space-y-5">
                      {/* Card 1: Informasi Dasar Unit */}
                      <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-medium text-slate-900">
                              Informasi Dasar Unit
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              Identitas nomor kamar, kategori tipe, dan status operasional.
                            </p>
                          </div>
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                            <svg
                              className="h-4 w-4"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.7"
                              viewBox="0 0 24 24"
                            >
                              <path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4" />
                            </svg>
                          </span>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                              Nomor Kamar
                            </label>
                            <input
                              required
                              value={editingRoom.roomNumber}
                              onChange={(e) =>
                                setEditingRoom({
                                  ...editingRoom,
                                  roomNumber: e.target.value,
                                })
                              }
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                              Tipe Kamar
                            </label>
                            <select
                              value={editingRoom.type}
                              onChange={(e) =>
                                setEditingRoom({
                                  ...editingRoom,
                                  type: e.target.value as Room['type'],
                                })
                              }
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                            >
                              <option value="STANDARD">STANDARD</option>
                              <option value="DELUXE">DELUXE</option>
                              <option value="SUITE">SUITE</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                              Lokasi Lantai
                            </label>
                            <select
                              defaultValue={floorDefault}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                            >
                              <option value="Lantai 1">Lantai 1</option>
                              <option value="Lantai 2">Lantai 2</option>
                              <option value="Lantai 3">Lantai 3</option>
                              <option value="Lantai 4">Lantai 4</option>
                              <option value="Lantai 5">Lantai 5</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                              Status Ketersediaan
                            </label>
                            <select
                              value={editingRoom.isAvailable ? 'available' : 'maintenance'}
                              onChange={(e) =>
                                setEditingRoom({
                                  ...editingRoom,
                                  isAvailable: e.target.value === 'available',
                                })
                              }
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                            >
                              <option value="available">Tersedia</option>
                              <option value="maintenance">Maintenance</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Card 2: Tarif & Kapasitas */}
                      <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-medium text-slate-900">
                              Tarif & Kapasitas
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              Pengaturan harga per malam dan batas tamu per unit.
                            </p>
                          </div>
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                            <svg
                              className="h-4 w-4"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.7"
                              viewBox="0 0 24 24"
                            >
                              <rect x="2" y="6" width="20" height="12" rx="2" />
                              <circle cx="12" cy="12" r="2.5" />
                            </svg>
                          </span>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                              Tarif per Malam (IDR)
                            </label>
                            <div className="relative">
                              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                                Rp
                              </span>
                              <input
                                required
                                type="number"
                                min={100000}
                                step={50000}
                                value={editingRoom.pricePerNight}
                                onChange={(e) =>
                                  setEditingRoom({
                                    ...editingRoom,
                                    pricePerNight: Number(e.target.value),
                                  })
                                }
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                              Kapasitas Maksimal
                            </label>
                            <select
                              value={editingRoom.capacity ?? 2}
                              onChange={(e) =>
                                setEditingRoom({
                                  ...editingRoom,
                                  capacity: Number(e.target.value),
                                })
                              }
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                            >
                              {[1, 2, 3, 4, 5, 6].map((n) => (
                                <option key={n} value={n}>
                                  {n} Tamu
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                              Konfigurasi Tempat Tidur
                            </label>
                            <select
                              defaultValue={
                                editingRoom.type === 'SUITE'
                                  ? '1 King Bed'
                                  : editingRoom.type === 'DELUXE'
                                    ? '1 King Bed'
                                    : '1 Queen Bed'
                              }
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                            >
                              <option value="1 Queen Bed">1 Queen Bed</option>
                              <option value="1 King Bed">1 King Bed</option>
                              <option value="2 Twin Beds">2 Twin Beds</option>
                              <option value="1 King + Sofa Bed">1 King + Sofa Bed</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                              Luas Kamar
                            </label>
                            <input
                              type="text"
                              defaultValue={
                                editingRoom.type === 'SUITE'
                                  ? '54 m²'
                                  : editingRoom.type === 'DELUXE'
                                    ? '38 m²'
                                    : '32 m²'
                              }
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Card 3: Deskripsi & Fasilitas Kamar */}
                      <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-medium text-slate-900">
                              Deskripsi & Fasilitas Kamar
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              Tampil di halaman situs tamu dan kartu detail admin.
                            </p>
                          </div>
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                            <svg
                              className="h-4 w-4"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.7"
                              viewBox="0 0 24 24"
                            >
                              <path d="M4 6h16M4 12h16M4 18h10" />
                            </svg>
                          </span>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                            Deskripsi Singkat
                          </label>
                          <textarea
                            rows={3}
                            value={editingRoom.description ?? ''}
                            onChange={(e) =>
                              setEditingRoom({
                                ...editingRoom,
                                description: e.target.value,
                              })
                            }
                            placeholder="Kamar nyaman dengan pemandangan kota dan Wi-Fi berkecepatan tinggi."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                          />
                        </div>

                        <div>
                          <div className="text-[11px] font-medium text-slate-600 mb-2">
                            Fasilitas Tersedia (Klik untuk ubah)
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {facilityOptions.map((fac) => {
                              const active = activeFacilities.includes(fac);
                              return (
                                <button
                                  key={fac}
                                  type="button"
                                  onClick={() => toggleFacility(fac)}
                                  className={
                                    active
                                      ? 'inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1 text-[11px] font-medium text-white shadow-xs transition'
                                      : 'inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-normal text-slate-600 hover:border-indigo-200 hover:bg-indigo-50/60 transition'
                                  }
                                >
                                  {active && <span>✓</span>}
                                  {fac}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right 4 Cols */}
                    <div className="lg:col-span-4 space-y-5">
                      {/* Card 4: Foto Kamar */}
                      <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-medium text-slate-900">Foto Kamar</h3>
                          <span className="text-[11px] text-slate-400">16:9</span>
                        </div>

                        <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                          {editingRoom.imageUrl ? (
                            <img
                              src={editingRoom.imageUrl}
                              alt={`Kamar ${editingRoom.roomNumber}`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-slate-400">
                              Belum ada foto kamar
                            </div>
                          )}
                        </div>

                        <div className="rounded-xl border border-dashed border-indigo-200 bg-slate-50/70 p-3.5 text-center space-y-2">
                          <div className="text-[11px] font-medium text-slate-700">
                            Tempel URL foto kamar baru
                          </div>
                          <input
                            value={editingRoom.imageUrl ?? ''}
                            onChange={(e) =>
                              setEditingRoom({
                                ...editingRoom,
                                imageUrl: e.target.value,
                              })
                            }
                            placeholder="https://images.unsplash.com/..."
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-800 focus:border-indigo-500 focus:outline-none"
                          />
                          <div className="text-[10px] text-slate-400">
                            JPG, PNG, WebP • Rasio disarankan 16:9
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <label className="col-span-2 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-center text-xs font-medium text-slate-700 hover:bg-slate-50 transition">
                            Ganti Foto
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                if (file.size > 5 * 1024 * 1024) {
                                  setError('Ukuran foto maksimal 5 MB.');
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onload = () => {
                                  if (typeof reader.result === 'string') {
                                    setEditingRoom({
                                      ...editingRoom,
                                      imageUrl: reader.result,
                                    });
                                  }
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingRoom({ ...editingRoom, imageUrl: '' })
                            }
                            className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>

                      {/* Card 5: Pengelolaan Unit */}
                      <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-3">
                        <h3 className="text-sm font-medium text-slate-900">
                          Pengelolaan Unit
                        </h3>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          Menghapus unit akan menonaktifkan kamar dari daftar booking aktif tamu.
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'delete-room',
                              id: editingRoom.id,
                              label: `Kamar ${editingRoom.roomNumber}`,
                            })
                          }
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-600 hover:bg-rose-100 transition"
                        >
                          <span>🗑</span> Hapus Unit Kamar
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              );
            }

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
                      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 text-xs">
                        {(['ALL', 'STANDARD', 'DELUXE', 'SUITE'] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setRoomTypeFilter(t)}
                            className={
                              roomTypeFilter === t
                                ? 'rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 shadow-2xs transition'
                                : 'rounded-lg px-3 py-1 text-slate-600 hover:text-slate-900 transition'
                            }
                          >
                            {t === 'ALL' ? `Semua (${rooms.length})` : t}
                          </button>
                        ))}
                      </div>
                      <span className="text-xs text-slate-500">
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
                            className={`card-3d group cursor-pointer overflow-hidden rounded-2xl bg-white flex flex-col justify-between ${
                              isSelected
                                ? 'border-2 border-indigo-600 ring-2 ring-indigo-500/25 shadow-md'
                                : 'border-[1.5px] border-indigo-200 hover:border-indigo-400 shadow-[0_2px_8px_rgba(79,70,229,0.06)]'
                            }`}
                          >
                            <div>
                              <div className="relative h-36 overflow-hidden bg-slate-100">
                                {r.imageUrl ? (
                                  <img
                                    src={r.imageUrl}
                                    alt={`Kamar ${r.roomNumber}`}
                                    className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                                    Tidak ada foto
                                  </div>
                                )}
                                <span className="absolute left-3 top-3 rounded-full border border-white/70 bg-white/95 px-2.5 py-0.5 text-[10px] font-medium text-indigo-700">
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
                                  <span className="text-sm font-medium text-slate-900">
                                    Kamar {r.roomNumber}
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    Maks. {r.capacity ?? 2} tamu
                                  </span>
                                </div>
                                <div className="mt-1 text-xs font-medium text-indigo-600">
                                  Rp {r.pricePerNight.toLocaleString('id-ID')} / malam
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {filteredRooms.length === 0 && (
                        <div className="col-span-full rounded-2xl border-[1.5px] border-dashed border-indigo-200 bg-white p-10 text-center text-xs text-slate-400">
                          Tidak ada kamar yang cocok dengan filter.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right 4 Cols: Sticky Room Inspector */}
                  <div className="lg:col-span-4 lg:sticky lg:top-0">
                    {activeRoom ? (
                      <div className="overflow-hidden rounded-2xl border-[1.5px] border-indigo-200 bg-white shadow-[0_2px_10px_rgba(79,70,229,0.05)]">
                        <div className="relative h-40 bg-slate-100">
                          {activeRoom.imageUrl ? (
                            <img
                              src={activeRoom.imageUrl}
                              alt={`Kamar ${activeRoom.roomNumber}`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-slate-400">
                              Tidak ada foto
                            </div>
                          )}
                        </div>
                        <div className="p-5 space-y-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-base font-medium text-slate-900">
                                Kamar {activeRoom.roomNumber}
                              </h3>
                              <div className="text-xs font-medium text-indigo-600">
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

                          <div className="grid grid-cols-2 gap-3 rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-3.5 text-xs">
                            <div>
                              <div className="text-[10px] text-slate-400">Tarif / Malam</div>
                              <div className="mt-0.5 font-medium text-slate-900">
                                Rp {activeRoom.pricePerNight.toLocaleString('id-ID')}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">Kapasitas</div>
                              <div className="mt-0.5 font-medium text-slate-900">
                                {activeRoom.capacity ?? 2} Tamu
                              </div>
                            </div>
                          </div>

                          <p className="text-xs leading-relaxed text-slate-600">
                            {activeRoom.description || 'Belum ada deskripsi khusus untuk kamar ini.'}
                          </p>

                          <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                            <button
                              type="button"
                              onClick={() => setEditingRoom(activeRoom)}
                              className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-sm shadow-indigo-600/20 py-2.5 font-medium text-white hover:opacity-95 transition"
                            >
                              Edit Kamar
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  type: 'delete-room',
                                  id: activeRoom.id,
                                  label: `Kamar ${activeRoom.roomNumber} (${activeRoom.type})`,
                                })
                              }
                              className="rounded-xl border border-rose-200 bg-rose-50/70 py-2.5 font-medium text-rose-700 hover:bg-rose-100 transition"
                            >
                              Hapus Unit
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border-[1.5px] border-dashed border-indigo-200 bg-white p-8 text-center text-xs text-slate-400">
                        Pilih kamar untuk melihat detail.
                      </div>
                    )}
                  </div>
                </div>

                {/* Kalender Okupansi Kamar (7 Hari ke Depan) */}
                <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-medium text-slate-900">
                        Kalender Okupansi Kamar (7 Hari)
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Pantau jadwal kamar terisi dan ketersediaan unit dalam sepekan.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" /> Terisi
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 border border-emerald-300" /> Kosong
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-[11px] text-slate-400">
                          <th className="py-2 pr-4 font-medium">Kamar</th>
                          {Array.from({ length: 7 }).map((_, idx) => {
                            const d = new Date();
                            d.setDate(d.getDate() + idx);
                            return (
                              <th key={idx} className="py-2 px-2 text-center font-medium">
                                {d.toLocaleDateString('id-ID', {
                                  weekday: 'short',
                                  day: '2-digit',
                                })}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rooms.slice(0, 8).map((rm) => (
                          <tr key={rm.id}>
                            <td className="py-2 pr-4 font-medium text-slate-800 whitespace-nowrap">
                              Kamar {rm.roomNumber}{' '}
                              <span className="text-[10px] font-normal text-slate-400">
                                ({rm.type})
                              </span>
                            </td>
                            {Array.from({ length: 7 }).map((_, idx) => {
                              const day = new Date();
                              day.setHours(12, 0, 0, 0);
                              day.setDate(day.getDate() + idx);
                              const dayTime = day.getTime();
                              const occupied = bookings.some(
                                (bk) =>
                                  bk.room.roomNumber === rm.roomNumber &&
                                  bk.status !== 'CANCELLED' &&
                                  new Date(bk.checkIn).getTime() <= dayTime &&
                                  new Date(bk.checkOut).getTime() > dayTime,
                              );
                              return (
                                <td key={idx} className="py-1.5 px-1.5 text-center">
                                  <div
                                    title={
                                      occupied
                                        ? `Kamar ${rm.roomNumber}: Terisi`
                                        : `Kamar ${rm.roomNumber}: Kosong`
                                    }
                                    className={
                                      occupied
                                        ? 'mx-auto h-5 w-full max-w-[56px] rounded-md bg-indigo-500/90 text-[10px] leading-5 text-white'
                                        : 'mx-auto h-5 w-full max-w-[56px] rounded-md border border-emerald-200 bg-emerald-50/70 text-[10px] leading-5 text-emerald-700'
                                    }
                                  >
                                    {occupied ? 'Terisi' : 'Kosong'}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
                      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 text-xs">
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
                                ? 'rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 shadow-2xs transition'
                                : 'rounded-lg px-3 py-1 text-slate-600 hover:text-slate-900 transition'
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
                      <span className="text-xs text-slate-500">
                        Total: <span className="font-medium text-slate-900">{filteredBookings.length} booking</span>
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-2xl border-[1.5px] border-indigo-200 bg-white shadow-[0_2px_10px_rgba(79,70,229,0.05)]">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[11px] text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-medium">Tamu</th>
                            <th className="px-4 py-3 font-medium">Kamar</th>
                            <th className="px-4 py-3 font-medium">Periode</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 font-medium text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {pagedBookings.map((b) => {
                            const st = getBookingStatusStyle(b.status);
                            const isSelected = activeBooking?.id === b.id;
                            return (
                              <tr
                                key={b.id}
                                onClick={() => setInspectedBookingId(b.id)}
                                className={`cursor-pointer transition ${
                                  isSelected ? 'bg-indigo-50/60' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="px-4 py-3">
                                  <div className="font-medium text-slate-900">{b.user.fullName}</div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {b.user.email}
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="text-slate-900">Kamar {b.room.roomNumber}</div>
                                  <div className="text-[11px] text-slate-400">{b.room.type}</div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="text-slate-900">{formatDateShort(b.checkIn)}</div>
                                  <div className="text-[11px] text-slate-400">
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
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-indigo-500 transition"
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
                              <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                                Tidak ada data reservasi yang cocok.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-4 py-3 text-[11px] text-slate-500">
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
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-45 transition"
                          >
                            Sebelumnya
                          </button>
                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setBookingPage((p) => Math.min(totalPages, p + 1))}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-45 transition"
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
                        <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[11px] text-indigo-600 font-medium">
                                Folio Reservasi
                              </div>
                              <h3 className="text-base font-medium text-slate-900 mt-0.5">
                                {activeBooking.user.fullName}
                              </h3>
                              <div className="text-[11px] text-slate-400">
                                {activeBooking.user.email}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${st.cls}`}
                            >
                              {st.label}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-3.5 rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 p-3.5 text-xs">
                            <div>
                              <div className="text-[10px] text-slate-400">Check-in</div>
                              <div className="mt-0.5 font-medium text-slate-900">
                                {formatDateShort(activeBooking.checkIn)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">Check-out</div>
                              <div className="mt-0.5 font-medium text-slate-900">
                                {formatDateShort(activeBooking.checkOut)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">Kamar</div>
                              <div className="mt-0.5 font-medium text-slate-900">
                                {activeBooking.room.roomNumber} ({activeBooking.room.type})
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">Total Folio</div>
                              <div className="mt-0.5 font-medium text-slate-900">
                                Rp {activeBooking.totalPrice.toLocaleString('id-ID')}
                              </div>
                            </div>
                          </div>

                          <div className="divide-y divide-slate-100 text-xs">
                            <div className="flex justify-between py-2">
                              <span className="text-slate-400">Durasi Menginap</span>
                              <span className="font-medium text-slate-900">
                                {calcNights(activeBooking.checkIn, activeBooking.checkOut)} malam
                              </span>
                            </div>
                            <div className="flex justify-between py-2">
                              <span className="text-slate-400">Kode Booking</span>
                              <span className="font-medium text-slate-900">
                                #{activeBooking.id.slice(-8).toUpperCase()}
                              </span>
                            </div>
                          </div>

                          <div className="flex gap-2.5 pt-1 text-xs">
                            <button
                              type="button"
                              onClick={handleExportCsv}
                              className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-sm shadow-indigo-600/20 py-2.5 font-medium text-white hover:opacity-95 transition"
                            >
                              Unduh CSV
                            </button>
                            {activeBooking.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    type: 'cancel-booking',
                                    id: activeBooking.id,
                                    label: `Reservasi ${activeBooking.user.fullName} (Kamar ${activeBooking.room.roomNumber})`,
                                  })
                                }
                                className="flex-1 rounded-xl border border-rose-200 bg-rose-50/70 py-2.5 font-medium text-rose-700 hover:bg-rose-100 transition"
                              >
                                Batalkan
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })() : (
                      <div className="rounded-2xl border-[1.5px] border-dashed border-indigo-200 bg-white p-8 text-center text-xs text-slate-400">
                        Pilih booking untuk melihat detail folio.
                      </div>
                    )}
                  </div>
                </div>

                {/* Kalender Okupansi Kamar (7 Hari ke Depan) */}
                <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-medium text-slate-900">
                        Kalender Okupansi Kamar (7 Hari)
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Pantau jadwal kamar terisi dan ketersediaan unit dalam sepekan.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" /> Terisi
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 border border-emerald-300" /> Kosong
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-[11px] text-slate-400">
                          <th className="py-2 pr-4 font-medium">Kamar</th>
                          {Array.from({ length: 7 }).map((_, idx) => {
                            const d = new Date();
                            d.setDate(d.getDate() + idx);
                            return (
                              <th key={idx} className="py-2 px-2 text-center font-medium">
                                {d.toLocaleDateString('id-ID', {
                                  weekday: 'short',
                                  day: '2-digit',
                                })}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rooms.slice(0, 8).map((rm) => (
                          <tr key={rm.id}>
                            <td className="py-2 pr-4 font-medium text-slate-800 whitespace-nowrap">
                              Kamar {rm.roomNumber}{' '}
                              <span className="text-[10px] font-normal text-slate-400">
                                ({rm.type})
                              </span>
                            </td>
                            {Array.from({ length: 7 }).map((_, idx) => {
                              const day = new Date();
                              day.setHours(12, 0, 0, 0);
                              day.setDate(day.getDate() + idx);
                              const dayTime = day.getTime();
                              const occupied = bookings.some(
                                (bk) =>
                                  bk.room.roomNumber === rm.roomNumber &&
                                  bk.status !== 'CANCELLED' &&
                                  new Date(bk.checkIn).getTime() <= dayTime &&
                                  new Date(bk.checkOut).getTime() > dayTime,
                              );
                              return (
                                <td key={idx} className="py-1.5 px-1.5 text-center">
                                  <div
                                    title={
                                      occupied
                                        ? `Kamar ${rm.roomNumber}: Terisi`
                                        : `Kamar ${rm.roomNumber}: Kosong`
                                    }
                                    className={
                                      occupied
                                        ? 'mx-auto h-5 w-full max-w-[56px] rounded-md bg-indigo-500/90 text-[10px] leading-5 text-white'
                                        : 'mx-auto h-5 w-full max-w-[56px] rounded-md border border-emerald-200 bg-emerald-50/70 text-[10px] leading-5 text-emerald-700'
                                    }
                                  >
                                    {occupied ? 'Terisi' : 'Kosong'}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
                        className="card-3d rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] flex flex-col justify-between space-y-4"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs tracking-wider text-amber-500">
                              {'★'.repeat(rev.rating)}
                              <span className="text-slate-200">
                                {'★'.repeat(Math.max(0, 5 - rev.rating))}
                              </span>
                            </span>
                            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                              {rev.rating}.0 / 5
                            </span>
                          </div>
                          <p className="mt-3 text-xs leading-relaxed text-slate-700 italic">
                            "{rev.comment}"
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 border-t border-slate-100 pt-3">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-[10px] font-medium text-indigo-700">
                            {rev.user.fullName.slice(0, 2).toUpperCase()}
                          </div>
                          <span className="text-xs font-medium text-slate-900">
                            {rev.user.fullName}
                          </span>
                        </div>
                      </div>
                    ))}

                    {reviews.length === 0 && (
                      <div className="col-span-full rounded-2xl border-[1.5px] border-dashed border-indigo-200 bg-white p-10 text-center text-xs text-slate-400">
                        Belum ada ulasan dari tamu saat ini.
                      </div>
                    )}
                  </div>

                  {/* Right 4 Cols: Rating Distribution */}
                  <div className="lg:col-span-4 lg:sticky lg:top-0 rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-4">
                    <div>
                      <h3 className="text-sm font-medium text-slate-900">
                        Distribusi Penilaian
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Akumulasi skor kepuasan tamu {hotelName}
                      </p>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      {[5, 4, 3, 2, 1].map((star) => {
                        const count = reviews.filter((r) => r.rating === star).length;
                        const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                        return (
                          <div key={star} className="flex items-center gap-2.5">
                            <span className="w-8 text-slate-700 font-medium">{star} ★</span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-amber-400 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="w-7 text-right text-[11px] text-slate-400">
                              {count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Log Aktivitas Admin (Audit Trail) */}
                <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-medium text-slate-900">
                        Log Aktivitas Admin
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Catatan operasional terbaru pada kamar, reservasi, dan housekeeping.
                      </p>
                    </div>
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-medium text-indigo-700">
                      Audit Trail
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {bookings.slice(0, 4).map((bk) => (
                      <div key={bk.id} className="flex items-center justify-between py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="h-2 w-2 rounded-full bg-indigo-500" />
                          <span className="text-slate-700">
                            Reservasi <span className="font-medium text-slate-900">Kamar {bk.room.roomNumber}</span> oleh{' '}
                            <span className="font-medium text-slate-900">{bk.user.fullName}</span> ({bk.status})
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatDateShort(bk.checkIn)}
                        </span>
                      </div>
                    ))}
                    {bookings.length === 0 && (
                      <div className="py-4 text-center text-slate-400">
                        Belum ada aktivitas operasional tercatat.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB: HOUSEKEEPING ==================== */}
          {tab === 'housekeeping' && (() => {
            const getAssignedStaff = (type: string) => {
              if (type === 'SUITE') return 'Sari Dewi';
              if (type === 'DELUXE') return 'Dian Pratama';
              return 'Agus Salim';
            };

            const getConditionBadge = (cond: HousekeepingCondition) => {
              if (cond === 'Siap Huni') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
              if (cond === 'Dibersihkan') return 'border-amber-200 bg-amber-50 text-amber-700';
              if (cond === 'Inspeksi') return 'border-sky-200 bg-sky-50 text-sky-700';
              return 'border-rose-200 bg-rose-50 text-rose-700';
            };

            const hkItems = rooms.map((r) => {
              const cond = getRoomHkCondition(r);
              const latestRoomBooking = bookings.find(
                (b) => b.room.roomNumber === r.roomNumber && b.status !== 'CANCELLED',
              );
              const guestStatusText = latestRoomBooking
                ? latestRoomBooking.status === 'CONFIRMED'
                  ? `Menginap • ${latestRoomBooking.user.fullName}`
                  : `Menunggu Bayar • ${latestRoomBooking.user.fullName}`
                : 'Kosong • Siap Tamu';
              return {
                room: r,
                cond,
                staff: getAssignedStaff(r.type),
                guestStatusText,
              };
            });

            const readyCount = hkItems.filter((i) => i.cond === 'Siap Huni').length;
            const cleaningCount = hkItems.filter((i) => i.cond === 'Dibersihkan').length;
            const inspectCount = hkItems.filter((i) => i.cond === 'Inspeksi').length;
            const maintHkCount = hkItems.filter((i) => i.cond === 'Perawatan').length;

            const filteredHk = hkItems.filter((i) => {
              const matchCond = hkConditionFilter === 'ALL' || i.cond === hkConditionFilter;
              const matchType = hkTypeFilter === 'ALL' || i.room.type === hkTypeFilter;
              const matchSearch =
                !q ||
                i.room.roomNumber.toLowerCase().includes(q) ||
                i.room.type.toLowerCase().includes(q) ||
                i.staff.toLowerCase().includes(q) ||
                i.guestStatusText.toLowerCase().includes(q);
              return matchCond && matchType && matchSearch;
            });

            const totalPages = Math.max(1, Math.ceil(filteredHk.length / PAGE_SIZE));
            const safePage = Math.min(hkPage, totalPages);
            const startIdx = (safePage - 1) * PAGE_SIZE;
            const pagedHk = filteredHk.slice(startIdx, startIdx + PAGE_SIZE);

            const shiftTeams = [
              {
                name: 'Sari Dewi',
                roleType: 'SUITE' as const,
                zone: 'Suite Eksekutif',
                barColor: 'bg-indigo-600',
              },
              {
                name: 'Dian Pratama',
                roleType: 'DELUXE' as const,
                zone: 'Kamar Deluxe',
                barColor: 'bg-emerald-500',
              },
              {
                name: 'Agus Salim',
                roleType: 'STANDARD' as const,
                zone: 'Kamar Standard',
                barColor: 'bg-amber-500',
              },
            ].map((member) => {
              const unitList = hkItems.filter((i) => i.room.type === member.roleType);
              const doneList = unitList.filter((i) => i.cond === 'Siap Huni');
              const pct =
                unitList.length > 0 ? Math.round((doneList.length / unitList.length) * 100) : 0;
              return {
                ...member,
                doneCount: doneList.length,
                totalCount: unitList.length,
                pct,
              };
            });

            return (
              <div className="space-y-5">
                {/* 4 Executive Housekeeping KPI Cards */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <KpiCard
                    title="Siap Huni (Ready)"
                    value={readyCount}
                    hint="Siap check-in"
                    hintHighlight
                    outlineTone="emerald"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Sedang Dibersihkan"
                    value={cleaningCount}
                    hint="Prioritas turnaround"
                    outlineTone="amber"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M5 3v4M3 5h4M19 17v4m-2-2h4M13 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Menunggu Inspeksi"
                    value={inspectCount}
                    hint="Supervisor lantai"
                    outlineTone="sky"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <rect x="4" y="4" width="16" height="16" rx="2" />
                        <path d="M9 12l2 2 4-4" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Perawatan (OOO)"
                    value={maintHkCount}
                    hint="Teknisi terjadwal"
                    outlineTone="rose"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
                      </svg>
                    }
                  />
                </div>

                {hkNotice && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs text-indigo-700 flex items-center justify-between">
                    <span>✓ {hkNotice}</span>
                    <button
                      type="button"
                      onClick={() => setHkNotice('')}
                      className="text-indigo-500 hover:text-indigo-800"
                    >
                      &times;
                    </button>
                  </div>
                )}

                <div className="grid gap-5 lg:grid-cols-12 items-start">
                  {/* Left 8 Cols: Room Housekeeping Table */}
                  <div className="lg:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 text-xs">
                        {(
                          [
                            { id: 'ALL', label: `Semua (${rooms.length})` },
                            { id: 'Dibersihkan', label: 'Dibersihkan' },
                            { id: 'Inspeksi', label: 'Inspeksi' },
                            { id: 'Siap Huni', label: 'Siap Huni' },
                            { id: 'Perawatan', label: 'Perawatan' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setHkConditionFilter(f.id);
                              setHkPage(1);
                            }}
                            className={
                              hkConditionFilter === f.id
                                ? 'rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 shadow-2xs transition'
                                : 'rounded-lg px-3 py-1 text-slate-600 hover:text-slate-900 transition'
                            }
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <select
                        value={hkTypeFilter}
                        onChange={(e) => {
                          setHkTypeFilter(
                            e.target.value as 'ALL' | 'STANDARD' | 'DELUXE' | 'SUITE',
                          );
                          setHkPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="ALL">Semua Tipe Kamar</option>
                        <option value="STANDARD">Tipe Standard</option>
                        <option value="DELUXE">Tipe Deluxe</option>
                        <option value="SUITE">Tipe Suite</option>
                      </select>
                    </div>

                    <div className="overflow-hidden rounded-2xl border-[1.5px] border-indigo-200 bg-white shadow-[0_2px_10px_rgba(79,70,229,0.05)]">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[11px] text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-medium">Kamar & Tipe</th>
                            <th className="px-4 py-3 font-medium">Status Tamu</th>
                            <th className="px-4 py-3 font-medium">Kondisi Kamar</th>
                            <th className="px-4 py-3 font-medium">Petugas</th>
                            <th className="px-4 py-3 font-medium text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {pagedHk.map((item) => (
                            <tr key={item.room.id} className="hover:bg-slate-50/80 transition">
                              <td className="px-4 py-3">
                                <div className="font-medium text-slate-900">
                                  {item.room.roomNumber}
                                </div>
                                <div className="text-[11px] text-slate-400">{item.room.type}</div>
                              </td>
                              <td className="px-4 py-3 text-slate-600">{item.guestStatusText}</td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${getConditionBadge(
                                    item.cond,
                                  )}`}
                                >
                                  {item.cond}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-slate-700">{item.staff}</td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleCycleHousekeeping(item.room)}
                                  title="Klik untuk ubah kondisi kamar"
                                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700 transition"
                                >
                                  Perbarui
                                </button>
                              </td>
                            </tr>
                          ))}
                          {pagedHk.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                                Tidak ada kamar yang cocok dengan filter Housekeeping.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-4 py-3 text-[11px] text-slate-500">
                        <span>
                          Menampilkan {filteredHk.length === 0 ? 0 : startIdx + 1}–
                          {Math.min(startIdx + PAGE_SIZE, filteredHk.length)} dari{' '}
                          {filteredHk.length} kamar
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setHkPage((p) => Math.max(1, p - 1))}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-45 transition"
                          >
                            Sebelumnya
                          </button>
                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setHkPage((p) => Math.min(totalPages, p + 1))}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-45 transition"
                          >
                            Berikutnya
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right 4 Cols: Tim Shift Pagi */}
                  <div className="lg:col-span-4 lg:sticky lg:top-0">
                    <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-base font-medium text-slate-900">Tim Shift Pagi</h2>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            07:00 – 15:00 WIB • 3 petugas aktif
                          </p>
                        </div>
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-medium text-emerald-700">
                          Aktif
                        </span>
                      </div>

                      <div className="space-y-3">
                        {shiftTeams.map((member) => (
                          <div
                            key={member.name}
                            onClick={() => {
                              setHkTypeFilter((prev) =>
                                prev === member.roleType ? 'ALL' : member.roleType,
                              );
                              setHkPage(1);
                            }}
                            title={`Filter kamar ${member.zone}`}
                            className={`card-3d cursor-pointer rounded-xl border-[1.5px] p-3.5 space-y-2 transition ${
                              hkTypeFilter === member.roleType
                                ? 'border-indigo-500 bg-indigo-50/50'
                                : 'border-indigo-200/80 bg-slate-50 hover:border-indigo-400'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-900">{member.name}</span>
                              <span className="text-[11px] text-slate-500">
                                {member.doneCount} / {member.totalCount} kamar
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500">{member.zone}</div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                              <div
                                className={`h-full rounded-full ${member.barColor} transition-all duration-300`}
                                style={{ width: `${member.pct}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const targetRooms = rooms.filter(
                            (r) => r.isAvailable && getRoomHkCondition(r) === 'Dibersihkan',
                          );
                          if (targetRooms.length > 0) {
                            setHkConditionMap((prev) => {
                              const next = { ...prev };
                              targetRooms.forEach((r) => {
                                next[r.id] = 'Inspeksi';
                              });
                              return next;
                            });
                            setHkNotice(
                              `${targetRooms.length} kamar selesai dibersihkan kini dijadwalkan untuk inspeksi.`,
                            );
                          } else {
                            setHkNotice(
                              `Seluruh ${availableRoomsCount} kamar aktif telah masuk agenda pengecekan supervisor.`,
                            );
                          }
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-xs font-medium text-white shadow-sm shadow-indigo-600/20 hover:opacity-95 transition"
                      >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                          <rect x="4" y="4" width="16" height="16" rx="2" />
                          <path d="M9 12l2 2 4-4" />
                        </svg>
                        Jadwalkan Inspeksi
                      </button>
                    </div>
                  </div>
                </div>

                {/* Log Aktivitas Admin (Audit Trail) */}
                <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-medium text-slate-900">
                        Log Aktivitas Admin
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Catatan operasional terbaru pada kamar, reservasi, dan housekeeping.
                      </p>
                    </div>
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-medium text-indigo-700">
                      Audit Trail
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {bookings.slice(0, 4).map((bk) => (
                      <div key={bk.id} className="flex items-center justify-between py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="h-2 w-2 rounded-full bg-indigo-500" />
                          <span className="text-slate-700">
                            Reservasi <span className="font-medium text-slate-900">Kamar {bk.room.roomNumber}</span> oleh{' '}
                            <span className="font-medium text-slate-900">{bk.user.fullName}</span> ({bk.status})
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatDateShort(bk.checkIn)}
                        </span>
                      </div>
                    ))}
                    {bookings.length === 0 && (
                      <div className="py-4 text-center text-slate-400">
                        Belum ada aktivitas operasional tercatat.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB: FOLIO & TAGIHAN ==================== */}
          {tab === 'billing' && (() => {
            const activeBilling = bookings.filter((b) => b.status !== 'CANCELLED');
            const paidBookings = bookings.filter(
              (b) => b.status === 'CONFIRMED' || b.payment?.status === 'PAID',
            );
            const unpaidBookings = bookings.filter(
              (b) => b.status === 'PENDING' && b.payment?.status !== 'PAID',
            );

            const totalRunningBilling = activeBilling.reduce((sum, b) => sum + b.totalPrice, 0);
            const totalPaidAmount = paidBookings.reduce((sum, b) => sum + b.totalPrice, 0);
            const totalUnpaidAmount = unpaidBookings.reduce((sum, b) => sum + b.totalPrice, 0);
            const coveredPct =
              totalRunningBilling > 0
                ? Math.round((totalPaidAmount / totalRunningBilling) * 100)
                : 0;

            const filteredBilling = bookings.filter((b) => {
              const isPaid = b.status === 'CONFIRMED' || b.payment?.status === 'PAID';
              const matchFilter =
                billingFilter === 'ALL'
                  ? true
                  : billingFilter === 'PAID'
                    ? isPaid
                    : billingFilter === 'UNPAID'
                      ? b.status === 'PENDING' && !isPaid
                      : b.status === 'CANCELLED';
              const matchSearch =
                !q ||
                b.user.fullName.toLowerCase().includes(q) ||
                b.user.email.toLowerCase().includes(q) ||
                b.room.roomNumber.toLowerCase().includes(q) ||
                `GNH-${b.id.slice(-4)}`.toLowerCase().includes(q);
              return matchFilter && matchSearch;
            });

            const totalPages = Math.max(1, Math.ceil(filteredBilling.length / PAGE_SIZE));
            const safePage = Math.min(billingPage, totalPages);
            const startIdx = (safePage - 1) * PAGE_SIZE;
            const pagedBilling = filteredBilling.slice(startIdx, startIdx + PAGE_SIZE);

            const activeFolio =
              bookings.find((b) => b.id === inspectedBillingId) ??
              pagedBilling[0] ??
              filteredBilling[0] ??
              null;

            const getFolioStatusBadge = (b: Booking) => {
              if (b.status === 'CANCELLED') {
                return {
                  label: 'Dibatalkan',
                  cls: 'border-rose-200 bg-rose-50 text-rose-700',
                };
              }
              if (b.status === 'CONFIRMED' || b.payment?.status === 'PAID') {
                return {
                  label: b.payment ? 'Lunas' : 'Terjamin',
                  cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
                };
              }
              return {
                label: 'Belum Lunas',
                cls: 'border-amber-200 bg-amber-50 text-amber-700',
              };
            };

            return (
              <div className="space-y-5">
                {/* 4 Executive Folio KPI Cards */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <KpiCard
                    title="Tagihan Berjalan"
                    value={formatCompactRp(totalRunningBilling)}
                    hint={`${activeBilling.length} folio aktif`}
                    outlineTone="sky"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M9 14l2-2 4 4M7 3h10a2 2 0 012 2v16l-3-2-2 2-2-2-2 2-3-2V5a2 2 0 012-2z" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Terjamin / Lunas"
                    value={formatCompactRp(totalPaidAmount)}
                    hint={`${coveredPct}% terbayar`}
                    hintHighlight
                    outlineTone="emerald"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <path d="M9 12l2 2 4-4" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Perlu Pelunasan"
                    value={formatCompactRp(totalUnpaidAmount)}
                    hint={`${unpaidBookings.length} menunggu bayar`}
                    outlineTone="amber"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <rect x="2" y="5" width="20" height="14" rx="2" />
                        <path d="M2 10h20" />
                      </svg>
                    }
                  />
                  <KpiCard
                    title="Transaksi Terbayar"
                    value={paidBookings.length}
                    hint="Kamar & Layanan"
                    outlineTone="bronze"
                    icon={
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    }
                  />
                </div>

                <div className="grid gap-5 lg:grid-cols-12 items-start">
                  {/* Left 8 Cols: Folio Table */}
                  <div className="lg:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 text-xs">
                        {(
                          [
                            { id: 'ALL', label: `Semua (${bookings.length})` },
                            { id: 'PAID', label: 'Terjamin / Lunas' },
                            { id: 'UNPAID', label: 'Menunggu Pelunasan' },
                            { id: 'CANCELLED', label: 'Dibatalkan' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setBillingFilter(f.id);
                              setBillingPage(1);
                            }}
                            className={
                              billingFilter === f.id
                                ? 'rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 shadow-2xs transition'
                                : 'rounded-lg px-3 py-1 text-slate-600 hover:text-slate-900 transition'
                            }
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <span className="text-xs text-slate-500">
                        Total:{' '}
                        <span className="font-medium text-slate-900">
                          {filteredBilling.length} folio
                        </span>
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-2xl border-[1.5px] border-indigo-200 bg-white shadow-[0_2px_10px_rgba(79,70,229,0.05)]">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[11px] text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-medium">Tamu & Kode Folio</th>
                            <th className="px-4 py-3 font-medium">Kamar</th>
                            <th className="px-4 py-3 font-medium">Total Tagihan</th>
                            <th className="px-4 py-3 font-medium">Metode</th>
                            <th className="px-4 py-3 font-medium text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {pagedBilling.map((b) => {
                            const isSelected = activeFolio?.id === b.id;
                            const badge = getFolioStatusBadge(b);
                            const folioCode = `GNH-${b.id.slice(-4).toUpperCase()}`;
                            return (
                              <tr
                                key={b.id}
                                onClick={() => setInspectedBillingId(b.id)}
                                className={`cursor-pointer transition ${
                                  isSelected ? 'bg-indigo-50/60' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="px-4 py-3">
                                  <div className="font-medium text-slate-900">
                                    {b.user.fullName}
                                  </div>
                                  <div className="text-[11px] text-slate-400">{folioCode}</div>
                                </td>
                                <td className="px-4 py-3 text-slate-700">
                                  {b.room.roomNumber} • {b.room.type}
                                </td>
                                <td className="px-4 py-3 font-medium text-slate-900">
                                  Rp {b.totalPrice.toLocaleString('id-ID')}
                                </td>
                                <td className="px-4 py-3 text-slate-600">
                                  {b.payment?.method ?? 'Belum Bayar'}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <span
                                    className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${badge.cls}`}
                                  >
                                    {badge.label}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                          {pagedBilling.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                                Tidak ada data folio yang cocok dengan filter.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-4 py-3 text-[11px] text-slate-500">
                        <span>
                          Menampilkan {filteredBilling.length === 0 ? 0 : startIdx + 1}–
                          {Math.min(startIdx + PAGE_SIZE, filteredBilling.length)} dari{' '}
                          {filteredBilling.length} folio
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setBillingPage((p) => Math.max(1, p - 1))}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-45 transition"
                          >
                            Sebelumnya
                          </button>
                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setBillingPage((p) => Math.min(totalPages, p + 1))}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-45 transition"
                          >
                            Berikutnya
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right 4 Cols: Sticky Folio & Settlement Inspector */}
                  <div className="lg:col-span-4 lg:sticky lg:top-0">
                    {activeFolio ? (() => {
                      const badge = getFolioStatusBadge(activeFolio);
                      const folioCode = `GNH-${activeFolio.id.slice(-4).toUpperCase()}`;
                      const nights = calcNights(activeFolio.checkIn, activeFolio.checkOut);
                      const matchingGuest = guests.find(
                        (g) => g.email === activeFolio.user.email,
                      );
                      const extraGuest = matchingGuest
                        ? (extraChargesByGuest[matchingGuest.id] ?? []).reduce(
                            (sum, c) => sum + c.amount,
                            0,
                          )
                        : 0;
                      const grandTotal = activeFolio.totalPrice + extraGuest;
                      const isPendingSettlement =
                        activeFolio.status === 'PENDING' &&
                        activeFolio.payment?.status !== 'PAID';

                      return (
                        <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] space-y-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[11px] text-slate-400 truncate">
                                {folioCode} • {activeFolio.room.roomNumber} • {activeFolio.room.type}
                              </div>
                              <h3 className="mt-0.5 text-base font-medium text-slate-900 truncate">
                                {activeFolio.user.fullName}
                              </h3>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </div>

                          <div className="flex items-center justify-between rounded-xl border-[1.5px] border-indigo-200/80 bg-slate-50 px-4 py-3">
                            <span className="text-xs text-slate-500">Total Tagihan</span>
                            <span className="text-lg font-medium text-indigo-600">
                              Rp {grandTotal.toLocaleString('id-ID')}
                            </span>
                          </div>

                          <div className="divide-y divide-slate-100 text-xs">
                            <div className="flex justify-between py-2.5">
                              <span className="text-slate-400">
                                Akomodasi Kamar ({nights} malam)
                              </span>
                              <span className="font-medium text-slate-900">
                                Rp {activeFolio.totalPrice.toLocaleString('id-ID')}
                              </span>
                            </div>
                            <div className="flex justify-between py-2.5">
                              <span className="text-slate-400">Layanan & Tambahan</span>
                              <span className="font-medium text-slate-900">
                                Rp {extraGuest.toLocaleString('id-ID')}
                              </span>
                            </div>
                            <div className="flex justify-between py-2.5">
                              <span className="text-slate-400">Periode Menginap</span>
                              <span className="font-medium text-slate-900">
                                {formatDateShort(activeFolio.checkIn)} –{' '}
                                {formatDateShort(activeFolio.checkOut)}
                              </span>
                            </div>
                            <div className="flex justify-between py-2.5">
                              <span className="text-slate-400">Metode Pembayaran</span>
                              <span className="font-medium text-slate-900">
                                {activeFolio.payment?.method ?? 'Menunggu Bayar'}
                              </span>
                            </div>
                          </div>

                          {isPendingSettlement && (
                            <div className="space-y-1.5 text-xs">
                              <label className="block text-[11px] text-slate-500">
                                Pilih Metode Pelunasan
                              </label>
                              <select
                                value={billingPayMethod}
                                onChange={(e) => setBillingPayMethod(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                              >
                                <option value="TRANSFER_BANK">Transfer Bank</option>
                                <option value="VIRTUAL_ACCOUNT">Virtual Account</option>
                                <option value="KARTU_KREDIT">Kartu Kredit</option>
                                <option value="EWALLET">E-Wallet</option>
                              </select>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                            {isPendingSettlement ? (
                              <button
                                type="button"
                                disabled={billingPaying}
                                onClick={() => handleAdminSettlePayment(activeFolio.id)}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 font-medium text-white shadow-sm shadow-indigo-600/20 hover:opacity-95 disabled:opacity-60 transition"
                              >
                                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                                  <rect x="2" y="5" width="20" height="14" rx="2" />
                                  <path d="M2 10h20" />
                                </svg>
                                {billingPaying ? 'Memproses...' : 'Catat Bayar'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => window.print()}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 font-medium text-white shadow-sm shadow-indigo-600/20 hover:opacity-95 transition"
                              >
                                Cetak Invoice
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (matchingGuest) {
                                  setDetailGuestId(matchingGuest.id);
                                  setGuestDetailTab('folio');
                                  setTab('guests');
                                } else {
                                  handleExportCsv();
                                }
                              }}
                              className="rounded-xl border border-slate-200 bg-white py-2.5 font-medium text-slate-900 hover:bg-slate-50 transition"
                            >
                              {matchingGuest ? 'Lihat Folio' : 'Unduh CSV'}
                            </button>
                          </div>
                        </div>
                      );
                    })() : (
                      <div className="rounded-2xl border-[1.5px] border-dashed border-indigo-200 bg-white p-8 text-center text-xs text-slate-400">
                        Pilih baris folio di tabel untuk melihat detail tagihan.
                      </div>
                    )}
                  </div>
                </div>

                {/* Kalender Okupansi Kamar (7 Hari ke Depan) */}
                <div className="rounded-2xl border-[1.5px] border-indigo-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-medium text-slate-900">
                        Kalender Okupansi Kamar (7 Hari)
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Pantau jadwal kamar terisi dan ketersediaan unit dalam sepekan.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" /> Terisi
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 border border-emerald-300" /> Kosong
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-[11px] text-slate-400">
                          <th className="py-2 pr-4 font-medium">Kamar</th>
                          {Array.from({ length: 7 }).map((_, idx) => {
                            const d = new Date();
                            d.setDate(d.getDate() + idx);
                            return (
                              <th key={idx} className="py-2 px-2 text-center font-medium">
                                {d.toLocaleDateString('id-ID', {
                                  weekday: 'short',
                                  day: '2-digit',
                                })}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rooms.slice(0, 8).map((rm) => (
                          <tr key={rm.id}>
                            <td className="py-2 pr-4 font-medium text-slate-800 whitespace-nowrap">
                              Kamar {rm.roomNumber}{' '}
                              <span className="text-[10px] font-normal text-slate-400">
                                ({rm.type})
                              </span>
                            </td>
                            {Array.from({ length: 7 }).map((_, idx) => {
                              const day = new Date();
                              day.setHours(12, 0, 0, 0);
                              day.setDate(day.getDate() + idx);
                              const dayTime = day.getTime();
                              const occupied = bookings.some(
                                (bk) =>
                                  bk.room.roomNumber === rm.roomNumber &&
                                  bk.status !== 'CANCELLED' &&
                                  new Date(bk.checkIn).getTime() <= dayTime &&
                                  new Date(bk.checkOut).getTime() > dayTime,
                              );
                              return (
                                <td key={idx} className="py-1.5 px-1.5 text-center">
                                  <div
                                    title={
                                      occupied
                                        ? `Kamar ${rm.roomNumber}: Terisi`
                                        : `Kamar ${rm.roomNumber}: Kosong`
                                    }
                                    className={
                                      occupied
                                        ? 'mx-auto h-5 w-full max-w-[56px] rounded-md bg-indigo-500/90 text-[10px] leading-5 text-white'
                                        : 'mx-auto h-5 w-full max-w-[56px] rounded-md border border-emerald-200 bg-emerald-50/70 text-[10px] leading-5 text-emerald-700'
                                    }
                                  >
                                    {occupied ? 'Terisi' : 'Kosong'}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}
        </main>
      </div>

      {/* ==================== MODAL: TAMBAH KAMAR ==================== */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAddRoom}
            className="w-full max-w-sm rounded-2xl border-[1.5px] border-indigo-200 bg-white p-6 space-y-4 text-xs shadow-xl"
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-indigo-600">
                  Inventori Kamar
                </div>
                <h3 className="text-base font-medium text-slate-900">Tambah Kamar Baru</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-base text-slate-400 hover:text-slate-900"
              >
                &times;
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Nomor Kamar</label>
                <input
                  required
                  placeholder="Mis. 401"
                  value={rNumber}
                  onChange={(e) => setRNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Tipe Kamar</label>
                <select
                  value={rType}
                  onChange={(e) => setRType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="STANDARD">STANDARD</option>
                  <option value="DELUXE">DELUXE</option>
                  <option value="SUITE">SUITE</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Harga per Malam (Rp)
                </label>
                <input
                  required
                  type="number"
                  placeholder="850000"
                  value={rPrice}
                  onChange={(e) => setRPrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-sm shadow-indigo-600/20 px-4 py-2 font-medium text-white hover:opacity-95"
              >
                Simpan Kamar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: KONFIRMASI AKSI ==================== */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border-[1.5px] border-indigo-200 bg-white p-6 space-y-4 text-xs shadow-2xl">
            <div className="space-y-1">
              <div className="text-[10px] font-medium uppercase tracking-wider text-rose-600">
                Konfirmasi Tindakan
              </div>
              <h3 className="text-base font-medium text-slate-900">
                {confirmAction.type === 'delete-room'
                  ? 'Hapus Unit Kamar?'
                  : 'Batalkan Reservasi Ini?'}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Anda akan{' '}
                {confirmAction.type === 'delete-room' ? 'menghapus permanen' : 'membatalkan'}{' '}
                <span className="font-medium text-slate-800">{confirmAction.label}</span>.
                Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50 transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmAction;
                  setConfirmAction(null);
                  if (action.type === 'delete-room') {
                    await handleDeleteRoom(action.id);
                  } else {
                    await handleCancelBooking(action.id);
                  }
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 font-medium text-white hover:bg-rose-700 transition"
              >
                {confirmAction.type === 'delete-room' ? 'Ya, Hapus' : 'Ya, Batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
