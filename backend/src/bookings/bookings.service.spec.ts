import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConflictException, BadRequestException } from '@nestjs/common';
import { BookingsService } from './bookings.service.js';

describe('BookingsService', () => {
  let service: BookingsService;
  let mockTx: {
    room: { findUnique: ReturnType<typeof vi.fn> };
    booking: {
      findFirst: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
  };
  let mockPrisma: {
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockTx = {
      room: { findUnique: vi.fn() },
      booking: { findFirst: vi.fn(), create: vi.fn() },
    };
    mockPrisma = {
      $transaction: vi.fn((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
    };
    service = new BookingsService(mockPrisma as never);
  });

  it('should throw BadRequestException if checkOut <= checkIn', async () => {
    await expect(
      service.create('user-1', {
        roomId: 'room-1',
        checkIn: '2026-12-10',
        checkOut: '2026-12-10',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should throw ConflictException on overlapping booking (anti-double booking)', async () => {
    mockTx.room.findUnique.mockResolvedValue({
      id: 'room-1',
      isAvailable: true,
      pricePerNight: 500000,
    });
    mockTx.booking.findFirst.mockResolvedValue({ id: 'existing-booking' });

    await expect(
      service.create('user-1', {
        roomId: 'room-1',
        checkIn: '2026-12-10',
        checkOut: '2026-12-12',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should create booking and calculate totalPrice when room is available', async () => {
    mockTx.room.findUnique.mockResolvedValue({
      id: 'room-1',
      isAvailable: true,
      pricePerNight: 500000,
    });
    mockTx.booking.findFirst.mockResolvedValue(null);
    mockTx.booking.create.mockResolvedValue({
      id: 'new-booking',
      totalPrice: 1000000,
    });

    const result = await service.create('user-1', {
      roomId: 'room-1',
      checkIn: '2026-12-10',
      checkOut: '2026-12-12',
    });

    expect(result.totalPrice).toBe(1000000);
    expect(mockTx.booking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ totalPrice: 1000000 }),
      }),
    );
  });
});
