// Run: npx tsx --conditions=import --test tests/messageUpdate.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LocalCache } from '../src/cache/localcache';
import { RedisCache } from '../src/cache/rediscache';
import { configService, Webhook } from '../src/config/env.config';
import { parseStatusFilter, shouldSendMessageUpdate } from '../src/utils/messageUpdate';

const filter = parseStatusFilter(undefined);
const send = (status: string, fromMe = true, extra = {}) =>
  shouldSendMessageUpdate({ status, fromMe, ...extra }, filter);

test('default filter sends only delivery states of outgoing messages', () => {
  for (const status of ['DELIVERY_ACK', 'READ', 'PLAYED', 'ERROR']) {
    assert.equal(send(status), true, status);
    assert.equal(send(status, false), false, `incoming ${status}`);
  }
  assert.equal(send('PENDING'), false);
  assert.equal(send('SERVER_ACK'), false);
});

test('poll votes, content changes and non-Baileys statuses pass', () => {
  assert.equal(send('SERVER_ACK', false, { pollUpdates: [{}] }), true);
  assert.equal(send('SERVER_ACK', true, { message: {} }), true);
  assert.equal(send('DELIVERED'), true);
});

test('filter is configurable', () => {
  assert.equal(parseStatusFilter('ALL'), null);
  assert.equal(parseStatusFilter('false'), null);
  assert.equal(shouldSendMessageUpdate({ status: 'PENDING', fromMe: false }, null), true);
  assert.deepEqual(parseStatusFilter(' read , error '), ['READ', 'ERROR']);
});

test('local cache setIfNotExists only accepts the first key', async () => {
  const cache = new LocalCache(configService, 'test');
  assert.equal(await cache.setIfNotExists('i_m_3', true, 60), true);
  assert.equal(await cache.setIfNotExists('i_m_3', true, 60), false);
  assert.equal(await cache.setIfNotExists('i_m_4', true, 60), true);
});

test('redis setIfNotExists uses SET NX EX and never drops on error', async () => {
  const calls: any[] = [];
  const replies: any[] = ['OK', null, new Error('down')];
  const cache = Object.create(RedisCache.prototype) as any;
  cache.conf = { PREFIX_KEY: 'p' };
  cache.module = 'baileys';
  cache.logger = { error: () => undefined };
  cache.client = {
    set: async (...args: any[]) => {
      calls.push(args);
      const reply = replies.shift();
      if (reply instanceof Error) throw reply;
      return reply;
    },
  };

  assert.equal(await cache.setIfNotExists('k', true, 60), true);
  assert.equal(await cache.setIfNotExists('k', true, 60), false);
  assert.equal(await cache.setIfNotExists('k', true, 60), true);
  assert.deepEqual(calls[0], ['p:baileys:k', 'true', { NX: true, EX: 60 }]);
});

test('webhook retries default to 3 attempts', () => {
  if (!process.env.WEBHOOK_RETRY_MAX_ATTEMPTS) {
    assert.equal(configService.get<Webhook>('WEBHOOK').RETRY.MAX_ATTEMPTS, 3);
  }
});
