import { freightServices, type FreightService } from '../quotes/data';

const details = {
  road: {
    description: 'Parcel pickup, road transport, and last-mile delivery.',
    overview: 'Arrange regional transport, parcel collection, or last-mile delivery by road. Include the pickup and delivery details and any access constraints.',
  },
  warehouse: {
    description: 'Inventory storage and coordination between deliveries.',
    overview: 'Coordinate storage between inbound and outbound shipments. Share the type of inventory, estimated volume, and how long you need it stored.',
  },
  air: {
    description: 'Fast freight for urgent shipments.',
    overview: 'Choose air freight for time-sensitive consignments. Include the cargo dimensions, weight, and required arrival date in your quote request.',
  },
  ocean: {
    description: 'Ocean shipping for bulk cargo.',
    overview: 'Plan ocean freight for containers, larger consignments, or replenishment. Share your origin, destination, and any container or handling requirements.',
  },
} satisfies Record<FreightService, { description: string; overview: string }>;

export const serviceCards = (Object.keys(details) as FreightService[]).map(slug => ({
  slug,
  title: freightServices[slug],
  ...details[slug],
}));
