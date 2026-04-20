import {
  WebSocketGateway, WebSocketServer, SubscribeMessage,
  MessageBody, ConnectedSocket, OnGatewayConnection, OnGatewayDisconnect,
} from '@nestjs/websockets';
import { UseGuards, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service';
import { VehiclesService } from '../vehicles/vehicles.service';

interface GpsPayload {
  vehicleId: string;
  lat: number;
  lng: number;
  battery?: number;
  speed?: number;
}

interface RideRoomPayload {
  rideId: string;
}

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/tracking' })
export class TrackingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(TrackingGateway.name);
  private readonly socketUserMap = new Map<string, string>();

  constructor(
    private jwt: JwtService,
    private config: ConfigService,
    private prisma: PrismaService,
    private vehiclesService: VehiclesService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token as string | undefined;
      if (!token) { client.disconnect(); return; }
      const payload = this.jwt.verify(token, { secret: this.config.get('JWT_SECRET') }) as { sub: string };
      this.socketUserMap.set(client.id, payload.sub);
      this.logger.debug(`Client connected: ${client.id} (user ${payload.sub})`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    this.socketUserMap.delete(client.id);
    this.logger.debug(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('gps:update')
  async handleGpsUpdate(@MessageBody() data: GpsPayload, @ConnectedSocket() client: Socket) {
    const userId = this.socketUserMap.get(client.id);
    if (!userId) return;

    await this.vehiclesService.updateLocation(data.vehicleId, data.lat, data.lng, data.battery);

    await this.prisma.gpsLog.create({
      data: {
        vehicleId: data.vehicleId,
        lat: data.lat,
        lng: data.lng,
        battery: data.battery,
        speed: data.speed,
      },
    });

    this.server.to(`ride:${data.vehicleId}`).emit('vehicle:location', {
      vehicleId: data.vehicleId,
      lat: data.lat,
      lng: data.lng,
      battery: data.battery,
      timestamp: new Date().toISOString(),
    });
  }

  @SubscribeMessage('ride:join')
  handleJoinRide(@MessageBody() data: RideRoomPayload, @ConnectedSocket() client: Socket) {
    client.join(`ride:${data.rideId}`);
    this.logger.debug(`Client ${client.id} joined ride room: ${data.rideId}`);
  }

  @SubscribeMessage('ride:leave')
  handleLeaveRide(@MessageBody() data: RideRoomPayload, @ConnectedSocket() client: Socket) {
    client.leave(`ride:${data.rideId}`);
  }
}
