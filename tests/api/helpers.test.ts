/**
 * Tests for REST API shared helpers.
 */

import { describe, it, expect } from 'vitest';
import {
  jsonOk,
  jsonError,
  jsonValidationError,
  API_ERRORS,
  parseJsonBody,
} from '@/lib/api/helpers';

describe('jsonOk', () => {
  it('returns 200 with data wrapped in ok envelope', async () => {
    const response = jsonOk({ items: [1, 2, 3] });
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.data).toEqual({ items: [1, 2, 3] });
  });

  it('supports custom status code', async () => {
    const response = jsonOk({ id: '123' }, 201);
    expect(response.status).toBe(201);

    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.data.id).toBe('123');
  });
});

describe('jsonError', () => {
  it('returns error with correct status and code', async () => {
    const response = jsonError(API_ERRORS.UNAUTHORIZED);
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe(-32001);
    expect(body.error.message).toContain('Unauthorized');
  });

  it('includes additional details', async () => {
    const response = jsonError(API_ERRORS.NOT_FOUND, {
      message: 'Task abc not found',
    });
    expect(response.status).toBe(404);

    const body = await response.json();
    expect(body.error.code).toBe(-32004);
    expect(body.error.message).toBe('Task abc not found');
  });

  it('covers all error types', () => {
    expect(API_ERRORS.UNAUTHORIZED.status).toBe(401);
    expect(API_ERRORS.FORBIDDEN.status).toBe(403);
    expect(API_ERRORS.VALIDATION.status).toBe(400);
    expect(API_ERRORS.NOT_FOUND.status).toBe(404);
    expect(API_ERRORS.INTERNAL.status).toBe(500);
  });
});

describe('jsonValidationError', () => {
  it('returns 400 with validation issues', async () => {
    const issues = {
      fieldErrors: { url: ['Invalid URL'] },
      formErrors: [],
    };

    const response = jsonValidationError(issues);
    expect(response.status).toBe(400);

    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe(-32003);
    expect(body.error.issues).toEqual(issues);
  });
});

describe('parseJsonBody', () => {
  it('parses valid JSON body', async () => {
    const request = new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ foo: 'bar' }),
      headers: { 'Content-Type': 'application/json' },
    });

    const result = await parseJsonBody(request);
    expect('body' in result).toBe(true);
    if ('body' in result) {
      expect(result.body).toEqual({ foo: 'bar' });
    }
  });

  it('returns error for invalid JSON', async () => {
    const request = new Request('http://localhost', {
      method: 'POST',
      body: 'not-json',
      headers: { 'Content-Type': 'application/json' },
    });

    const result = await parseJsonBody(request);
    expect('error' in result).toBe(true);
  });

  it('returns error for empty body', async () => {
    const request = new Request('http://localhost', {
      method: 'POST',
    });

    const result = await parseJsonBody(request);
    expect('error' in result).toBe(true);
  });
});
