/**
 * InMemory Webhook Store — holds registered webhooks + delivery log.
 */

import crypto from 'crypto';
import type { Webhook, WebhookCreateInput, WebhookDelivery, WebhookEventType } from './types';

export interface WebhookStore {
  create(input: WebhookCreateInput): Promise<Webhook>;
  get(id: string): Promise<Webhook | null>;
  list(): Promise<Webhook[]>;
  update(id: string, patch: Partial<Pick<Webhook, 'active' | 'url' | 'events' | 'description'>>): Promise<Webhook | null>;
  delete(id: string): Promise<boolean>;
  findByEvent(eventType: WebhookEventType, projectId: string): Promise<Webhook[]>;

  // Delivery log
  logDelivery(delivery: WebhookDelivery): Promise<void>;
  getDeliveries(webhookId: string, limit?: number): Promise<WebhookDelivery[]>;
}

export class InMemoryWebhookStore implements WebhookStore {
  private webhooks = new Map<string, Webhook>();
  private deliveries: WebhookDelivery[] = [];

  async create(input: WebhookCreateInput): Promise<Webhook> {
    const webhook: Webhook = {
      id: crypto.randomUUID(),
      url: input.url,
      events: input.events,
      projectId: input.projectId,
      description: input.description,
      secret: crypto.randomBytes(32).toString('hex'),
      active: true,
      createdAt: new Date(),
      failCount: 0,
    };
    this.webhooks.set(webhook.id, webhook);
    return webhook;
  }

  async get(id: string): Promise<Webhook | null> {
    return this.webhooks.get(id) ?? null;
  }

  async list(): Promise<Webhook[]> {
    return [...this.webhooks.values()];
  }

  async update(
    id: string,
    patch: Partial<Pick<Webhook, 'active' | 'url' | 'events' | 'description'>>
  ): Promise<Webhook | null> {
    const webhook = this.webhooks.get(id);
    if (!webhook) return null;
    Object.assign(webhook, patch);
    return webhook;
  }

  async delete(id: string): Promise<boolean> {
    return this.webhooks.delete(id);
  }

  async findByEvent(eventType: WebhookEventType, projectId: string): Promise<Webhook[]> {
    return [...this.webhooks.values()].filter(
      (w) =>
        w.active &&
        w.events.includes(eventType) &&
        (!w.projectId || w.projectId === projectId)
    );
  }

  async logDelivery(delivery: WebhookDelivery): Promise<void> {
    this.deliveries.push(delivery);
    // Update webhook stats
    const webhook = this.webhooks.get(delivery.webhookId);
    if (webhook) {
      webhook.lastDeliveredAt = delivery.deliveredAt;
      if (delivery.success) {
        webhook.failCount = 0;
      } else {
        webhook.failCount++;
        // Auto-disable after 10 consecutive failures
        if (webhook.failCount >= 10) {
          webhook.active = false;
        }
      }
    }
  }

  async getDeliveries(webhookId: string, limit = 20): Promise<WebhookDelivery[]> {
    return this.deliveries
      .filter((d) => d.webhookId === webhookId)
      .slice(-limit);
  }

  /** Test helper */
  get _counts() {
    return { webhooks: this.webhooks.size, deliveries: this.deliveries.length };
  }
}
