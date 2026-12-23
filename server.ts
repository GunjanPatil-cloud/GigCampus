import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';

// .env.local takes precedence over .env; real environment variables override both
dotenv.config({ path: ['.env.local', '.env'] });

const firebaseProjectId =
  process.env.FIREBASE_PROJECT_ID?.trim() || process.env.VITE_FIREBASE_PROJECT_ID?.trim();
if (!firebaseProjectId) {
  throw new Error('Missing FIREBASE_PROJECT_ID. Copy .env.example to .env.local and fill it in.');
}

// Initialize Firebase Admin ONLY for ID token verification (no IAM required)
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseProjectId });
const adminAuth = getAuth(adminApp);

const PORT = 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Server-only signing secret for sandbox Razorpay flows & verification receipts
const EPHEMERAL_SANDBOX_SECRET = crypto.randomBytes(32).toString('hex');
const getPaymentSecret = () =>
  process.env.RAZORPAY_KEY_SECRET?.trim() || EPHEMERAL_SANDBOX_SECRET;
const hasLiveRazorpay = () =>
  Boolean(process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim());

interface PendingOrderRecord {
  orderId: string;
  buyerUid: string;
  amountPaise: number;
  amountInr: number;
  razorpayOrderId: string;
  mode: 'live' | 'sandbox';
  createdAt: number;
}

const pendingPaymentOrders = new Map<string, PendingOrderRecord>();

// Prune abandoned pending payment orders older than 2 hours
setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [key, rec] of pendingPaymentOrders.entries()) {
    if (rec.createdAt < cutoff) pendingPaymentOrders.delete(key);
  }
}, 15 * 60 * 1000).unref();

// Simple sliding-window rate limiter
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    if (rateBuckets.size > 5000) {
      rateBuckets.clear();
    }
    next();
  };
}

interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      return res.status(403).json({ error: 'Please verify your email address before continuing.' });
    }
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

const ALLOWED_UPLOAD_TYPES: Record<string, { ext: string; isImage: boolean }> = {
  'image/png': { ext: '.png', isImage: true },
  'image/jpeg': { ext: '.jpg', isImage: true },
  'image/webp': { ext: '.webp', isImage: true },
  'application/pdf': { ext: '.pdf', isImage: false },
  'text/plain': { ext: '.txt', isImage: false },
  'application/zip': { ext: '.zip', isImage: false },
};

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  // ---------------------------------------------------------
  // Health Check
  // ---------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'GigCampus' });
  });

  // ---------------------------------------------------------
  // Razorpay Payment Configuration & Order Creation
  // ---------------------------------------------------------
  app.get('/api/payments/config', requireAuth, (_req: AuthRequest, res: Response) => {
    const live = hasLiveRazorpay();
    res.json({
      mode: live ? 'live' : 'sandbox',
      keyId: live ? process.env.RAZORPAY_KEY_ID : 'rzp_test_gigcampus_sandbox',
      currency: 'INR',
    });
  });

  app.post(
    '/api/payments/create-order',
    rateLimit(25, 60_000),
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      const { orderId, amountInr, title } = req.body ?? {};
      if (typeof orderId !== 'string' || !SAFE_ID_REGEX.test(orderId)) {
        return res.status(400).json({ error: 'Invalid order identifier.' });
      }
      if (typeof amountInr !== 'number' || !Number.isFinite(amountInr) || amountInr < 50 || amountInr > 2000000) {
        return res.status(400).json({ error: 'Order amount must be between ₹50 and ₹20,00,000.' });
      }

      const amountPaise = Math.round(amountInr * 100);
      const buyerUid = req.user!.uid;

      try {
        if (hasLiveRazorpay()) {
          const authToken = Buffer.from(
            `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
          ).toString('base64');

          const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: amountPaise,
              currency: 'INR',
              receipt: `gc_${orderId.slice(0, 32)}`,
              notes: {
                gigcampusOrderId: orderId,
                buyerUid,
                title: typeof title === 'string' ? title.slice(0, 80) : 'GigCampus Order',
              },
            }),
          });

          if (!rzpResp.ok) {
            const errText = await rzpResp.text();
            console.error('Razorpay order creation failed:', errText);
            return res.status(502).json({ error: 'Could not initialize Razorpay order.' });
          }

          const rzpOrder = (await rzpResp.json()) as { id: string; amount: number; currency: string };
          pendingPaymentOrders.set(rzpOrder.id, {
            orderId,
            buyerUid,
            amountPaise: rzpOrder.amount,
            amountInr,
            razorpayOrderId: rzpOrder.id,
            mode: 'live',
            createdAt: Date.now(),
          });

          return res.json({
            mode: 'live',
            keyId: process.env.RAZORPAY_KEY_ID,
            razorpayOrderId: rzpOrder.id,
            amountPaise: rzpOrder.amount,
            currency: rzpOrder.currency,
          });
        }

        // Built-in server-signed INR sandbox order
        const razorpayOrderId = `order_gc_${crypto.randomBytes(8).toString('hex')}`;
        pendingPaymentOrders.set(razorpayOrderId, {
          orderId,
          buyerUid,
          amountPaise,
          amountInr,
          razorpayOrderId,
          mode: 'sandbox',
          createdAt: Date.now(),
        });

        return res.json({
          mode: 'sandbox',
          keyId: 'rzp_test_gigcampus_sandbox',
          razorpayOrderId,
          amountPaise,
          currency: 'INR',
        });
      } catch (err) {
        console.error('Payment create-order error:', err);
        return res.status(500).json({ error: 'Unable to initialize checkout.' });
      }
    }
  );

  // Built-in sandbox authorization endpoint (computes server HMAC signature for test checkout)
  app.post(
    '/api/payments/sandbox-authorize',
    rateLimit(25, 60_000),
    requireAuth,
    (req: AuthRequest, res: Response) => {
      if (hasLiveRazorpay()) {
        return res.status(403).json({ error: 'Sandbox authorization is disabled when live keys are active.' });
      }
      const { razorpayOrderId, method } = req.body ?? {};
      if (typeof razorpayOrderId !== 'string' || !pendingPaymentOrders.has(razorpayOrderId)) {
        return res.status(404).json({ error: 'Pending checkout order not found.' });
      }
      const record = pendingPaymentOrders.get(razorpayOrderId)!;
      if (record.buyerUid !== req.user!.uid) {
        return res.status(403).json({ error: 'You are not authorized to pay this order.' });
      }

      const validMethod = ['upi', 'card', 'netbanking'].includes(method) ? method : 'upi';
      const razorpayPaymentId = `pay_${validMethod}_${crypto.randomBytes(7).toString('hex')}`;
      const razorpaySignature = crypto
        .createHmac('sha256', getPaymentSecret())
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');

      return res.json({
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: razorpayPaymentId,
        razorpay_signature: razorpaySignature,
      });
    }
  );

  // Server-side HMAC-SHA256 payment signature verification
  app.post(
    '/api/payments/verify-payment',
    rateLimit(25, 60_000),
    requireAuth,
    (req: AuthRequest, res: Response) => {
      const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};

      if (
        typeof orderId !== 'string' ||
        typeof razorpay_order_id !== 'string' ||
        typeof razorpay_payment_id !== 'string' ||
        typeof razorpay_signature !== 'string'
      ) {
        return res.status(400).json({ error: 'Missing required payment verification fields.' });
      }

      const pending = pendingPaymentOrders.get(razorpay_order_id);
      if (!pending || pending.orderId !== orderId || pending.buyerUid !== req.user!.uid) {
        return res.status(400).json({ error: 'Payment order mismatch or unauthorized buyer.' });
      }

      const expectedSig = crypto
        .createHmac('sha256', getPaymentSecret())
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      const sigBuf = Buffer.from(razorpay_signature, 'utf8');
      const expBuf = Buffer.from(expectedSig, 'utf8');

      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return res.status(400).json({ error: 'Invalid payment signature. Verification rejected.' });
      }

      const verificationToken = crypto
        .createHmac('sha256', getPaymentSecret())
        .update(`verified:${orderId}:${razorpay_order_id}:${razorpay_payment_id}:${pending.amountPaise}`)
        .digest('hex');

      pendingPaymentOrders.delete(razorpay_order_id);

      return res.json({
        verified: true,
        orderId,
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        amountPaise: pending.amountPaise,
        amountInr: pending.amountInr,
        mode: pending.mode,
        verificationToken,
      });
    }
  );

  // ---------------------------------------------------------
  // Path-Confined File Upload & Serving
  // ---------------------------------------------------------
  app.post(
    '/api/uploads',
    rateLimit(20, 60_000),
    requireAuth,
    (req: AuthRequest, res: Response) => {
      const { filename, mimeType, dataBase64 } = req.body ?? {};
      if (typeof mimeType !== 'string' || !ALLOWED_UPLOAD_TYPES[mimeType]) {
        return res.status(400).json({ error: 'Unsupported file type. Allowed: PNG, JPG, WEBP, PDF, TXT, ZIP.' });
      }
      if (typeof dataBase64 !== 'string' || dataBase64.length === 0) {
        return res.status(400).json({ error: 'Missing file payload.' });
      }

      const cleanBase64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
        return res.status(400).json({ error: 'File must be between 1 byte and 3 MB.' });
      }

      const { ext } = ALLOWED_UPLOAD_TYPES[mimeType];
      const storedName = `${crypto.randomUUID()}${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, storedName);

      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        return res.status(400).json({ error: 'Invalid upload path.' });
      }

      fs.writeFileSync(targetPath, buffer);
      const safeOriginal =
        typeof filename === 'string'
          ? path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120)
          : `attachment${ext}`;

      return res.json({
        url: `/uploads/${storedName}`,
        name: safeOriginal,
        size: buffer.length,
        mimeType,
      });
    }
  );

  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9-]{36}\.(png|jpg|webp|pdf|txt|zip)$/.test(filename)) {
      return res.status(404).json({ error: 'File not found.' });
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      return res.status(404).json({ error: 'File not found.' });
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    const ext = path.extname(filename).toLowerCase();
    if (!['.png', '.jpg', '.webp'].includes(ext)) {
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    }
    res.sendFile(resolved);
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // ---------------------------------------------------------
  // Vite Middleware (Dev) or Static Dist (Prod)
  // ---------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // ---------------------------------------------------------
  // HTTP + WebSocket Real-Time Broker on Port 3000
  // ---------------------------------------------------------
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  interface AuthedSocket extends WebSocket {
    uid?: string;
    joinedRooms?: Set<string>;
  }

  const userSockets = new Map<string, Set<AuthedSocket>>();
  const roomSockets = new Map<string, Set<AuthedSocket>>();

  function broadcastOnlineUsers() {
    const onlineIds = Array.from(userSockets.keys());
    const payload = JSON.stringify({ type: 'presence:list', onlineUserIds: onlineIds });
    for (const sockets of userSockets.values()) {
      for (const sock of sockets) {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(payload);
        }
      }
    }
  }

  wss.on('connection', async (ws: AuthedSocket, req) => {
    ws.joinedRooms = new Set<string>();
    const reqUrl = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const initialToken = reqUrl.searchParams.get('token');
    let authTimer: ReturnType<typeof setTimeout> | undefined = setTimeout(() => {
      if (!ws.uid && ws.readyState === WebSocket.OPEN) {
        ws.close(4001, 'Authentication timeout');
      }
    }, 10_000);

    const attachUid = (uid: string) => {
      if (authTimer) {
        clearTimeout(authTimer);
        authTimer = undefined;
      }
      ws.uid = uid;
      if (!userSockets.has(uid)) userSockets.set(uid, new Set());
      userSockets.get(uid)!.add(ws);
      ws.send(JSON.stringify({ type: 'auth:ok', uid }));
      broadcastOnlineUsers();
    };

    if (initialToken) {
      try {
        const decoded = await adminAuth.verifyIdToken(initialToken);
        attachUid(decoded.uid);
      } catch {
        if (authTimer) clearTimeout(authTimer);
        ws.close(4001, 'Invalid token');
        return;
      }
    }

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'auth' && typeof msg.token === 'string') {
          try {
            const decoded = await adminAuth.verifyIdToken(msg.token);
            attachUid(decoded.uid);
          } catch {
            ws.close(4001, 'Invalid token');
          }
          return;
        }
        if (!ws.uid) return;

        if (msg.type === 'room:join' && typeof msg.roomId === 'string' && SAFE_ID_REGEX.test(msg.roomId)) {
          ws.joinedRooms?.add(msg.roomId);
          if (!roomSockets.has(msg.roomId)) roomSockets.set(msg.roomId, new Set());
          roomSockets.get(msg.roomId)!.add(ws);
        } else if (msg.type === 'room:leave' && typeof msg.roomId === 'string') {
          ws.joinedRooms?.delete(msg.roomId);
          roomSockets.get(msg.roomId)?.delete(ws);
        } else if (msg.type === 'chat:typing' && typeof msg.roomId === 'string') {
          const subscribers = roomSockets.get(msg.roomId);
          if (!subscribers) return;
          const eventPayload = JSON.stringify({
            type: 'chat:typing',
            roomId: msg.roomId,
            uid: ws.uid,
            isTyping: Boolean(msg.isTyping),
          });
          for (const client of subscribers) {
            if (client !== ws && client.readyState === WebSocket.OPEN) {
              client.send(eventPayload);
            }
          }
        } else if (msg.type === 'notify:ping' && typeof msg.targetUid === 'string') {
          const targets = userSockets.get(msg.targetUid);
          if (!targets) return;
          const pingPayload = JSON.stringify({
            type: 'notify:ping',
            fromUid: ws.uid,
            kind: typeof msg.kind === 'string' ? msg.kind : 'update',
          });
          for (const client of targets) {
            if (client.readyState === WebSocket.OPEN) {
              client.send(pingPayload);
            }
          }
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      if (ws.uid) {
        const set = userSockets.get(ws.uid);
        if (set) {
          set.delete(ws);
          if (set.size === 0) userSockets.delete(ws.uid);
        }
        broadcastOnlineUsers();
      }
      if (ws.joinedRooms) {
        for (const roomId of ws.joinedRooms) {
          roomSockets.get(roomId)?.delete(ws);
        }
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`GigCampus server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
