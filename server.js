const { createServer } = require("http");
const { parse } = require("url");
const next = require("next");
const { Server } = require("socket.io");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const dev = process.env.NODE_ENV !== "production";
const hostname = "localhost";
const port = process.env.PORT || 3002;
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  // Cleanup job moved to scripts/cleanup-users.js to avoid in-process scheduled tasks.
  // Run via: node scripts/cleanup-users.js (or schedule it using a system cron / job runner)
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  io.on("connection", (socket) => {
    console.log("[Socket.io] Client connected:", socket.id);

    // Clients call 'join-tenant' upon authentication to join their isolated room
    socket.on("join-tenant", (tenantId) => {
      if (tenantId) {
        socket.join(tenantId);
        console.log(`[Socket.io] Socket ${socket.id} joined room for tenantId: ${tenantId}`);
      }
    });

    socket.on("disconnect", () => {
      console.log("[Socket.io] Client disconnected:", socket.id);
    });
  });

  // Expose Socket.io instance globally so Next.js Route Handlers can trigger realtime events
  global.io = io;

  httpServer.once("error", (err) => {
    console.error("[Socket.io] Server error:", err);
    process.exit(1);
  });

  // Runtime environment validation (fail-fast in production)
  if (process.env.NODE_ENV === 'production') {
    const required = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET', 'ENCRYPTION_KEY']
    const missing = required.filter(k => !process.env[k])
    if (missing.length > 0) {
      console.error('[Startup] Missing required environment variables in production:', missing.join(', '))
      process.exit(1)
    }
    // ENCRYPTION_KEY should be 64 hex chars (32 bytes)
    if (!/^[0-9a-fA-F]{64}$/.test(process.env.ENCRYPTION_KEY || '')) {
      console.error('[Startup] ENCRYPTION_KEY must be 64 hex characters (32 bytes)')
      process.exit(1)
    }
  }

  httpServer.listen(port, () => {
    console.log(`> [Socket.io] Ready on http://${hostname}:${port}`);
  });
});
