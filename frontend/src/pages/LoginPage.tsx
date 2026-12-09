import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api';

interface LoginResponse {
  accessToken: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
  };
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fillDemo = () => {
    setEmail('admin@hotel.com');
    setPassword('admin123');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('token', data.accessToken);
      localStorage.setItem('user', JSON.stringify(data.user));
      navigate(data.user.role === 'ADMIN' ? '/admin' : '/');
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto my-4 w-full max-w-5xl grid md:grid-cols-12 rounded-3xl bg-white shadow-xl overflow-hidden border border-slate-200/80">
      {/* Left Visual Hero Panel */}
      <div className="hidden md:flex md:col-span-7 relative flex-col justify-between p-8 text-white bg-indigo-950 overflow-hidden min-h-[520px]">
        <img
          src="https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80"
          alt="Luxury Hotel"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-indigo-950/50 to-slate-950/40" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-700 font-extrabold text-sm shadow-lg">
              HB
            </div>
            <div>
              <div className="text-base font-bold tracking-tight">HotelBooking</div>
              <div className="text-[11px] text-indigo-200 font-medium">
                Hospitality Management
              </div>
            </div>
          </div>
          <span className="rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1 text-[11px] font-medium">
            Portal v1.0
          </span>
        </div>

        <div className="relative z-10 space-y-5">
          <div className="space-y-2">
            <h2 className="text-3xl font-bold leading-tight tracking-tight">
              Kendali Penuh atas Properti & Pengalaman Tamu.
            </h2>
            <p className="text-xs text-slate-200/90 max-w-md leading-relaxed">
              Pantau tingkat okupansi, kelola ketersediaan kamar secara real-time,
              dan verifikasi reservasi dalam satu sistem terpadu.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 max-w-md">
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 p-3.5">
              <div className="text-[11px] text-indigo-200">Okupansi Rata-rata</div>
              <div className="mt-1 text-xl font-bold">
                82.4% <span className="text-xs font-medium text-emerald-300">+12%</span>
              </div>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 p-3.5">
              <div className="text-[11px] text-indigo-200">Kepuasan Tamu</div>
              <div className="mt-1 text-xl font-bold">
                ★ 4.85 <span className="text-xs font-medium text-amber-300">/ 5.0</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Login Form */}
      <div className="md:col-span-5 p-8 sm:p-10 flex flex-col justify-center bg-white">
        <div className="mb-7">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
            Masuk Akun
          </span>
          <h1 className="mt-3 text-2xl font-bold text-slate-900 tracking-tight">
            Selamat Datang
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Masuk sebagai tamu atau administrator untuk melanjutkan.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@hotel.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 transition"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
              >
                {showPassword ? 'Sembunyikan' : 'Tampilkan'}
              </button>
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 transition"
            />
          </div>

          <div className="flex items-center justify-between text-xs pt-0.5">
            <button
              type="button"
              onClick={fillDemo}
              className="font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Isi Akun Demo Admin
            </button>
            <Link
              to="/register"
              className="font-medium text-slate-500 hover:text-slate-900"
            >
              Daftar Akun Baru
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 hover:opacity-95 disabled:opacity-50 transition"
          >
            {loading ? 'Memproses...' : 'Masuk ke Sistem →'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-400">
          Dilindungi dengan JWT & Role-Based Access Control
        </div>
      </div>
    </div>
  );
}
