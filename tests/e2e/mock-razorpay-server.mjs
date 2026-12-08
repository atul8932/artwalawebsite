// MOCK Razorpay REST API for end-to-end tests only (never used in production).
// The app talks to it when RAZORPAY_API_BASE=http://localhost:4010. Extra test endpoint:
//   POST /__pay {order_id, status?} → creates a payment and returns the checkout signature.
import http from 'node:http';
import { createHmac } from 'node:crypto';

const SECRET = process.env.RAZORPAY_KEY_SECRET || 'e2e_key_secret';
const orders = new Map();
const payments = new Map();
let n = 0;
const RUN = Math.random().toString(36).slice(2, 8).toUpperCase();
const id = (p) => `${p}_${RUN}${(++n).toString(36).padStart(8, 'E')}`;
const send = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

http
  .createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {};
      const url = new URL(req.url, 'http://x');
      let m;
      if (req.method === 'POST' && url.pathname === '/v1/orders') {
        const o = {
          id: id('order'),
          amount: body.amount,
          currency: body.currency,
          receipt: body.receipt,
          status: 'created',
        };
        orders.set(o.id, o);
        return send(res, 200, o);
      }
      if (req.method === 'POST' && url.pathname === '/__pay') {
        const o = orders.get(body.order_id);
        if (!o) return send(res, 404, { error: { description: 'no order' } });
        const p = {
          id: id('pay'),
          order_id: o.id,
          amount: o.amount,
          currency: 'INR',
          status: body.status || 'captured',
          method: 'upi',
          captured: true,
          created_at: Date.now() / 1000,
        };
        payments.set(p.id, p);
        const signature = createHmac('sha256', SECRET).update(`${o.id}|${p.id}`).digest('hex');
        return send(res, 200, {
          razorpay_order_id: o.id,
          razorpay_payment_id: p.id,
          razorpay_signature: signature,
        });
      }
      if ((m = url.pathname.match(/^\/v1\/orders\/([^/]+)\/payments$/)))
        return send(res, 200, { items: [...payments.values()].filter((p) => p.order_id === m[1]) });
      if ((m = url.pathname.match(/^\/v1\/payments\/([^/]+)\/capture$/))) {
        const p = payments.get(m[1]);
        if (p.status === 'captured') return send(res, 400, { error: { description: 'already captured' } });
        p.status = 'captured';
        return send(res, 200, p);
      }
      if ((m = url.pathname.match(/^\/v1\/payments\/([^/]+)$/))) {
        const p = payments.get(m[1]);
        return p ? send(res, 200, p) : send(res, 404, { error: { description: 'not found' } });
      }
      send(res, 404, { error: { description: 'mock: unhandled ' + url.pathname } });
    });
  })
  .listen(4010, () => console.log('mock razorpay on :4010'));
