import { PrismaClient, VehicleStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const hub1 = await prisma.hub.upsert({
    where: { id: 'hub-koramangala' },
    update: {},
    create: {
      id: 'hub-koramangala',
      name: 'Koramangala Hub',
      address: '80 Feet Road, Koramangala, Bangalore',
      lat: 12.9352,
      lng: 77.6245,
    },
  });

  const hub2 = await prisma.hub.upsert({
    where: { id: 'hub-indiranagar' },
    update: {},
    create: {
      id: 'hub-indiranagar',
      name: 'Indiranagar Hub',
      address: '100 Feet Road, Indiranagar, Bangalore',
      lat: 12.9784,
      lng: 77.6408,
    },
  });

  const vehicleData = [
    { id: 'v-001', model: 'Ather 450X', registrationNo: 'KA01EV001', batteryLevel: 95, lat: 12.9355, lng: 77.6248, hubId: hub1.id },
    { id: 'v-002', model: 'Ather 450X', registrationNo: 'KA01EV002', batteryLevel: 72, lat: 12.9348, lng: 77.6240, hubId: hub1.id },
    { id: 'v-003', model: 'Ola S1 Pro', registrationNo: 'KA01EV003', batteryLevel: 88, lat: 12.9360, lng: 77.6255, hubId: hub1.id },
    { id: 'v-004', model: 'Ola S1 Pro', registrationNo: 'KA01EV004', batteryLevel: 15, lat: 12.9342, lng: 77.6238, hubId: hub1.id, status: VehicleStatus.LOW_BATTERY },
    { id: 'v-005', model: 'TVS iQube', registrationNo: 'KA01EV005', batteryLevel: 60, lat: 12.9786, lng: 77.6410, hubId: hub2.id },
    { id: 'v-006', model: 'TVS iQube', registrationNo: 'KA01EV006', batteryLevel: 45, lat: 12.9782, lng: 77.6405, hubId: hub2.id },
  ];

  for (const v of vehicleData) {
    await prisma.vehicle.upsert({
      where: { id: v.id },
      update: {},
      create: { ...v, status: v.status ?? VehicleStatus.AVAILABLE, ratePerMinute: 2.5 },
    });
  }

  console.log('Seed complete: 2 hubs, 6 vehicles');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
