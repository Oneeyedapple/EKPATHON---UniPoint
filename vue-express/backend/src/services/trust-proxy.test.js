import { describe, it, expect } from 'vitest';
import express from 'express';
import { parseTrustProxy } from '../config.js';

describe('TRUST_PROXY από το .env', () => {
  it('αριθμοί, true/false και διευθύνσεις', () => {
    expect(parseTrustProxy('1', 'loopback')).toBe(1);
    expect(parseTrustProxy(' 2 ', 'loopback')).toBe(2);
    expect(parseTrustProxy('true', 1)).toBe(true);
    expect(parseTrustProxy('FALSE', 1)).toBe(false);
    expect(parseTrustProxy('loopback, 10.0.0.0/8', 1)).toBe('loopback, 10.0.0.0/8');
    expect(parseTrustProxy(undefined, 1)).toBe(1);
    expect(parseTrustProxy('', 'loopback')).toBe('loopback');
  });

  it('με TRUST_PROXY=1 το Express παίρνει την IP του επισκέπτη, όχι του proxy', () => {
    const app = express();
    app.set('trust proxy', parseTrustProxy('1', 'loopback'));
    const trust = app.get('trust proxy fn');
    expect(trust('10.1.2.3', 0)).toBe(true); // ο proxy μπροστά μας
    expect(trust('203.0.113.9', 1)).toBe(false); // ο επισκέπτης
  });
});
