import '@testing-library/jest-dom/vitest';

// Deterministic test environment. Integration tests need TEST_DATABASE_URL (a throwaway database).
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://artwala:artwala@127.0.0.1:55432/artwala_test';
process.env.AUTH_SECRET = 'test-secret-test-secret-test-secret-123456';
process.env.RAZORPAY_KEY_ID = 'rzp_test_TESTKEY000000';
process.env.RAZORPAY_KEY_SECRET = 'test_key_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret';
process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
process.env.CRON_SECRET = 'test-cron-secret';
process.env.ADMIN_REQUIRE_MFA = 'false';
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.REDIS_URL; // in-memory KV for tests (a Redis-specific test sets its own)
delete process.env.RESEND_API_KEY;
delete process.env.WHATSAPP_ACCESS_TOKEN;
