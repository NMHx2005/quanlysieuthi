process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/supermarket_test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test-jwt-secret-min-32-chars-long!!xxxxxxxx';
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET ||
  'test-refresh-secret-min-32-chars-long!!xxxxxx';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
process.env.API_PREFIX = '/api/v1';
process.env.PAYOS_CLIENT_ID = process.env.PAYOS_CLIENT_ID || 'test-payos-client';
process.env.PAYOS_API_KEY = process.env.PAYOS_API_KEY || 'test-payos-api-key';
process.env.PAYOS_CHECKSUM_KEY =
  process.env.PAYOS_CHECKSUM_KEY ||
  'test-payos-checksum-key-at-least-16-chars!!';
process.env.PAYOS_RETURN_URL =
  process.env.PAYOS_RETURN_URL || 'https://example.com/order/return';
process.env.PAYOS_CANCEL_URL =
  process.env.PAYOS_CANCEL_URL || 'https://example.com/order/cancel';
process.env.PAYOS_LOYALTY_ASYNC = process.env.PAYOS_LOYALTY_ASYNC || 'false';
