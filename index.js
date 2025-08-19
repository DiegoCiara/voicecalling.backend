const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

const rooms = new Map(); // roomId -> Set(socketId)

io.on("connection", (socket) => {
  socket.on("join", ({ roomId }) => {
    if (!rooms.has(roomId)) rooms.set(roomId, new Set());
    const peers = rooms.get(roomId);
    peers.add(socket.id);
    socket.join(roomId);

    // Informe quantos já estão na sala (útil p/ decidir quem cria a offer)
    io.to(socket.id).emit("joined", { peers: [...peers].filter(id => id !== socket.id) });
    socket.to(roomId).emit("peer-joined", { socketId: socket.id });

    socket.on("signal", ({ to, data }) => {
      io.to(to).emit("signal", { from: socket.id, data });
    });

    socket.on("disconnect", () => {
      const set = rooms.get(roomId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) rooms.delete(roomId);
      }
      socket.to(roomId).emit("peer-left", { socketId: socket.id });
    });

    socket.on("leave", () => {
      socket.leave(roomId);
      const set = rooms.get(roomId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) rooms.delete(roomId);
      }
      socket.to(roomId).emit("peer-left", { socketId: socket.id });
    });
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Signaling server on :${PORT}`));