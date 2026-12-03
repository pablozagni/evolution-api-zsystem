import { status } from './renderStatus';

export const DEFAULT_MESSAGES_UPDATE_STATUS_FILTER = 'DELIVERY_ACK,READ,PLAYED,ERROR';

export const MESSAGES_UPDATE_DEDUPE_TTL_SECONDS = 60;

const baileysStatuses: string[] = Object.values(status);

/** Statuses to send. null = filter disabled (ALL or false). */
export function parseStatusFilter(raw?: string): string[] | null {
  const value = (raw?.trim() || DEFAULT_MESSAGES_UPDATE_STATUS_FILTER).toUpperCase();

  if (value === 'ALL' || value === 'FALSE') {
    return null;
  }

  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Whether a messages.update webhook must be sent. With the filter active, incoming messages are dropped and so are
 * Baileys statuses not listed. Poll votes, content changes and other providers' statuses (Cloud API) always pass.
 */
export function shouldSendMessageUpdate(data: any, filter: string[] | null): boolean {
  if (!filter || data?.pollUpdates || data?.message) {
    return true;
  }

  if (data?.fromMe === false) {
    return false;
  }

  return !baileysStatuses.includes(data?.status) || filter.includes(data.status);
}
