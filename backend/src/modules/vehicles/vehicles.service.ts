import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { VehicleStatus } from '@prisma/client';

const EARTH_RADIUS_KM = 6371;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

@Injectable()
export class VehiclesService {
  constructor(private prisma: PrismaService) {}

  async getNearby(lat: number, lng: number, radiusKm = 2) {
    const vehicles = await this.prisma.vehicle.findMany({
      where: {
        status: VehicleStatus.AVAILABLE,
        isActive: true,
        lat: { not: null },
        lng: { not: null },
      },
    });

    return vehicles
      .map((v) => ({
        ...v,
        distanceMeters: haversineKm(lat, lng, v.lat!, v.lng!) * 1000,
      }))
      .filter((v) => v.distanceMeters <= radiusKm * 1000)
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .map(({ lat: vLat, lng: vLng, ...rest }) => ({ ...rest, lat: vLat, lng: vLng }));
  }

  async getById(id: string) {
    const vehicle = await this.prisma.vehicle.findUnique({ where: { id } });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    return vehicle;
  }

  async updateStatus(id: string, status: VehicleStatus, battery?: number) {
    return this.prisma.vehicle.update({
      where: { id },
      data: { status, ...(battery !== undefined && { batteryLevel: battery }) },
    });
  }

  async updateLocation(id: string, lat: number, lng: number, battery?: number) {
    return this.prisma.vehicle.update({
      where: { id },
      data: { lat, lng, ...(battery !== undefined && { batteryLevel: battery }) },
    });
  }
}
