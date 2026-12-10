import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { GoogleAuthDto } from './dto/google-auth.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException('Email sudah terdaftar');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: hashedPassword,
        fullName: dto.fullName,
        phone: dto.phone,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });

    const accessToken = this.signToken(user.id, user.email, user.role);
    return { user, accessToken };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new UnauthorizedException('Email atau password salah');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email atau password salah');
    }

    const accessToken = this.signToken(user.id, user.email, user.role);

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
      },
      accessToken,
    };
  }

  async getProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: dto,
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });
  }

  async googleAuth(dto: GoogleAuthDto) {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(dto.credential)}`,
    );

    if (!res.ok) {
      throw new UnauthorizedException('Token Google tidak valid');
    }

    const payload = (await res.json()) as {
      email?: string;
      name?: string;
      email_verified?: string;
    };

    if (!payload.email) {
      throw new UnauthorizedException('Email Google tidak ditemukan');
    }

    let user = await this.prisma.user.findUnique({
      where: { email: payload.email },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      const randomPass = await bcrypt.hash(`google-${Date.now()}-${Math.random()}`, 10);
      user = await this.prisma.user.create({
        data: {
          email: payload.email,
          fullName: payload.name ?? payload.email.split('@')[0],
          password: randomPass,
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          createdAt: true,
        },
      });
    }

    const accessToken = this.signToken(user.id, user.email, user.role);
    return { user, accessToken };
  }

  async findAllUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        notes: true,
        role: true,
        createdAt: true,
        _count: {
          select: { bookings: true },
        },
        extraCharges: {
          orderBy: { createdAt: 'asc' },
        },
        conciergeRequests: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateGuestNotes(userId: string, notes: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { notes },
      select: { id: true, notes: true },
    });
  }

  async addExtraCharge(
    userId: string,
    dto: { date: string; description: string; category: string; amount: number },
  ) {
    return this.prisma.extraCharge.create({
      data: {
        userId,
        date: dto.date,
        description: dto.description,
        category: dto.category,
        amount: dto.amount,
      },
    });
  }

  async addConciergeRequest(
    userId: string,
    dto: { title: string; detail?: string },
  ) {
    return this.prisma.conciergeRequest.create({
      data: {
        userId,
        title: dto.title,
        detail: dto.detail ?? '',
        status: 'Terjadwal',
      },
    });
  }

  async toggleConciergeRequest(id: string) {
    const existing = await this.prisma.conciergeRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new UnauthorizedException('Permintaan concierge tidak ditemukan');
    }
    return this.prisma.conciergeRequest.update({
      where: { id },
      data: {
        status: existing.status === 'Terjadwal' ? 'Selesai' : 'Terjadwal',
      },
    });
  }

  private signToken(userId: string, email: string, role: string) {
    return this.jwtService.sign({
      sub: userId,
      email,
      role,
    });
  }
}
