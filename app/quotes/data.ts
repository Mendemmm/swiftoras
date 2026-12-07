export const freightServices = {
  air: 'Air freight',
  ocean: 'Ocean freight',
  road: 'Road transport',
  warehouse: 'Warehousing',
} as const;

export type FreightService = keyof typeof freightServices;

export function isFreightService(value: unknown): value is FreightService {
  return typeof value === 'string' && Object.hasOwn(freightServices, value);
}

export function quoteUrl(service: unknown) {
  return isFreightService(service) ? `/quotes?service=${service}` : '/quotes';
}
