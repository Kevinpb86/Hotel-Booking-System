import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import HotelsPage from './pages/HotelsPage';
import HotelDetailPage from './pages/HotelDetailPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import MyBookingsPage from './pages/MyBookingsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ProfilePage from './pages/ProfilePage';
import RoomDetailPage from './pages/RoomDetailPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  const isLoggedIn = Boolean(localStorage.getItem('token'));
  const userStr = localStorage.getItem('user');
  const isAdmin = userStr ? JSON.parse(userStr)?.role === 'ADMIN' : false;

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/';
  };

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
            <Link to="/" className="text-lg font-bold text-blue-600">
              HotelBooking
            </Link>
            <nav className="flex items-center gap-4 text-sm font-medium">
              <Link to="/" className="text-slate-600 hover:text-slate-900">
                Hotel
              </Link>
              {isLoggedIn ? (
                <>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="text-indigo-600 hover:text-indigo-800"
                    >
                      Admin
                    </Link>
                  )}
                  <Link
                    to="/my-bookings"
                    className="text-slate-600 hover:text-slate-900"
                  >
                    Booking Saya
                  </Link>
                  <Link
                    to="/profile"
                    className="text-slate-600 hover:text-slate-900"
                  >
                    Profil
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-700 hover:bg-slate-200"
                  >
                    Keluar
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="text-slate-600 hover:text-slate-900"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-700"
                  >
                    Daftar
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>

        <main className="w-full px-6 py-8">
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
      </div>
    </BrowserRouter>
  );
}
