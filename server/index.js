/**
 * Backend Server
 * Express + Socket.io server cho collaborative editor
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const Document = require('./document');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:3005",
    methods: ["GET", "POST"]
  }
});

// Lưu trữ documents và clients
const documents = new Map(); // documentId -> Document instance
const clients = new Map(); // socketId -> { documentId, userId, revision }

// Tạo document mới hoặc lấy document hiện có
function getOrCreateDocument(documentId) {
  if (!documents.has(documentId)) {
    documents.set(documentId, new Document(''));
  }
  return documents.get(documentId);
}

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  // Client tham gia document
  socket.on('join-document', ({ documentId, userId }) => {
    const doc = getOrCreateDocument(documentId);
    const state = doc.getState();

    // Lưu thông tin client
    clients.set(socket.id, {
      documentId,
      userId,
      revision: state.revision
    });

    // Join room
    socket.join(documentId);

    // Gửi trạng thái hiện tại cho client mới
    socket.emit('document-state', {
      revision: state.revision,
      content: state.content
    });

    // Thông báo cho các client khác
    socket.to(documentId).emit('user-joined', { userId });

    console.log(`User ${userId} joined document ${documentId}`);
  });

  // Client gửi update
  socket.on('update', ({ documentId, revision, operations, requestId }) => {
    const clientInfo = clients.get(socket.id);
    if (!clientInfo || clientInfo.documentId !== documentId) {
      socket.emit('error', { message: 'Not in document' });
      return;
    }

    const doc = getOrCreateDocument(documentId);

    // Kiểm tra revision
    if (revision !== doc.revision) {
      // Client đang ở revision cũ, gửi lại operations bị thiếu
      const missingOps = doc.getOperationsSince(revision);
      socket.emit('sync', {
        revisions: missingOps.map((op, idx) => ({
          revision: revision + idx + 1,
          operation: op
        }))
      });
      return;
    }

    // Áp dụng operations
    const appliedOps = [];
    for (const operation of operations) {
      const appliedOp = doc.applyOperation(operation);
      appliedOps.push(appliedOp);
    }

    // Xác nhận cho client gửi
    socket.emit('ack', {
      requestIdAcknowledged: requestId,
      revision: doc.revision
    });

    // Broadcast cho các client khác trong cùng document
    socket.to(documentId).emit('peer-update', {
      revision: doc.revision,
      operations: appliedOps,
      userId: clientInfo.userId
    });

    console.log(`Document ${documentId} updated to revision ${doc.revision}`);
  });

  // Client disconnect
  socket.on('disconnect', () => {
    const clientInfo = clients.get(socket.id);
    if (clientInfo) {
      socket.to(clientInfo.documentId).emit('user-left', {
        userId: clientInfo.userId
      });
      clients.delete(socket.id);
      console.log(`User ${clientInfo.userId} disconnected`);
    }
  });

  // Cursor position update
  socket.on('cursor-update', ({ documentId, position, userId }) => {
    socket.to(documentId).emit('peer-cursor', {
      userId,
      position
    });
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

