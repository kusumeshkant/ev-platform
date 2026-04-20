import { Controller, Post, Get, Param, Body, Query, UseGuards, ParseIntPipe, DefaultValuePipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { IsString, IsNumber } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RidesService } from './rides.service';

class StartRideDto {
  @ApiProperty() @IsString() vehicleId: string;
  @ApiProperty() @IsNumber() lat: number;
  @ApiProperty() @IsNumber() lng: number;
}

class EndRideDto {
  @ApiProperty() @IsNumber() lat: number;
  @ApiProperty() @IsNumber() lng: number;
}

@ApiTags('Rides')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('rides')
export class RidesController {
  constructor(private ridesService: RidesService) {}

  @Post('start')
  startRide(@CurrentUser() user: { id: string }, @Body() dto: StartRideDto) {
    return this.ridesService.startRide(user.id, dto.vehicleId, dto.lat, dto.lng);
  }

  @Post(':id/end')
  endRide(@CurrentUser() user: { id: string }, @Param('id') id: string, @Body() dto: EndRideDto) {
    return this.ridesService.endRide(user.id, id, dto.lat, dto.lng);
  }

  @Get('active')
  getActive(@CurrentUser() user: { id: string }) {
    return this.ridesService.getActiveRide(user.id);
  }

  @Get('history')
  getHistory(
    @CurrentUser() user: { id: string },
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return this.ridesService.getRideHistory(user.id, page, limit);
  }
}
