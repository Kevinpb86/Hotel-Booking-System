import { BadRequestException } from '@nestjs/common';
import { vi } from 'vitest';
import { BookingsService } from './bookings.service';

describe('BookingsService', () => {
  const mockRoom = {
    id: 'room-1',
    roomNumber: '101',
    pricePerNight: 1000000,
    isAvailable: true,
  };

  const createService = () => {
    const prismaMock = {
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          room: { findUnique: vi.fn().mockResolvedValue(mockRoom) },
          booking: {
            findFirst: vi.fn().mockResolvedValue(null),
            create: vi.fn().mockImplementation(async ({ data }) => ({
              id: 'booking-1',
              ...data,
              room: {
                roomNumber: mockRoom.roomNumber,
                hotel: { id: 'h-1', name: 'Grand Nusantara', city: 'Jakarta' },
              },
            })),
          },
        };
        return cb(tx);
      }),
    };

    return new BookingsService(prismaMock as never);
  };

  it('menghitung totalPrice dengan diskon promo GRAND10 (10%)', async () => {
    const service = createService();
    const res = await service.create('user-1', {
      roomId: 'room-1',
      checkIn: '2026-12-20T00:00:00.000Z',
      checkOut: '2026-12-22T00:00:00.000Z',
      promoCode: 'GRAND10',
    });
    expect(res.totalPrice).toBe(1800000);
  });

  it('menghitung totalPrice tanpa diskon jika promoCode tidak valid', async () => {
    const service = createService();
    const res = await service.create('user-1', {
      roomId: 'room-1',
      checkIn: '2026-12-20T00:00:00.000Z',
      checkOut: '2026-12-21T00:00:00.000Z',
      promoCode: 'INVALID',
    });
    expect(res.totalPrice).toBe(1000000);
  });

  it('menolak jika checkOut <= checkIn', async () => {
    const service = createService();
    await expect(
      service.create('user-1', {
        roomId: 'room-1',
        checkIn: '2026-12-22T00:00:00.000Z',
        checkOut: '2026-12-20T00:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
