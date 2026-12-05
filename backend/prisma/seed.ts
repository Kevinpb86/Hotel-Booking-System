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

  const existingHotels = await prisma.hotel.count();
  if (existingHotels === 0) {
    await prisma.hotel.create({
      data: {
        name: 'Grand Nusantara Hotel',
        description:
          'Hotel bintang 5 di pusat bisnis Jakarta dengan akses mudah ke pusat perbelanjaan.',
        address: 'Jl. Jenderal Sudirman Kav. 10',
        city: 'Jakarta',
        rating: 4.8,
        imageUrl:
          'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800',
        rooms: {
          create: [
            {
              roomNumber: '101',
              type: RoomType.STANDARD,
              pricePerNight: 650000,
              capacity: 2,
              description: 'Kamar nyaman dengan pemandangan kota.',
            },
            {
              roomNumber: '201',
              type: RoomType.DELUXE,
              pricePerNight: 950000,
              capacity: 2,
              description: 'Kamar luas dengan balkon dan sarapan gratis.',
            },
            {
              roomNumber: '301',
              type: RoomType.SUITE,
              pricePerNight: 1850000,
              capacity: 4,
              description: 'Suite mewah dengan ruang tamu terpisah.',
            },
          ],
        },
      },
    });

    await prisma.hotel.create({
      data: {
        name: 'Bali Sunset Resort',
        description:
          'Resort tepi pantai dengan pemandangan matahari terbenam yang memukau.',
        address: 'Jl. Pantai Kuta No. 88',
        city: 'Bali',
        rating: 4.9,
        imageUrl:
          'https://images.unsplash.com/photo-1582719508461-905c673771fd?w=800',
        rooms: {
          create: [
            {
              roomNumber: 'A1',
              type: RoomType.DELUXE,
              pricePerNight: 1200000,
              capacity: 2,
              description: 'Akses langsung ke kolam renang resort.',
            },
            {
              roomNumber: 'A2',
              type: RoomType.SUITE,
              pricePerNight: 2400000,
              capacity: 4,
              description: 'Villa suite dengan pemandangan laut.',
            },
          ],
        },
      },
    });

    await prisma.hotel.create({
      data: {
        name: 'Dago Highland Inn',
        description:
          'Penginapan sejuk di kawasan perbukitan Dago, cocok untuk liburan keluarga.',
        address: 'Jl. Ir. H. Juanda No. 120',
        city: 'Bandung',
        rating: 4.6,
        imageUrl:
          'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800',
        rooms: {
          create: [
            {
              roomNumber: 'B1',
              type: RoomType.STANDARD,
              pricePerNight: 450000,
              capacity: 2,
              description: 'Kamar hangat dengan udara pegunungan.',
            },
            {
              roomNumber: 'B2',
              type: RoomType.DELUXE,
              pricePerNight: 750000,
              capacity: 3,
              description: 'Kamar keluarga dengan pemandangan lembah.',
            },
          ],
        },
      },
    });
  }

  console.log('Seed data berhasil dibuat.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
