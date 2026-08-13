const { createServer } = require("http");
const { parse } = require("url");
const next = require("next");
const { Server } = require("socket.io");

const dev = process.env.NODE_ENV !== "production";
// Render (and most PaaS) route traffic to 0.0.0.0, not "localhost" — binding to
// localhost-only will make the app unreachable even though the process is "running".
const hostname = process.env.HOST || "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// prId -> Map<socketId, { userId, name, avatarColor, fileId, line }>
const presenceByPr = new Map();

function broadcastPresence(io, prId) {
  const map = presenceByPr.get(prId) || new Map();
  io.to(prRoom(prId)).emit("presence:update", Array.from(map.values()));
}

function prRoom(prId) {
  return `pr:${prId}`;
}

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  const io = new Server(httpServer, {
    path: "/socket.io",
  });

  io.on("connection", (socket) => {
    let currentPrId = null;

    socket.on("pr:join", ({ prId, userId, name, avatarColor }) => {
      currentPrId = prId;
      socket.join(prRoom(prId));

      if (!presenceByPr.has(prId)) presenceByPr.set(prId, new Map());
      presenceByPr.get(prId).set(socket.id, {
        socketId: socket.id,
        userId,
        name,
        avatarColor,
        fileId: null,
        line: null,
      });

      broadcastPresence(io, prId);
    });

    socket.on("cursor:move", ({ prId, fileId, line }) => {
      const map = presenceByPr.get(prId);
      if (!map || !map.has(socket.id)) return;
      const entry = map.get(socket.id);
      entry.fileId = fileId;
      entry.line = line;
      broadcastPresence(io, prId);
    });

    socket.on("comment:new", (payload) => {
      // payload: full comment object already persisted via REST API by the client
      io.to(prRoom(payload.prId)).emit("comment:new", payload);
    });

    socket.on("comment:resolved", (payload) => {
      io.to(prRoom(payload.prId)).emit("comment:resolved", payload);
    });

    socket.on("pr:status-changed", (payload) => {
      io.to(prRoom(payload.prId)).emit("pr:status-changed", payload);
    });

    socket.on("disconnect", () => {
      if (currentPrId && presenceByPr.has(currentPrId)) {
        presenceByPr.get(currentPrId).delete(socket.id);
        broadcastPresence(io, currentPrId);
      }
    });
  });

  httpServer
    .once("error", (err) => {
      console.error(err);
      process.exit(1);
    })
    .listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port}`);
    });
});
