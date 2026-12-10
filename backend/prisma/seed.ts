import 'dotenv/config';
import {
  BookingStatus,
  PaymentStatus,
  PrismaClient,
  Role,
  RoomType,
} from '@prisma/client';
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

  const guestProfiles = [
    { email: 'guest@hotel.com', fullName: 'Budi Santoso', phone: '089876543210' },
    { email: 'prabu.wijaya@nusantara.id', fullName: 'Prabu Wijaya', phone: '08119402771' },
    { email: 'clarissa.t@gmail.com', fullName: 'Clarissa Tanuwijaya', phone: '081288391122' },
    { email: 'henrik.l@nordic.co', fullName: 'Henrik Lindqvist', phone: '081377445566' },
    { email: 'nadia.kusuma@gmail.com', fullName: 'Nadia Kusuma', phone: '081599223344' },
    { email: 'siti.rahma@yahoo.co.id', fullName: 'Siti Rahmawati', phone: '081766554433' },
    { email: 'kenji.t@tokyo.jp', fullName: 'Kenji Takahashi', phone: '081822334455' },
    { email: 'rina.melati@gmail.com', fullName: 'Rina Melati', phone: '081933445566' },
    { email: 'dimas.pratama@corp.id', fullName: 'Dimas Pratama', phone: '082144556677' },
    { email: 'tara.amelia@gmail.com', fullName: 'Tara Amelia', phone: '082255667788' },
  ];

  const seededGuests = [];
  for (const gp of guestProfiles) {
    const user = await prisma.user.upsert({
      where: { email: gp.email },
      update: { fullName: gp.fullName, phone: gp.phone },
      create: {
        email: gp.email,
        password: guestPassword,
        fullName: gp.fullName,
        phone: gp.phone,
        role: Role.GUEST,
      },
    });
    seededGuests.push(user);
  }

  // Bersihkan data transaksi & ulasan lama agar seed bersifat idempoten
  await prisma.payment.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.review.deleteMany();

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

  const hotel = await prisma.hotel.create({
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
            isAvailable: false,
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
            isAvailable: false,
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
    include: { rooms: true },
  });

  const dayOffset = (days: number) => {
    const d = new Date();
    d.setHours(14, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return d;
  };

  const roomByNumber = new Map(hotel.rooms.map((r) => [r.roomNumber, r]));

  const bookingSpecs: {
    guestIdx: number;
    roomNo: string;
    inOffset: number;
    outOffset: number;
    status: BookingStatus;
    payMethod?: string;
  }[] = [
    { guestIdx: 1, roomNo: '303', inOffset: -5, outOffset: -2, status: BookingStatus.CONFIRMED, payMethod: 'KARTU_KREDIT' },
    { guestIdx: 1, roomNo: '304', inOffset: -1, outOffset: 2, status: BookingStatus.CONFIRMED, payMethod: 'KARTU_KREDIT' },
    { guestIdx: 2, roomNo: '201', inOffset: -4, outOffset: -2, status: BookingStatus.CONFIRMED, payMethod: 'TRANSFER_BANK' },
    { guestIdx: 2, roomNo: '202', inOffset: 0, outOffset: 2, status: BookingStatus.CONFIRMED, payMethod: 'VIRTUAL_ACCOUNT' },
    { guestIdx: 3, roomNo: '301', inOffset: -3, outOffset: 1, status: BookingStatus.CONFIRMED, payMethod: 'KARTU_KREDIT' },
    { guestIdx: 3, roomNo: '302', inOffset: 2, outOffset: 4, status: BookingStatus.PENDING },
    { guestIdx: 0, roomNo: '101', inOffset: -2, outOffset: 0, status: BookingStatus.CONFIRMED, payMethod: 'EWALLET' },
    { guestIdx: 4, roomNo: '102', inOffset: 0, outOffset: 2, status: BookingStatus.PENDING },
    { guestIdx: 5, roomNo: '203', inOffset: 1, outOffset: 3, status: BookingStatus.PENDING },
    { guestIdx: 6, roomNo: '103', inOffset: -3, outOffset: -1, status: BookingStatus.CANCELLED },
  ];

  for (let i = 0; i < bookingSpecs.length; i++) {
    const spec = bookingSpecs[i];
    const guest = seededGuests[spec.guestIdx];
    const room = roomByNumber.get(spec.roomNo);
    if (!guest || !room) continue;

    const nights = Math.max(1, spec.outOffset - spec.inOffset);
    const totalPrice = nights * room.pricePerNight;

    const createdBooking = await prisma.booking.create({
      data: {
        userId: guest.id,
        roomId: room.id,
        checkIn: dayOffset(spec.inOffset),
        checkOut: dayOffset(spec.outOffset),
        totalPrice,
        status: spec.status,
      },
    });

    if (spec.status === BookingStatus.CONFIRMED && spec.payMethod) {
      await prisma.payment.create({
        data: {
          bookingId: createdBooking.id,
          amount: totalPrice,
          method: spec.payMethod,
          status: PaymentStatus.PAID,
          transactionId: `TRX-SEED-${1001 + i}`,
          paidAt: dayOffset(spec.inOffset),
        },
      });
    }
  }

  const reviewSpecs = [
    { guestIdx: 1, rating: 5, comment: 'Pelayanan butler di Presidential Suite luar biasa, check-in sangat cepat dan nyaman.' },
    { guestIdx: 2, rating: 5, comment: 'Kamar deluxe bersih, pemandangan kolam renang sangat menenangkan untuk staycation.' },
    { guestIdx: 3, rating: 5, comment: 'Akses Executive Lounge dan sarapan paginya sangat lengkap dan berkelas.' },
    { guestIdx: 0, rating: 4, comment: 'Lokasi strategis di pusat bisnis Jakarta, Wi-Fi kencang untuk kerja.' },
    { guestIdx: 4, rating: 5, comment: 'Staf front office sangat ramah dan membantu kebutuhan keluarga kami.' },
    { guestIdx: 5, rating: 5, comment: 'Infinity pool dan layanan spa-nya sangat memuaskan, pasti kembali lagi.' },
    { guestIdx: 6, rating: 4, comment: 'Kamar tenang dan kasur sangat empuk, cocok untuk perjalanan dinas.' },
    { guestIdx: 7, rating: 5, comment: 'Proses reservasi online instan dan transparan tanpa biaya tersembunyi.' },
    { guestIdx: 8, rating: 4, comment: 'Restoran fine dining menyajikan menu Nusantara yang autentik dan lezat.' },
    { guestIdx: 9, rating: 5, comment: 'Interior kamar elegan, smart TV berfungsi baik, dan kebersihan terjaga.' },
  ];

  await prisma.review.createMany({
    data: reviewSpecs.map((rev) => ({
      userId: seededGuests[rev.guestIdx].id,
      rating: rev.rating,
      comment: rev.comment,
    })),
  });

  console.log('Seed lengkap: 10 tamu, 12 kamar, 10 booking & folio, serta 10 ulasan berhasil dibuat.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
