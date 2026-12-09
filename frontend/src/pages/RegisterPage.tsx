import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api';

interface RegisterResponse {
  accessToken: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
  };
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (res: { credential: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            options: { theme?: string; size?: string; width?: number; text?: string },
          ) => void;
        };
      };
    };
  }
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

  useEffect(() => {
    if (!googleClientId || !window.google || !googleBtnRef.current) return;

    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: async (response) => {
        setError('');
        setLoading(true);
        try {
          const data = await apiFetch<RegisterResponse>('/auth/google', {
            method: 'POST',
            body: JSON.stringify({ credential: response.credential }),
          });
          localStorage.setItem('token', data.accessToken);
          localStorage.setItem('user', JSON.stringify(data.user));
          navigate('/');
          window.location.reload();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Daftar dengan Google gagal');
        } finally {
          setLoading(false);
        }
      },
    });

    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'outline',
      size: 'large',
      width: 320,
      text: 'signup_with',
    });
  }, [googleClientId, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<RegisterResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password }),
      });
      localStorage.setItem('token', data.accessToken);
      localStorage.setItem('user', JSON.stringify(data.user));
      navigate('/');
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registrasi gagal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto my-4 w-full max-w-5xl grid md:grid-cols-12 rounded-3xl bg-white shadow-xl overflow-hidden border border-slate-200/80">
      {/* Left Visual Hero Panel */}
      <div className="hidden md:flex md:col-span-7 relative flex-col justify-between p-8 text-white bg-indigo-950 overflow-hidden min-h-[520px]">
        <img
          src="https://images.unsplash.com/photo-1582719508461-905c673771fd?w=1200&q=80"
          alt="Luxury Hotel"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-indigo-950/50 to-slate-950/40" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-700 font-extrabold text-sm shadow-lg">
            HB
          </div>
          <div>
            <div className="text-base font-bold tracking-tight">HotelBooking</div>
            <div className="text-[11px] text-indigo-200 font-medium">
              Grand Nusantara Hotel
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-3">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Mulai Pengalaman Menginap Terbaik Anda.
          </h2>
          <p className="text-xs text-slate-200/90 max-w-md leading-relaxed">
            Daftar gratis untuk memesan kamar secara instan, memantau riwayat
            reservasi, dan menikmati penawaran eksklusif.
          </p>
        </div>
      </div>

      {/* Right Register Form */}
      <div className="md:col-span-5 p-8 sm:p-10 flex flex-col justify-center bg-white">
        <div className="mb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
            Buat Akun Baru
          </span>
          <h1 className="mt-3 text-2xl font-bold text-slate-900 tracking-tight">
            Daftar Tamu
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Lengkapi data diri Anda untuk mulai memesan kamar.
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
              Nama Lengkap
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Budi Santoso"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="budi@email.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password (min. 6 karakter)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 hover:opacity-95 disabled:opacity-50 transition"
          >
            {loading ? 'Memproses...' : 'Daftar Sekarang →'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-[11px] font-medium text-slate-400">atau</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {googleClientId ? (
          <div ref={googleBtnRef} className="flex justify-center" />
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center text-[11px] text-amber-800">
            Tambahkan <code>VITE_GOOGLE_CLIENT_ID</code> di <code>frontend/.env</code> untuk mengaktifkan tombol Google Sign-In asli.
          </div>
        )}

        <p className="mt-5 text-center text-xs text-slate-500">
          Sudah punya akun?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
