# Hướng dẫn nhanh

## Chạy project Google Docs Collaborative Editor

### 1. Cài đặt

```bash
# Cài đặt dependencies
npm install
cd client && npm install && cd ..
```

### 2. Chạy ứng dụng

```bash
# Chạy cả server và client
npm run dev
```

Hoặc chạy riêng lẻ:

**Terminal 1:**
```bash
npm run server
```

**Terminal 2:**
```bash
cd client
npm start
```

### 3. Sử dụng

1. Mở trình duyệt: http://localhost:3005
2. Mở thêm tab/cửa sổ để test collaboration
3. Gõ văn bản và xem đồng bộ real-time

## Cấu trúc

- `server/` - Backend với Express + Socket.io
- `client/` - Frontend React
- `server/document.js` - Document state & OT
- `client/src/SyncEngine.js` - Sync engine
- `client/src/Editor.js` - Rich text editor

## Tính năng đã implement

✅ Real-time collaboration
✅ Operational Transformations
✅ WebSocket communication
✅ Document revision log
✅ Conflict resolution
✅ Debounced updates

## Lưu ý

- Server chạy trên port 3001
- Client chạy trên port 3005
- Mỗi tab được coi là một user riêng biệt

