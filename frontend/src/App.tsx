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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {!isAdminRoute && (
        <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md shadow-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
            {/* Brand */}
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 text-xs font-extrabold text-white shadow-md shadow-indigo-600/20 group-hover:scale-105 transition">
                HB
              </div>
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
                <span className="font-bold text-slate-900">HotelBooking</span>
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
