import 'dotenv/config';
import { PrismaClient, Role, RoomType } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import * as bcrypt from 'bcrypt';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL ?? '');
const prisma = new PrismaClient({ adapter });

async function main() {
  const adminPassword = await bcrypt.hash('admin123', 10);
  const guestPassword = await bcrypt.hash('guest123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@hotel.com' },
    update: {},
    create: {
      email: 'admin@hotel.com',
      password: adminPassword,
      fullName: 'Admin Hotel',
      phone: '081234567890',
      role: Role.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: 'guest@hotel.com' },
    update: {},
    create: {
      email: 'guest@hotel.com',
      password: guestPassword,
      fullName: 'Budi Santoso',
      phone: '089876543210',
      role: Role.GUEST,
    },
  });

  // Hapus hotel lain agar fokus hanya 1 hotel utama
  await prisma.hotel.deleteMany({
    where: {
      name: { not: 'Grand Nusantara Hotel' },
    },
  });

  // Reset Grand Nusantara Hotel agar kamar & fotonya terisi lengkap
  await prisma.hotel.deleteMany({
    where: { name: 'Grand Nusantara Hotel' },
  });

  await prisma.hotel.create({
    data: {
      name: 'Grand Nusantara Hotel',
      description:
        'Hotel bintang 5 di pusat bisnis Jakarta dengan fasilitas kolam renang infinity, spa, restoran fine dining, dan akses mudah ke pusat perbelanjaan.',
      address: 'Jl. Jenderal Sudirman Kav. 10',
      city: 'Jakarta',
      rating: 4.9,
      imageUrl:
        'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1400',
      rooms: {
        create: [
          {
            roomNumber: '101',
            type: RoomType.STANDARD,
            pricePerNight: 650000,
            capacity: 2,
            description: 'Kamar nyaman dengan pemandangan kota dan Wi-Fi berkecepatan tinggi.',
            imageUrl: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800',
          },
          {
            roomNumber: '102',
            type: RoomType.STANDARD,
            pricePerNight: 680000,
            capacity: 2,
            description: 'Kamar modern dengan tempat tidur queen dan meja kerja ergonomis.',
            imageUrl: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=800',
          },
          {
            roomNumber: '103',
            type: RoomType.STANDARD,
            pricePerNight: 700000,
            capacity: 2,
            description: 'Kamar tenang di lantai rendah dengan akses cepat ke lobi.',
            imageUrl: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800',
          },
          {
            roomNumber: '104',
            type: RoomType.STANDARD,
            pricePerNight: 720000,
            capacity: 2,
            description: 'Kamar twin bed ideal untuk perjalanan bisnis bersama rekan.',
            imageUrl: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=800',
          },
          {
            roomNumber: '201',
            type: RoomType.DELUXE,
            pricePerNight: 950000,
            capacity: 2,
            description: 'Kamar luas dengan balkon pribadi dan sarapan gratis untuk 2 orang.',
            imageUrl: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800',
          },
          {
            roomNumber: '202',
            type: RoomType.DELUXE,
            pricePerNight: 1050000,
            capacity: 3,
            description: 'Kamar deluxe dengan bathtub dan pemandangan kolam renang.',
            imageUrl: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=800',
          },
          {
            roomNumber: '203',
            type: RoomType.DELUXE,
            pricePerNight: 1100000,
            capacity: 3,
            description: 'Kamar sudut dengan jendela kaca penuh menghadap skyline Jakarta.',
            imageUrl: 'https://images.unsplash.com/photo-1591088398332-8a7791972843?w=800',
          },
          {
            roomNumber: '204',
            type: RoomType.DELUXE,
            pricePerNight: 1150000,
            capacity: 3,
            description: 'Kamar keluarga dengan sofa bed tambahan dan smart TV 55 inci.',
            imageUrl: 'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?w=800',
          },
          {
            roomNumber: '301',
            type: RoomType.SUITE,
            pricePerNight: 1850000,
            capacity: 4,
            description: 'Suite mewah dengan ruang tamu terpisah dan akses Executive Lounge.',
            imageUrl: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=800',
          },
          {
            roomNumber: '302',
            type: RoomType.SUITE,
            pricePerNight: 2100000,
            capacity: 4,
            description: 'Junior Suite elegan dengan ruang makan pribadi dan minibar gratis.',
            imageUrl: 'https://images.unsplash.com/photo-1590490359683-658d3d23f972?w=800',
          },
          {
            roomNumber: '303',
            type: RoomType.SUITE,
            pricePerNight: 2400000,
            capacity: 4,
            description: 'Presidential Suite dengan pemandangan panorama Jakarta 270 derajat.',
            imageUrl: 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?w=800',
          },
          {
            roomNumber: '304',
            type: RoomType.SUITE,
            pricePerNight: 2750000,
            capacity: 5,
            description: 'Penthouse Suite eksklusif dengan teras pribadi dan layanan butler.',
            imageUrl: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800',
          },
        ],
      },
    },
  });

  console.log('Seed 1 hotel utama berhasil dibuat.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
