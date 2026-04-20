import { Controller, Get, Param, Patch, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { VehicleStatus } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HubsService } from './hubs.service';

class UpdateVehicleStatusDto {
  @ApiProperty({ enum: VehicleStatus })
  @IsEnum(VehicleStatus)
  status: VehicleStatus;
}

@ApiTags('Hubs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('hubs')
export class HubsController {
  constructor(private hubsService: HubsService) {}

  @Get()
  getAll() {
    return this.hubsService.getAll();
  }

  @Get(':id')
  getHub(@Param('id') id: string) {
    return this.hubsService.getById(id);
  }

  @Get(':id/vehicles')
  getVehicles(@Param('id') id: string) {
    return this.hubsService.getVehiclesByHub(id);
  }

  @Patch(':hubId/vehicles/:vehicleId/status')
  updateVehicleStatus(
    @Param('vehicleId') vehicleId: string,
    @Body() dto: UpdateVehicleStatusDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.hubsService.updateVehicleStatus(vehicleId, dto.status, user.id);
  }
}
