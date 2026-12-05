import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateRoomDto } from './dto/create-room.dto.js';
import { UpdateRoomDto } from './dto/update-room.dto.js';

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateRoomDto) {
    const hotel = await this.prisma.hotel.findUnique({
      where: { id: dto.hotelId },
    });
    if (!hotel) {
      throw new NotFoundException('Hotel tidak ditemukan');
    }

    return this.prisma.room.create({
      data: dto,
    });
  }

  findAll(hotelId?: string) {
    return this.prisma.room.findMany({
      where: hotelId ? { hotelId } : undefined,
      include: {
        hotel: {
          select: { id: true, name: true, city: true },
        },
      },
      orderBy: { roomNumber: 'asc' },
    });
  }

  async findAvailable(checkInStr: string, checkOutStr: string, hotelId?: string) {
    const checkIn = new Date(checkInStr);
    const checkOut = new Date(checkOutStr);

    if (
      Number.isNaN(checkIn.getTime()) ||
      Number.isNaN(checkOut.getTime()) ||
      checkOut <= checkIn
    ) {
      throw new BadRequestException(
        'Tanggal checkIn dan checkOut tidak valid (checkOut harus setelah checkIn)',
      );
    }

    return this.prisma.room.findMany({
      where: {
        isAvailable: true,
        ...(hotelId ? { hotelId } : {}),
        bookings: {
          none: {
            status: {
              in: [BookingStatus.PENDING, BookingStatus.CONFIRMED],
            },
            AND: [{ checkIn: { lt: checkOut } }, { checkOut: { gt: checkIn } }],
          },
        },
      },
      include: {
        hotel: {
          select: { id: true, name: true, city: true, address: true },
        },
      },
      orderBy: { pricePerNight: 'asc' },
    });
  }

  async findOne(id: string) {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: { hotel: true },
    });

    if (!room) {
      throw new NotFoundException('Kamar tidak ditemukan');
    }

    return room;
  }

  async update(id: string, dto: UpdateRoomDto) {
    await this.findOne(id);
    return this.prisma.room.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.room.delete({
      where: { id },
    });
  }
}
