# Google Docs - Collaborative Editor

Ứng dụng chỉnh sửa tài liệu cộng tác thời gian thực được xây dựng dựa trên thiết kế hệ thống Google Docs.

## Tính năng

- ✅ Chỉnh sửa văn bản phong phú (rich text editing)
- ✅ Cộng tác thời gian thực với nhiều người dùng
- ✅ Operational Transformations (OT) để giải quyết xung đột
- ✅ WebSocket cho giao tiếp hai chiều
- ✅ Lưu trữ tài liệu dưới dạng revision log
- ✅ Hiển thị cursor và selection của người dùng khác

## Kiến trúc

- **Frontend**: React với rich text editor
- **Backend**: Node.js + Express + Socket.io
- **Protocol**: Operational Transformations (OT)
- **Transport**: WebSockets

## Cài đặt

### Yêu cầu
- Node.js >= 16.x
- npm >= 8.x

### Bước 1: Cài đặt dependencies

```bash
# Cài đặt dependencies cho root project
npm install

# Cài đặt dependencies cho client
cd client
npm install
cd ..
```

Hoặc sử dụng script tự động:
```bash
npm run install-all
```

### Bước 2: Chạy ứng dụng

**Cách 1: Chạy đồng thời (khuyến nghị)**
```bash
npm run dev
```

Lệnh này sẽ chạy cả server và client cùng lúc.

**Cách 2: Chạy riêng lẻ**

Terminal 1 - Backend:
```bash
npm run server
```
Server sẽ chạy trên http://localhost:3001

Terminal 2 - Frontend:
```bash
npm run client
```
Client sẽ chạy trên http://localhost:3005

### Bước 3: Sử dụng

1. Mở trình duyệt và truy cập `http://localhost:3005`
2. Mở nhiều tab hoặc cửa sổ trình duyệt để mô phỏng nhiều người dùng
3. Bắt đầu gõ và xem các thay đổi được đồng bộ theo thời gian thực giữa các tab

## Cấu trúc Project

```
google-docs-build/
├── server/           # Backend server
│   ├── index.js      # Express + Socket.io server
│   ├── ot.js         # Operational Transformations
│   └── document.js   # Document state management
├── client/           # React frontend
│   ├── src/
│   │   ├── App.js
│   │   ├── Editor.js
│   │   └── SyncEngine.js
│   └── package.json
└── package.json
```

## Sử dụng

1. Mở trình duyệt và truy cập `http://localhost:3000`
2. Mở nhiều tab để mô phỏng nhiều người dùng
3. Bắt đầu chỉnh sửa và xem các thay đổi được đồng bộ theo thời gian thực

## Tài liệu tham khảo

Xem file `google-docs-system-design-vi.md` để hiểu chi tiết về thiết kế hệ thống.

