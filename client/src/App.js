/**
 * Main App Component
 */

import React, { useState, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import Editor from './Editor';
import CanvasEditor from './CanvasEditor';
import SyncEngine from './SyncEngine';
import './App.css';

function App() {
  const [content, setContent] = useState('');
  // Mỗi tab cần có userId riêng để test sync giữa các tab
  // Tạo userId mới cho mỗi tab (không lưu vào storage để đảm bảo mỗi tab có userId riêng)
  const [userId] = useState(() => {
    const newUserId = uuidv4();
    console.log('🆕 Tạo userId mới cho tab này:', newUserId);
    return newUserId;
  });
  const [documentId] = useState(() => {
    // Lấy documentId từ URL hoặc tạo mới
    const params = new URLSearchParams(window.location.search);
    return params.get('doc') || 'default-doc';
  });
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);
  const [useCanvasEditor, setUseCanvasEditor] = useState(true); // Mặc định dùng Canvas Editor
  const syncEngineRef = useRef(null);

  useEffect(() => {
    // Log userId để debug (không lưu vào storage để mỗi tab có userId riêng)
    console.log('👤 Tab userId:', userId);

    // Khởi tạo SyncEngine
    const syncEngine = new SyncEngine(
      documentId,
      userId,
      handleContentUpdate,
      handleError,
      () => setIsConnected(true),
      () => setIsConnected(false)
    );

    syncEngineRef.current = syncEngine;

    return () => {
      if (syncEngineRef.current) {
        syncEngineRef.current.disconnect();
      }
    };
  }, [documentId, userId]);

  const handleContentUpdate = (newContent, operation, sourceUserId) => {
    console.log('🔔 handleContentUpdate được gọi:', {
      hasNewContent: newContent !== undefined,
      hasOperation: !!operation,
      sourceUserId,
      currentUserId: userId,
      isSameUser: sourceUserId === userId
    });
    
    // Bỏ qua nếu là update từ chính user này
    if (sourceUserId === userId) {
      console.log('⏸️ Bỏ qua vì là update từ chính user này');
      return;
    }

    if (operation) {
      // Áp dụng operation từ peer
      console.log('📥 Nhận operation từ peer:', operation, 'sourceUserId:', sourceUserId);
      applyOperation(operation);
    } else if (newContent !== undefined) {
      // Cập nhật toàn bộ content (từ server state)
      console.log('📥 Nhận full content từ server:', newContent.substring(0, 50) + '...');
      setContent(newContent);
    }
  };

  const applyOperation = (operation) => {
    console.log('🔧 App: applyOperation được gọi với:', operation);
    setContent(prevContent => {
      console.log('🔧 App: prevContent:', prevContent.substring(0, 50) + '...', 'length:', prevContent.length);
      let newContent = prevContent;

      switch (operation.type) {
        case 'INSERT':
          const insertIndex = Math.min(operation.index, newContent.length);
          newContent = 
            newContent.slice(0, insertIndex) +
            operation.text +
            newContent.slice(insertIndex);
          console.log('🔧 App: INSERT - newContent:', newContent.substring(0, 50) + '...', 'length:', newContent.length);
          break;

        case 'DELETE':
          const start = Math.min(operation.index, newContent.length);
          const end = Math.min(start + operation.length, newContent.length);
          newContent = newContent.slice(0, start) + newContent.slice(end);
          console.log('🔧 App: DELETE - newContent:', newContent.substring(0, 50) + '...', 'length:', newContent.length);
          break;

        default:
          console.warn('⚠️ App: Unknown operation type:', operation.type);
          break;
      }

      console.log('🔧 App: Returning newContent:', newContent.substring(0, 50) + '...');
      return newContent;
    });
  };

  const handleError = (error) => {
    console.error('Sync error:', error);
    setError(error.message || 'Có lỗi xảy ra');
  };

  const handleContentChange = (newContent) => {
    setContent(newContent);
  };

  const handleSelectionChange = (position) => {
    // Có thể hiển thị cursor của người dùng khác ở đây
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>📝 Google Docs - Collaborative Editor</h1>
        <div className="status-bar">
          <div className={`status ${isConnected ? 'connected' : 'disconnected'}`}>
            {isConnected ? '🟢 Đã kết nối' : '🔴 Đang kết nối...'}
          </div>
          <div className="user-info">
            User ID: {userId.substring(0, 8)}...
          </div>
          <div className="doc-info">
            Document: {documentId}
          </div>
        </div>
        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}
      </header>

      <main className="App-main">
        <div className="editor-toggle">
          <button 
            onClick={() => setUseCanvasEditor(!useCanvasEditor)}
            className="toggle-btn"
          >
            {useCanvasEditor ? '📝 Chuyển sang ContentEditable' : '🎨 Chuyển sang Canvas Editor'}
          </button>
        </div>
        
        {useCanvasEditor ? (
          syncEngineRef.current ? (
            <CanvasEditor
              content={content}
              onContentChange={handleContentChange}
              onSelectionChange={handleSelectionChange}
              syncEngine={syncEngineRef.current}
            />
          ) : (
            <div style={{ padding: '20px', textAlign: 'center' }}>
              Đang khởi tạo sync engine...
            </div>
          )
        ) : (
          syncEngineRef.current ? (
            <Editor
              content={content}
              onContentChange={handleContentChange}
              onSelectionChange={handleSelectionChange}
              syncEngine={syncEngineRef.current}
            />
          ) : (
            <div style={{ padding: '20px', textAlign: 'center' }}>
              Đang khởi tạo sync engine...
            </div>
          )
        )}
      </main>

      <footer className="App-footer">
        <p>
          💡 Mẹo: Mở nhiều tab để mô phỏng nhiều người dùng cộng tác
        </p>
        <p>
          Dựa trên thiết kế hệ thống Google Docs - Operational Transformations
        </p>
      </footer>
    </div>
  );
}

export default App;

