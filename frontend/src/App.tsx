import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import HotelsPage from './pages/HotelsPage';
import HotelDetailPage from './pages/HotelDetailPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import MyBookingsPage from './pages/MyBookingsPage';

export default function App() {
  const isLoggedIn = Boolean(localStorage.getItem('token'));

  const handleLogout = () => {
    localStorage.removeItem('token');
    window.location.href = '/';
  };

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link to="/" className="text-lg font-bold text-blue-600">
              HotelBooking
            </Link>
            <nav className="flex items-center gap-4 text-sm font-medium">
              <Link to="/" className="text-slate-600 hover:text-slate-900">
                Hotel
              </Link>
              {isLoggedIn ? (
                <>
                  <Link
                    to="/my-bookings"
                    className="text-slate-600 hover:text-slate-900"
                  >
                    Booking Saya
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

        <main className="mx-auto max-w-6xl px-4 py-8">
          <Routes>
            <Route path="/" element={<HotelsPage />} />
            <Route path="/hotels/:id" element={<HotelDetailPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/my-bookings" element={<MyBookingsPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
