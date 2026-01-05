/**
 * Sync Engine
 * Quản lý đồng bộ hóa giữa client và server
 */

import { io } from 'socket.io-client';
import { v4 as uuidv4 } from 'uuid';

class SyncEngine {
  constructor(documentId, userId, onUpdate, onError, onConnect, onDisconnect) {
    this.documentId = documentId;
    this.userId = userId;
    this.onUpdate = onUpdate;
    this.onError = onError;
    this.onConnect = onConnect;
    this.onDisconnect = onDisconnect;

    // Trạng thái
    this.revision = 0;
    this.localUpdatesBuffer = [];
    this.sentUpdatesBuffer = [];
    this.pendingRequestId = null;
    this.isConnected = false;

    // Kết nối WebSocket
    this.socket = io('http://localhost:3001');
    this.setupSocketListeners();

    // Debounce timer
    this.debounceTimer = null;
    this.DEBOUNCE_DELAY = 200;
  }

  setupSocketListeners() {
    this.socket.on('connect', () => {
      console.log('Connected to server');
      this.isConnected = true;
      if (this.onConnect) this.onConnect();
      this.socket.emit('join-document', {
        documentId: this.documentId,
        userId: this.userId
      });
    });

    this.socket.on('disconnect', () => {
      console.log('Disconnected from server');
      this.isConnected = false;
      if (this.onDisconnect) this.onDisconnect();
    });

    // Nhận trạng thái tài liệu ban đầu
    this.socket.on('document-state', ({ revision, content }) => {
      this.revision = revision;
      this.onUpdate(content);
    });

    // Xác nhận cập nhật
    this.socket.on('ack', ({ requestIdAcknowledged, revision }) => {
      if (this.pendingRequestId === requestIdAcknowledged) {
        // Di chuyển từ sent buffer sang updates log
        this.sentUpdatesBuffer = [];
        this.revision = revision;
        this.pendingRequestId = null;

        // Gửi các cập nhật cục bộ tiếp theo nếu có
        this.flushLocalUpdates();
      }
    });

    // Cập nhật từ peer
    this.socket.on('peer-update', ({ revision, operations, userId }) => {
      console.log('📥 Nhận peer-update:', { revision, operations, userId });
      // Áp dụng operations từ peer
      for (const operation of operations) {
        this.onUpdate(null, operation, userId);
      }

      // Transform local updates chống lại peer updates
      this.transformLocalUpdates(operations);
      this.revision = revision;
    });

    // Sync khi reconnect
    this.socket.on('sync', ({ revisions }) => {
      for (const { operation } of revisions) {
        this.onUpdate(null, operation);
      }
      this.revision = revisions[revisions.length - 1]?.revision || this.revision;
    });

    this.socket.on('error', (error) => {
      this.onError(error);
    });
  }

  /**
   * Thêm operation vào local buffer
   */
  addOperation(operation) {
    this.localUpdatesBuffer.push(operation);
    this.scheduleFlush();
  }

  /**
   * Lên lịch flush local updates
   */
  scheduleFlush() {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = setTimeout(() => {
      this.flushLocalUpdates();
    }, this.DEBOUNCE_DELAY);
  }

  /**
   * Gửi local updates đến server
   */
  flushLocalUpdates() {
    if (!this.isConnected || this.localUpdatesBuffer.length === 0) {
      return;
    }

    // Nếu có request đang pending, đợi
    if (this.pendingRequestId !== null) {
      return;
    }

    // Coalesce operations
    const operations = this.coalesceOperations([...this.localUpdatesBuffer]);

    // Tạo request ID
    const requestId = uuidv4();

    // Gửi đến server
    this.socket.emit('update', {
      documentId: this.documentId,
      revision: this.revision,
      operations: operations,
      requestId: requestId
    });

    // Di chuyển từ local buffer sang sent buffer
    this.sentUpdatesBuffer = [...this.localUpdatesBuffer];
    this.localUpdatesBuffer = [];
    this.pendingRequestId = requestId;
  }

  /**
   * Coalesce operations liên tiếp cùng loại
   */
  coalesceOperations(operations) {
    if (operations.length === 0) return [];

    const result = [];
    let current = { ...operations[0] };

    for (let i = 1; i < operations.length; i++) {
      const op = operations[i];

      // Nếu cùng loại và liên tiếp, merge
      if (op.type === current.type && 
          op.type === 'INSERT' &&
          op.index === current.index + (current.text?.length || 0)) {
        current.text = (current.text || '') + (op.text || '');
      } else if (op.type === current.type &&
                 op.type === 'DELETE' &&
                 op.index + op.length === current.index) {
        current.index = op.index;
        current.length = (current.length || 0) + (op.length || 0);
      } else {
        result.push(current);
        current = { ...op };
      }
    }

    result.push(current);
    return result;
  }

  /**
   * Transform local updates chống lại peer updates
   */
  transformLocalUpdates(peerOperations) {
    // Transform sent updates buffer
    for (let i = 0; i < this.sentUpdatesBuffer.length; i++) {
      for (const peerOp of peerOperations) {
        this.sentUpdatesBuffer[i] = this.transform(
          this.sentUpdatesBuffer[i],
          peerOp
        );
      }
    }

    // Transform local updates buffer
    for (let i = 0; i < this.localUpdatesBuffer.length; i++) {
      for (const peerOp of peerOperations) {
        this.localUpdatesBuffer[i] = this.transform(
          this.localUpdatesBuffer[i],
          peerOp
        );
      }
    }
  }

  /**
   * Transform operation chống lại operation khác
   */
  transform(op1, op2) {
    // Simple transformation logic
    if (op1.index + (op1.length || op1.text?.length || 0) <= op2.index) {
      return op1;
    }

    if (op2.index + (op2.length || op2.text?.length || 0) <= op1.index) {
      return op1;
    }

    // INSERT vs INSERT
    if (op1.type === 'INSERT' && op2.type === 'INSERT') {
      if (op1.index <= op2.index) {
        return op1;
      } else {
        return { ...op1, index: op1.index + (op2.text?.length || 0) };
      }
    }

    // INSERT vs DELETE
    if (op1.type === 'INSERT' && op2.type === 'DELETE') {
      if (op1.index <= op2.index) {
        return op1;
      } else {
        return { ...op1, index: op1.index - (op2.length || 0) };
      }
    }

    // DELETE vs INSERT
    if (op1.type === 'DELETE' && op2.type === 'INSERT') {
      if (op1.index + op1.length <= op2.index) {
        return op1;
      } else if (op1.index >= op2.index + (op2.text?.length || 0)) {
        return { ...op1, index: op1.index - (op2.text?.length || 0) };
      }
    }

    // DELETE vs DELETE
    if (op1.type === 'DELETE' && op2.type === 'DELETE') {
      if (op1.index + op1.length <= op2.index) {
        return op1;
      } else if (op1.index >= op2.index + op2.length) {
        return { ...op1, index: op1.index - op2.length };
      }
    }

    return op1;
  }

  /**
   * Gửi cursor position update
   */
  sendCursorUpdate(position) {
    if (this.isConnected) {
      this.socket.emit('cursor-update', {
        documentId: this.documentId,
        position,
        userId: this.userId
      });
    }
  }

  /**
   * Disconnect
   */
  disconnect() {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.socket.disconnect();
  }
}

export default SyncEngine;

