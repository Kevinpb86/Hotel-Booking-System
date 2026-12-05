import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, PaymentStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async pay(userId: string, role: Role, dto: CreatePaymentDto) {
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: dto.bookingId },
        include: { payment: true },
      });

      if (!booking) {
        throw new NotFoundException('Booking tidak ditemukan');
      }

      if (role !== Role.ADMIN && booking.userId !== userId) {
        throw new ForbiddenException('Anda tidak berhak membayar booking ini');
      }

      if (booking.status === BookingStatus.CANCELLED) {
        throw new BadRequestException('Booking yang dibatalkan tidak dapat dibayar');
      }

      if (booking.payment?.status === PaymentStatus.PAID) {
        throw new BadRequestException('Booking ini sudah dibayar');
      }

      const transactionId = `TRX-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      const payment = await tx.payment.upsert({
        where: { bookingId: booking.id },
        update: {
          method: dto.method,
          status: PaymentStatus.PAID,
          transactionId,
          paidAt: new Date(),
        },
        create: {
          bookingId: booking.id,
          amount: booking.totalPrice,
          method: dto.method,
          status: PaymentStatus.PAID,
          transactionId,
          paidAt: new Date(),
        },
      });

      await tx.booking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.CONFIRMED },
      });

      return payment;
    });
  }
}
