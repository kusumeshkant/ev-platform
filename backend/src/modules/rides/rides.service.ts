import {
  Injectable, BadRequestException, NotFoundException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { VehicleStatus, RideStatus } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class RidesService {
  constructor(
    private prisma: PrismaService,
    private vehiclesService: VehiclesService,
  ) {}

  async startRide(userId: string, vehicleId: string, lat: number, lng: number) {
    const vehicle = await this.vehiclesService.getById(vehicleId);
    if (vehicle.status !== VehicleStatus.AVAILABLE) {
      throw new BadRequestException('Vehicle is not available');
    }

    const activeRide = await this.prisma.ride.findFirst({
      where: { userId, status: RideStatus.ACTIVE },
    });
    if (activeRide) throw new BadRequestException('You already have an active ride');

    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet || wallet.balance < 10) {
      throw new BadRequestException('Insufficient wallet balance');
    }

    const [ride] = await this.prisma.$transaction([
      this.prisma.ride.create({
        data: { userId, vehicleId, startLat: lat, startLng: lng, unlockCode: uuidv4().slice(0, 6).toUpperCase() },
      }),
      this.prisma.vehicle.update({
        where: { id: vehicleId },
        data: { status: VehicleStatus.IN_RIDE },
      }),
    ]);

    return ride;
  }

  async endRide(userId: string, rideId: string, lat: number, lng: number) {
    const ride = await this.prisma.ride.findUnique({
      where: { id: rideId },
      include: { vehicle: true },
    });
    if (!ride) throw new NotFoundException('Ride not found');
    if (ride.userId !== userId) throw new ForbiddenException();
    if (ride.status !== RideStatus.ACTIVE) throw new BadRequestException('Ride is not active');

    const endedAt = new Date();
    const durationSecs = Math.floor((endedAt.getTime() - ride.startedAt.getTime()) / 1000);
    const fareAmount = parseFloat(((durationSecs / 60) * ride.vehicle.ratePerMinute).toFixed(2));

    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet || wallet.balance < fareAmount) {
      throw new BadRequestException('Insufficient wallet balance for fare');
    }

    const [updatedRide] = await this.prisma.$transaction([
      this.prisma.ride.update({
        where: { id: rideId },
        data: { status: RideStatus.COMPLETED, endedAt, endLat: lat, endLng: lng, durationSecs, fareAmount },
      }),
      this.prisma.vehicle.update({
        where: { id: ride.vehicleId },
        data: { status: VehicleStatus.AVAILABLE, lat, lng },
      }),
      this.prisma.wallet.update({
        where: { userId },
        data: { balance: { decrement: fareAmount } },
      }),
      this.prisma.transaction.create({
        data: {
          walletId: wallet.id,
          rideId,
          type: 'RIDE_DEBIT',
          amount: fareAmount,
          status: 'SUCCESS',
          description: `Ride fare for ${Math.ceil(durationSecs / 60)} min`,
        },
      }),
    ]);

    return updatedRide;
  }

  async getActiveRide(userId: string) {
    return this.prisma.ride.findFirst({
      where: { userId, status: RideStatus.ACTIVE },
      include: { vehicle: true },
    });
  }

  async getRideHistory(userId: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;
    const [rides, total] = await this.prisma.$transaction([
      this.prisma.ride.findMany({
        where: { userId, status: { not: RideStatus.ACTIVE } },
        orderBy: { startedAt: 'desc' },
        skip,
        take: limit,
        include: { vehicle: { select: { model: true, imageUrl: true } } },
      }),
      this.prisma.ride.count({ where: { userId, status: { not: RideStatus.ACTIVE } } }),
    ]);
    return { rides, total, page, limit };
  }
}
