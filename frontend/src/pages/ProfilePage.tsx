import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

interface Profile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: string;
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<Profile>('/auth/me')
      .then((data) => {
        setProfile(data);
        setFullName(data.fullName);
        setPhone(data.phone ?? '');
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Gagal memuat profil'),
      );
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setSaving(true);
    try {
      const updated = await apiFetch<Profile>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone }),
      });
      setProfile(updated);
      localStorage.setItem('user', JSON.stringify(updated));
      setMessage('Profil berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil');
    } finally {
      setSaving(false);
    }
  };

  if (!profile && !error) {
    return <p className="text-sm text-slate-500 text-center">Memuat profil...</p>;
  }

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Profil Saya</h1>
        <p className="text-xs text-slate-500">Perbarui informasi akun Anda.</p>
      </div>

      {message && (
        <div className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4 text-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Email
          </label>
          <input
            type="email"
            disabled
            value={profile?.email ?? ''}
            className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-slate-500"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Nama Lengkap
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Nomor HP
          </label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="081234567890"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </form>
    </div>
  );
}
