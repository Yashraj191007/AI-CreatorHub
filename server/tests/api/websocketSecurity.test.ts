import http from 'http';
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { io as ioc, Socket as ClientSocket } from 'socket.io-client';
import jwt from 'jsonwebtoken';
import { app } from '../../app.js';
import { initWebSocket, emitToUser } from '../../services/websocketService.js';

describe('Socket.IO Origin & Authentication Security Tests', () => {
  let httpServer: http.Server;
  let serverUrl: string;
  const originalEnv = { ...process.env };
  const activeSockets: ClientSocket[] = [];

  const trackSocket = (socket: ClientSocket) => {
    activeSockets.push(socket);
    return socket;
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test_websocket_secret_key_123456';
    httpServer = http.createServer(app);
    initWebSocket(httpServer);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address() as { port: number };
        serverUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterEach(() => {
    while (activeSockets.length > 0) {
      const s = activeSockets.pop();
      if (s) s.disconnect();
    }
    process.env = { ...originalEnv, JWT_SECRET: 'test_websocket_secret_key_123456' };
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
  });

  it('should accept a trusted development origin with a valid JWT', async () => {
    process.env.NODE_ENV = 'development';
    const token = jwt.sign({ id: 'user_dev_1' }, process.env.JWT_SECRET!);

    await new Promise<void>((resolve, reject) => {
      const client = trackSocket(
        ioc(serverUrl, {
          auth: { token },
          extraHeaders: { origin: 'http://localhost:5173' },
          transports: ['polling', 'websocket'],
        })
      );
      client.on('connect', () => resolve());
      client.on('connect_error', (err) => reject(err));
    });
  });

  it('should accept a trusted production origin configured in APP_URL', async () => {
    process.env.NODE_ENV = 'production';
    process.env.APP_URL = 'https://creatorhub.example.com';
    const token = jwt.sign({ id: 'user_prod_1' }, process.env.JWT_SECRET!);

    await new Promise<void>((resolve, reject) => {
      const client = trackSocket(
        ioc(serverUrl, {
          auth: { token },
          extraHeaders: { origin: 'https://creatorhub.example.com' },
          transports: ['polling', 'websocket'],
        })
      );
      client.on('connect', () => resolve());
      client.on('connect_error', (err) => reject(err));
    });
  });

  it('should reject an unapproved browser origin', async () => {
    process.env.NODE_ENV = 'production';
    process.env.APP_URL = 'https://creatorhub.example.com';
    const token = jwt.sign({ id: 'user_evil_1' }, process.env.JWT_SECRET!);

    await new Promise<void>((resolve, reject) => {
      const client = trackSocket(
        ioc(serverUrl, {
          auth: { token },
          extraHeaders: { origin: 'https://evil-attacker.com' },
          transports: ['polling'],
          reconnection: false,
        })
      );
      client.on('connect', () => reject(new Error('Expected unapproved origin to be rejected')));
      client.on('connect_error', () => resolve());
    });
  });

  it('should reject connections missing a JWT token', async () => {
    await new Promise<void>((resolve, reject) => {
      const client = trackSocket(
        ioc(serverUrl, {
          reconnection: false,
        })
      );
      client.on('connect', () => reject(new Error('Expected missing JWT to be rejected')));
      client.on('connect_error', (err) => {
        expect(err.message).toContain('Token missing');
        resolve();
      });
    });
  });

  it('should reject connections with an invalid JWT token', async () => {
    await new Promise<void>((resolve, reject) => {
      const client = trackSocket(
        ioc(serverUrl, {
          auth: { token: 'invalid.jwt.token' },
          reconnection: false,
        })
      );
      client.on('connect', () => reject(new Error('Expected invalid JWT to be rejected')));
      client.on('connect_error', (err) => {
        expect(err.message).toContain('Invalid token');
        resolve();
      });
    });
  });

  it('should isolate user rooms so User B does not receive User A private notifications', async () => {
    const tokenA = jwt.sign({ id: 'user_room_A' }, process.env.JWT_SECRET!);
    const tokenB = jwt.sign({ id: 'user_room_B' }, process.env.JWT_SECRET!);

    const clientA = trackSocket(ioc(serverUrl, { auth: { token: tokenA } }));
    const clientB = trackSocket(ioc(serverUrl, { auth: { token: tokenB } }));

    await Promise.all([
      new Promise<void>((resolve) => clientA.on('connect', () => resolve())),
      new Promise<void>((resolve) => clientB.on('connect', () => resolve())),
    ]);

    let bReceived = false;
    clientB.on('ai_notification', () => {
      bReceived = true;
    });

    const aReceived = await new Promise<any>((resolve) => {
      clientA.on('ai_notification', (payload) => resolve(payload));
      emitToUser('user_room_A', 'ai_notification', {
        title: 'Private AI Draft',
        message: 'Only for User A',
        type: 'success',
      });
    });

    await new Promise((r) => setTimeout(r, 100));

    expect(aReceived.message).toBe('Only for User A');
    expect(bReceived).toBe(false);
  });
});
