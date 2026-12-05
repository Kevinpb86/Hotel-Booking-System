import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';

interface Hotel {
  id: string;
  name: string;
  description?: string;
  address: string;
  city: string;
  rating: number;
  imageUrl?: string;
  _count?: { rooms: number };
}

export default function HotelsPage() {
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHotels = async (cityFilter?: string) => {
    setLoading(true);
    setError('');
    try {
      const query = cityFilter ? `?city=${encodeURIComponent(cityFilter)}` : '';
      const data = await apiFetch<Hotel[]>(`/hotels${query}`);
      setHotels(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat hotel');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHotels();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchHotels(city.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daftar Hotel</h1>
          <p className="text-sm text-slate-600">
            Temukan kamar terbaik untuk menginap Anda.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Cari kota (mis. Jakarta)..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Cari
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Memuat daftar hotel...</p>
      ) : hotels.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Belum ada hotel yang tersedia.
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {hotels.map((hotel) => (
            <Link
              key={hotel.id}
              to={`/hotels/${hotel.id}`}
              className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
            >
              <div className="h-44 bg-slate-200">
                {hotel.imageUrl ? (
                  <img
                    src={hotel.imageUrl}
                    alt={hotel.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-slate-400">
                    Tidak ada gambar
                  </div>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-blue-600">
                    {hotel.city}
                  </span>
                  <span className="text-xs font-semibold text-amber-600">
                    ★ {hotel.rating.toFixed(1)}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-semibold text-slate-900 group-hover:text-blue-600">
                  {hotel.name}
                </h2>
                <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                  {hotel.address}
                </p>
                {hotel._count && (
                  <p className="mt-3 text-xs text-slate-500">
                    {hotel._count.rooms} kamar tersedia
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
