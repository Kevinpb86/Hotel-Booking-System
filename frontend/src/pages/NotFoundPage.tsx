import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center space-y-4">
      <div className="text-5xl font-extrabold text-indigo-600">404</div>
      <h1 className="text-xl font-bold text-slate-900">Halaman Tidak Ditemukan</h1>
      <p className="text-xs text-slate-500">
        Maaf, halaman yang Anda cari tidak tersedia atau telah dipindahkan.
      </p>
      <Link
        to="/"
        className="inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 transition"
      >
        Kembali ke Beranda
      </Link>
    </div>
  );
}
