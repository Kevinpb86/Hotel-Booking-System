import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateHotelDto } from './dto/create-hotel.dto.js';
import { UpdateHotelDto } from './dto/update-hotel.dto.js';

@Injectable()
export class HotelsService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateHotelDto) {
    return this.prisma.hotel.create({
      data: dto,
    });
  }

  async findAll(city?: string) {
    const hotels = await this.prisma.hotel.findMany({
      where: city ? { city: { contains: city } } : undefined,
      include: {
        _count: {
          select: { rooms: true },
        },
        rooms: {
          select: { pricePerNight: true },
          orderBy: { pricePerNight: 'asc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return hotels.map(({ rooms, ...hotel }) => ({
      ...hotel,
      minPrice: rooms[0]?.pricePerNight ?? null,
    }));
  }

  async findOne(id: string) {
    const hotel = await this.prisma.hotel.findUnique({
      where: { id },
      include: { rooms: true },
    });

    if (!hotel) {
      throw new NotFoundException('Hotel tidak ditemukan');
    }

    return hotel;
  }

  async update(id: string, dto: UpdateHotelDto) {
    await this.findOne(id);
    return this.prisma.hotel.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.hotel.delete({
      where: { id },
    });
  }
}
