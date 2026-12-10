import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import HotelsPage from './pages/HotelsPage';
import HotelDetailPage from './pages/HotelDetailPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import MyBookingsPage from './pages/MyBookingsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ProfilePage from './pages/ProfilePage';
import RoomDetailPage from './pages/RoomDetailPage';
import NotFoundPage from './pages/NotFoundPage';
import HotelLogo from './components/HotelLogo';

function AppContent() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isLoggedIn = Boolean(localStorage.getItem('token'));
  const userStr = localStorage.getItem('user');
  const isAdmin = userStr ? JSON.parse(userStr)?.role === 'ADMIN' : false;

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/';
  };

  useEffect(() => {
    let activeCard: HTMLElement | null = null;

    const resetCard = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = e.target as HTMLElement | null;
      const card = target?.closest('.card-3d') as HTMLElement | null;
      if (activeCard && activeCard !== card) {
        resetCard(activeCard);
      }
      activeCard = card;
      if (!card) return;

      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      const rx = ((0.5 - py) * 11).toFixed(2);
      const ry = ((px - 0.5) * 11).toFixed(2);

      card.style.setProperty('--rx', `${rx}deg`);
      card.style.setProperty('--ry', `${ry}deg`);
      card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    };

    const onPointerOut = (e: PointerEvent) => {
      if (activeCard && (!e.relatedTarget || !activeCard.contains(e.relatedTarget as Node))) {
        resetCard(activeCard);
        activeCard = null;
      }
    };

    const onBlur = () => {
      resetCard(activeCard);
      activeCard = null;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerout', onPointerOut);
    window.addEventListener('blur', onBlur);
    return () => {
      resetCard(activeCard);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerout', onPointerOut);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {!isAdminRoute && (
        <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md shadow-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
            {/* Brand */}
            <Link to="/" className="flex items-center gap-2.5 group">
              <HotelLogo className="h-9 w-9 rounded-xl shadow-md shadow-indigo-600/20 group-hover:scale-105 transition" />
              <div>
                <div className="text-base font-extrabold tracking-tight text-slate-900 leading-none">
                  HotelBooking
                </div>
                <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                  Grand Nusantara
                </div>
              </div>
            </Link>

            {/* Center Segmented Nav */}
            <nav className="hidden md:flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1 text-xs font-semibold">
              <a
                href="/#kamar"
                className="rounded-full px-4 py-1.5 text-slate-700 hover:bg-white hover:text-indigo-600 hover:shadow-xs transition"
              >
                Kamar
              </a>
              <a
                href="/#fasilitas"
                className="rounded-full px-4 py-1.5 text-slate-600 hover:bg-white hover:text-indigo-600 hover:shadow-xs transition"
              >
                Fasilitas
              </a>
              <a
                href="/#ulasan"
                className="rounded-full px-4 py-1.5 text-slate-600 hover:bg-white hover:text-indigo-600 hover:shadow-xs transition"
              >
                Ulasan
              </a>
              {isLoggedIn && (
                <Link
                  to="/my-bookings"
                  className="rounded-full px-4 py-1.5 text-slate-600 hover:bg-white hover:text-indigo-600 hover:shadow-xs transition"
                >
                  Booking Saya
                </Link>
              )}
            </nav>

            {/* Right Actions */}
            <div className="flex items-center gap-2.5 text-xs font-semibold">
              <span className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                24/7 Concierge
              </span>
              {isLoggedIn ? (
                <>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="rounded-full bg-indigo-50 px-3.5 py-1.5 text-indigo-700 hover:bg-indigo-100 transition"
                    >
                      Admin
                    </Link>
                  )}
                  <Link
                    to="/profile"
                    className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-slate-700 hover:bg-slate-50 transition"
                  >
                    Profil
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="rounded-full bg-slate-100 px-3.5 py-1.5 text-slate-700 hover:bg-slate-200 transition"
                  >
                    Keluar
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-slate-700 hover:bg-slate-50 transition"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-1.5 text-white shadow-md shadow-indigo-600/20 hover:opacity-95 transition"
                  >
                    Daftar
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>
      )}

        <main className={isAdminRoute ? 'w-full' : 'w-full px-6 py-8'}>
          <Routes>
            <Route path="/" element={<HotelsPage />} />
            <Route path="/hotels/:id" element={<HotelDetailPage />} />
            <Route path="/rooms/:id" element={<RoomDetailPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/my-bookings" element={<MyBookingsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>

        {!isAdminRoute && (
          <footer className="border-t border-slate-200 bg-white mt-12">
            <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-6 py-6 text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <HotelLogo className="h-6 w-6 rounded-lg" />
                <span className="font-bold text-slate-900">Grand Nusantara</span>
                <span>•</span>
                <span>Sistem Pemesanan Hotel Modern</span>
              </div>
              <div className="flex items-center gap-5">
                <Link to="/" className="hover:text-slate-900">
                  Jelajahi Hotel
                </Link>
                <Link to="/my-bookings" className="hover:text-slate-900">
                  Booking Saya
                </Link>
                <Link to="/login" className="hover:text-slate-900">
                  Masuk
                </Link>
              </div>
              <div>© 2026 HotelBooking. All rights reserved.</div>
            </div>
          </footer>
        )}
      </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
