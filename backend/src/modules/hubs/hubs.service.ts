import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { VehicleStatus } from '@prisma/client';

@Injectable()
export class HubsService {
  constructor(private prisma: PrismaService) {}

  async getAll() {
    return this.prisma.hub.findMany({
      where: { isActive: true },
      include: {
        _count: { select: { vehicles: { where: { status: VehicleStatus.AVAILABLE } } } },
      },
    });
  }

  async getById(id: string) {
    const hub = await this.prisma.hub.findUnique({
      where: { id },
      include: {
        vehicles: {
          where: { isActive: true },
          select: { id: true, model: true, status: true, batteryLevel: true, registrationNo: true },
        },
      },
    });
    if (!hub) throw new NotFoundException('Hub not found');
    return hub;
  }

  async getVehiclesByHub(hubId: string) {
    const hub = await this.prisma.hub.findUnique({ where: { id: hubId } });
    if (!hub) throw new NotFoundException('Hub not found');
    return this.prisma.vehicle.findMany({
      where: { hubId, isActive: true },
      orderBy: { batteryLevel: 'desc' },
    });
  }

  async updateVehicleStatus(vehicleId: string, status: VehicleStatus, operatorId: string) {
    const vehicle = await this.prisma.vehicle.findUnique({ where: { id: vehicleId } });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    return this.prisma.vehicle.update({ where: { id: vehicleId }, data: { status } });
  }
}
