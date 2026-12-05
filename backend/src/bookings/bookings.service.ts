import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateBookingDto) {
    const checkIn = new Date(dto.checkIn);
    const checkOut = new Date(dto.checkOut);

    if (
      Number.isNaN(checkIn.getTime()) ||
      Number.isNaN(checkOut.getTime()) ||
      checkOut <= checkIn
    ) {
      throw new BadRequestException(
        'Tanggal checkIn dan checkOut tidak valid (checkOut harus setelah checkIn)',
      );
    }

    const nights = Math.ceil(
      (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24),
    );

    return this.prisma.$transaction(async (tx) => {
      const room = await tx.room.findUnique({
        where: { id: dto.roomId },
      });

      if (!room || !room.isAvailable) {
        throw new NotFoundException('Kamar tidak ditemukan atau tidak tersedia');
      }

      const conflictingBooking = await tx.booking.findFirst({
        where: {
          roomId: dto.roomId,
          status: {
            in: [BookingStatus.PENDING, BookingStatus.CONFIRMED],
          },
          AND: [{ checkIn: { lt: checkOut } }, { checkOut: { gt: checkIn } }],
        },
      });

      if (conflictingBooking) {
        throw new ConflictException(
          'Kamar sudah dipesan pada rentang tanggal tersebut',
        );
      }

      const totalPrice = nights * room.pricePerNight;

      return tx.booking.create({
        data: {
          userId,
          roomId: dto.roomId,
          checkIn,
          checkOut,
          totalPrice,
          status: BookingStatus.PENDING,
        },
        include: {
          room: {
            include: {
              hotel: {
                select: { id: true, name: true, city: true },
              },
            },
          },
        },
      });
    });
  }

  findMyBookings(userId: string) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: {
        room: {
          include: {
            hotel: {
              select: { id: true, name: true, city: true },
            },
          },
        },
        payment: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findAll() {
    return this.prisma.booking.findMany({
      include: {
        user: {
          select: { id: true, email: true, fullName: true },
        },
        room: {
          include: {
            hotel: {
              select: { id: true, name: true, city: true },
            },
          },
        },
        payment: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async cancel(id: string, userId: string, role: Role) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
    });

    if (!booking) {
      throw new NotFoundException('Booking tidak ditemukan');
    }

    if (role !== Role.ADMIN && booking.userId !== userId) {
      throw new ForbiddenException('Anda tidak berhak membatalkan booking ini');
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('Booking sudah dibatalkan');
    }

    return this.prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED },
    });
  }
}
