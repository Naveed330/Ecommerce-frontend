const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

let io;

function initializeSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: '*' },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token
      || socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!token) return next(new Error('Authentication required'));

    try {
      socket.userId = jwt.verify(token, process.env.JWT_SECRET).sub;
      return next();
    } catch (_error) {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
  });

  return io;
}

function getIO() {
  if (!io) throw new Error('Socket.IO has not been initialized');
  return io;
}

module.exports = { initializeSocket, getIO };