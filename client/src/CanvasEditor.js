/**
 * Canvas Editor Component
 * Sử dụng @hufe921/canvas-editor để tạo editor giống Google Docs
 */

import React, { useRef, useEffect, useState } from 'react';
import Editor from '@hufe921/canvas-editor';
// Canvas editor tự động inject CSS, không cần import riêng
import './CanvasEditor.css';

const CanvasEditor = ({ content, onContentChange, onSelectionChange, syncEngine }) => {
  // Lưu syncEngine vào ref để tránh closure issues
  const syncEngineRef = useRef(syncEngine);
  
  useEffect(() => {
    syncEngineRef.current = syncEngine;
  }, [syncEngine]);
  const containerRef = useRef(null);
  const editorRef = useRef(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const isApplyingRemoteUpdate = useRef(false);
  const lastContentRef = useRef('');

  useEffect(() => {
    if (!containerRef.current || isInitialized) return;
    
    // Debug: Kiểm tra syncEngine
    console.log('🔍 SyncEngine check:', {
      hasSyncEngine: !!syncEngine,
      syncEngineType: typeof syncEngine,
      syncEngineValue: syncEngine
    });

    try {
      // Đảm bảo container có kích thước
      if (containerRef.current) {
        containerRef.current.style.width = '100%';
        containerRef.current.style.height = '600px';
        containerRef.current.style.minHeight = '500px';
      }

      // Khởi tạo canvas editor
      // Lưu ý: Canvas editor có thể cần cấu hình đặc biệt để hiển thị menu/toolbar
      const editor = new Editor(containerRef.current, {
        main: content ? [
          {
            value: content
          }
        ] : []
      });
      
      // Debug: Kiểm tra xem editor có tạo menu không
      console.log('✅ Editor đã được khởi tạo:', editor);
      setTimeout(() => {
        // Tìm tất cả các menu/toolbar elements
        const allElements = containerRef.current.querySelectorAll('[class*="menu"], [class*="toolbar"], [class*="header"], [class*="ce-"]');
        console.log('🔍 Tất cả elements tìm thấy:', allElements.length);
        allElements.forEach((el, idx) => {
          console.log(`  ${idx + 1}. ${el.className} - ${el.tagName}`);
        });
        
        // Kiểm tra xem có toolbar chính không
        const mainToolbar = containerRef.current.querySelector('.ce-menu, .ce-toolbar, .ce-header, [class*="toolbar"]:not([class*="date"]):not([class*="context"])');
        if (!mainToolbar) {
          console.warn('⚠️ Không tìm thấy toolbar chính. Canvas-editor có thể cần plugin riêng để hiển thị toolbar.');
          console.log('💡 Thử kiểm tra: editor.command hoặc editor.listener để xem có method nào để enable toolbar không');
        } else {
          console.log('✅ Tìm thấy toolbar:', mainToolbar);
        }
      }, 1000);

      editorRef.current = editor;
      setIsInitialized(true);
      lastContentRef.current = content || '';

      // Sử dụng eventBus để lắng nghe events
      const eventBus = editor.eventBus;
      
      if (eventBus && typeof eventBus.on === 'function') {
        // Lắng nghe sự kiện thay đổi nội dung - thử các event names khác nhau
        const handleContentChange = () => {
          if (isApplyingRemoteUpdate.current) {
            console.log('⏸️ Bỏ qua vì đang apply remote update');
            return;
          }

          try {
            const editorContent = editor.command.getValue();
            console.log('📋 Editor content raw:', JSON.stringify(editorContent).substring(0, 300));
            
            const textContent = extractTextFromValue(editorContent);
            console.log('📝 Extracted text:', {
              text: textContent.substring(0, 50),
              length: textContent.length,
              lastContent: lastContentRef.current.substring(0, 50),
              lastLength: lastContentRef.current.length,
              areEqual: textContent === lastContentRef.current
            });

            if (textContent !== lastContentRef.current) {
              const oldContent = lastContentRef.current;
              
              console.log('📝 Content changed:', {
                old: oldContent.substring(0, 20) + '...',
                new: textContent.substring(0, 20) + '...',
                oldLength: oldContent.length,
                newLength: textContent.length
              });
              
              lastContentRef.current = textContent;

              // Tính toán operations
              const operations = computeOperations(oldContent, textContent);
              
              console.log('🔢 Computed operations:', operations);
              console.log('🔍 Debug operations:', {
                operationsLength: operations.length,
                operations: JSON.stringify(operations),
                oldContent: oldContent,
                newContent: textContent,
                oldLength: oldContent.length,
                newLength: textContent.length
              });

              // Gửi đến sync engine (sử dụng ref để tránh closure issues)
              const currentSyncEngine = syncEngineRef.current || syncEngine;
              
              if (currentSyncEngine && operations.length > 0) {
                // Lọc operations hợp lệ
                const validOperations = operations.filter(op => 
                  op && 
                  (op.type === 'INSERT' || op.type === 'DELETE') &&
                  (op.type === 'INSERT' ? (op.index !== undefined && op.text !== undefined && op.text.length > 0) : (op.index !== undefined && op.length !== undefined && op.length > 0))
                );
                
                if (validOperations.length > 0) {
                  console.log('📤 Gửi operations đến sync engine:', validOperations);
                  validOperations.forEach(op => {
                    currentSyncEngine.addOperation(op);
                  });
                } else {
                  console.warn('⚠️ Không có operations hợp lệ sau khi filter:', operations);
                }
              } else if (!currentSyncEngine) {
                console.warn('⚠️ Sync engine không có tại thời điểm này');
                console.warn('⚠️ SyncEngine ref:', syncEngineRef.current, 'prop:', syncEngine);
              } else if (operations.length === 0) {
                console.warn('⚠️ Không có operations để gửi - operations array rỗng');
              }

              // Gọi callback
              if (onContentChange) {
                onContentChange(textContent);
              }
            } else {
              console.log('ℹ️ Content không thay đổi, bỏ qua');
            }
          } catch (error) {
            console.error('❌ Error handling editor change:', error);
          }
        };

        // Lắng nghe event contentChange và input
        eventBus.on('contentChange', () => {
          console.log('🔔 Event contentChange triggered');
          handleContentChange();
        });
        eventBus.on('input', () => {
          console.log('🔔 Event input triggered');
          handleContentChange();
        });
        
        // Debug: Log khi events được trigger
        console.log('✅ Canvas Editor events đã được đăng ký');
        
        // Fallback: Thêm polling để đảm bảo detect changes (nếu events không trigger)
        const pollInterval = setInterval(() => {
          if (isApplyingRemoteUpdate.current) return;
          
          try {
            const editorContent = editor.command.getValue();
            const textContent = extractTextFromValue(editorContent);
            
            if (textContent !== lastContentRef.current) {
              console.log('🔄 Polling detected change');
              handleContentChange();
            }
          } catch (error) {
            // Ignore polling errors
          }
        }, 500); // Poll mỗi 500ms

        // Lắng nghe sự kiện selection change (nếu API hỗ trợ)
        const handleSelectionChange = () => {
          if (isApplyingRemoteUpdate.current) return;
          
          try {
            // Kiểm tra xem API có tồn tại không
            if (onSelectionChange && syncEngine && 
                editor.command && 
                typeof editor.command.getSelection === 'function') {
              const selection = editor.command.getSelection();
              if (selection) {
                const position = {
                  start: selection.startIndex || 0,
                  end: selection.endIndex || 0
                };
                onSelectionChange(position);
                if (syncEngineRef.current && typeof syncEngineRef.current.sendCursorUpdate === 'function') {
                  syncEngineRef.current.sendCursorUpdate(position);
                }
              }
            }
          } catch (error) {
            // Ignore selection errors - không ảnh hưởng đến sync content
            // console.error('Error handling selection change:', error);
          }
        };

        // Lắng nghe selection change events (nếu cần)
        // Note: canvas-editor có thể không có API getSelection, nên tạm thời comment
        // eventBus.on('positionContextChange', handleSelectionChange);
        // eventBus.on('rangeStyleChange', handleSelectionChange);
        
        // Cleanup function
        return () => {
          clearInterval(pollInterval);
          if (editorRef.current) {
            editorRef.current.destroy();
          }
        };
      } else {
        // Fallback: Sử dụng polling hoặc mutation observer
        console.warn('Editor.on is not available, using polling for changes');
        
        // Polling để detect changes
        const pollInterval = setInterval(() => {
          if (isApplyingRemoteUpdate.current || !editor.command) return;

          try {
            const editorContent = editor.command.getValue();
            const textContent = extractTextFromValue(editorContent);

            if (textContent !== lastContentRef.current) {
              const oldContent = lastContentRef.current;
              lastContentRef.current = textContent;

              // Tính toán operations
              const operations = computeOperations(oldContent, textContent);

              // Gửi đến sync engine (sử dụng ref để tránh closure issues)
              const currentSyncEngine = syncEngineRef.current || syncEngine;
              
              if (currentSyncEngine && operations.length > 0) {
                const validOperations = operations.filter(op => 
                  op && 
                  (op.type === 'INSERT' || op.type === 'DELETE') &&
                  (op.type === 'INSERT' ? (op.index !== undefined && op.text !== undefined && op.text.length > 0) : (op.index !== undefined && op.length !== undefined && op.length > 0))
                );
                
                if (validOperations.length > 0) {
                  console.log('📤 Gửi operations (polling):', validOperations);
                  validOperations.forEach(op => {
                    currentSyncEngine.addOperation(op);
                  });
                }
              }

              // Gọi callback
              if (onContentChange) {
                onContentChange(textContent);
              }
            }
          } catch (error) {
            console.error('Error polling editor:', error);
          }
        }, 300); // Poll mỗi 300ms

        // Cleanup polling
        return () => {
          clearInterval(pollInterval);
          if (editorRef.current) {
            editorRef.current.destroy();
          }
        };
      }

      return () => {
        if (editorRef.current) {
          editorRef.current.destroy();
        }
      };
    } catch (error) {
      console.error('Error initializing canvas editor:', error);
      setIsInitialized(false);
    }
  }, []);

  // Xử lý cập nhật từ peer
  useEffect(() => {
    console.log('🔍 CanvasEditor useEffect triggered:', {
      hasEditor: !!editorRef.current,
      isInitialized,
      contentLength: content.length,
      lastContentLength: lastContentRef.current.length,
      content: content.substring(0, 30),
      lastContent: lastContentRef.current.substring(0, 30),
      isApplyingRemoteUpdate: isApplyingRemoteUpdate.current,
      contentChanged: content !== lastContentRef.current
    });
    
    if (!editorRef.current || !isInitialized) {
      console.log('⏸️ CanvasEditor: Chưa sẵn sàng để apply remote update', {
        hasEditor: !!editorRef.current,
        isInitialized
      });
      return;
    }

    if (content !== lastContentRef.current && !isApplyingRemoteUpdate.current) {
      console.log('🔄 CanvasEditor: Phát hiện content change từ peer', {
        contentLength: content.length,
        lastContentLength: lastContentRef.current.length,
        contentPreview: content.substring(0, 30),
        lastContentPreview: lastContentRef.current.substring(0, 30)
      });
      isApplyingRemoteUpdate.current = true;

      try {
        console.log('📥 Nhận remote update:', {
          contentLength: content.length,
          preview: content.substring(0, 50) + '...',
          lastContentLength: lastContentRef.current.length
        });
        
        // Áp dụng content mới - dùng format giống như khi khởi tạo: {main: [...]}
        const editorContent = {
          main: content ? [
            {
              value: content
            }
          ] : []
        };

        // Sử dụng setValue để apply remote update
        if (editorRef.current && editorRef.current.command) {
          console.log('✅ Applying remote update to editor...');
          console.log('🔧 Format để setValue:', JSON.stringify(editorContent).substring(0, 200));
          
          // Lưu selection trước khi update (nếu API hỗ trợ)
          let savedSelection = null;
          try {
            if (editorRef.current.command && 
                typeof editorRef.current.command.getSelection === 'function') {
              const selection = editorRef.current.command.getSelection();
              if (selection) {
                savedSelection = {
                  startIndex: selection.startIndex || 0,
                  endIndex: selection.endIndex || 0
                };
              }
            }
          } catch (e) {
            // Ignore nếu không lấy được selection
          }

          // Apply content mới
          // Thử nhiều cách để set value
          let success = false;
          
          // Cách 1: Format {main: [...]}
          try {
            console.log('🔄 Thử cách 1: {main: [...]}');
            editorRef.current.command.executeSetValue(editorContent);
            console.log('✅ executeSetValue thành công với format {main: [...]}');
            lastContentRef.current = content || '';
            success = true;
          } catch (error) {
            console.warn('⚠️ Cách 1 thất bại:', error.message);
          }
          
          // Cách 2: Format array trực tiếp
          if (!success) {
            try {
              const altFormat = editorContent.main;
              console.log('🔄 Thử cách 2: array trực tiếp');
              editorRef.current.command.executeSetValue(altFormat);
              console.log('✅ executeSetValue thành công với format array');
              lastContentRef.current = content || '';
              success = true;
            } catch (error2) {
              console.warn('⚠️ Cách 2 thất bại:', error2.message);
            }
          }
          
          // Cách 3: Format đầy đủ như getValue trả về
          if (!success) {
            try {
              const fullFormat = {
                version: "0.9.122",
                data: {
                  header: [],
                  main: editorContent.main,
                  footer: [],
                  graffiti: []
                }
              };
              console.log('🔄 Thử cách 3: format đầy đủ');
              editorRef.current.command.executeSetValue(fullFormat);
              console.log('✅ executeSetValue thành công với format đầy đủ');
              lastContentRef.current = content || '';
              success = true;
            } catch (error3) {
              console.warn('⚠️ Cách 3 thất bại:', error3.message);
            }
          }
          
          // Cách 4: Dùng insertText thay vì setValue (nếu có method này)
          if (!success && content) {
            try {
              console.log('🔄 Thử cách 4: clear và insert text');
              // Kiểm tra xem có method executeInsert không
              if (typeof editorRef.current.command.executeInsert === 'function') {
                // Clear editor trước - di chuyển cursor về đầu và xóa
                // Di chuyển cursor về đầu
                if (typeof editorRef.current.command.executeSetRange === 'function') {
                  editorRef.current.command.executeSetRange({
                    startIndex: 0,
                    endIndex: 0
                  });
                }
                
                // Lấy text hiện tại
                const currentValue = editorRef.current.command.getValue();
                const currentText = extractTextFromValue(currentValue);
                
                // Xóa tất cả text hiện tại
                if (currentText.length > 0 && typeof editorRef.current.command.executeBackspace === 'function') {
                  // Select all và delete
                  if (typeof editorRef.current.command.executeSetRange === 'function') {
                    editorRef.current.command.executeSetRange({
                      startIndex: 0,
                      endIndex: currentText.length
                    });
                  }
                  editorRef.current.command.executeBackspace();
                }
                
                // Insert text mới từng ký tự
                for (let i = 0; i < content.length; i++) {
                  editorRef.current.command.executeInsert(content[i]);
                }
                
                console.log('✅ Insert text thành công');
                lastContentRef.current = content || '';
                success = true;
              } else {
                console.warn('⚠️ executeInsert không tồn tại');
              }
            } catch (error4) {
              console.error('❌ Cách 4 thất bại:', error4);
            }
          }
          
          if (!success) {
            console.error('❌ Tất cả các cách đều thất bại!');
            // Vẫn reset flag để không block các update tiếp theo
            isApplyingRemoteUpdate.current = false;
          } else {
            // Khôi phục selection sau khi update (nếu API hỗ trợ)
            requestAnimationFrame(() => {
              if (savedSelection && editorRef.current && editorRef.current.command) {
                try {
                  // Kiểm tra xem API có tồn tại không
                  if (typeof editorRef.current.command.executeSetRange === 'function') {
                    editorRef.current.command.executeSetRange({
                      startIndex: savedSelection.startIndex,
                      endIndex: savedSelection.endIndex
                    });
                  }
                } catch (e) {
                  // Ignore nếu không set được selection
                }
              }
              // Reset flag sau khi đã apply xong
              isApplyingRemoteUpdate.current = false;
              console.log('✅ Đã reset isApplyingRemoteUpdate sau khi apply remote update');
            });
          }
        } else {
          isApplyingRemoteUpdate.current = false;
        }
      } catch (error) {
        console.error('❌ Error applying remote update:', error);
        isApplyingRemoteUpdate.current = false;
      }
    }
  }, [content, isInitialized]);
  
  // Debug: Log mỗi khi content prop thay đổi
  useEffect(() => {
    console.log('🔔 CanvasEditor: content prop changed:', {
      content: content.substring(0, 30),
      length: content.length,
      timestamp: Date.now()
    });
  }, [content]);

  // Extract text từ editor value
  const extractTextFromValue = (value) => {
    if (!value) return '';
    
    // Nếu là string, trả về luôn
    if (typeof value === 'string') return value;
    
    // Canvas editor trả về object với structure: {data: {main: [...]}}
    if (value && typeof value === 'object') {
      // Nếu có data.main (format của canvas-editor)
      if (value.data && value.data.main && Array.isArray(value.data.main)) {
        return extractTextFromValue(value.data.main);
      }
      // Nếu có main trực tiếp
      if (value.main && Array.isArray(value.main)) {
        return extractTextFromValue(value.main);
      }
      // Nếu có value/text/content trực tiếp
      if (value.value) return value.value;
      if (value.text) return value.text;
      if (value.content) return value.content;
    }
    
    // Nếu là array
    if (Array.isArray(value)) {
      return value
        .map(item => {
          if (typeof item === 'string') return item;
          if (item && typeof item === 'object') {
            // Thử nhiều cách để extract text
            if (item.value) return item.value;
            if (item.text) return item.text;
            if (item.content) return item.content;
            // Nếu có children, đệ quy
            if (item.children && Array.isArray(item.children)) {
              return extractTextFromValue(item.children);
            }
          }
          return '';
        })
        .join('');
    }
    
    return '';
  };

  // Tính toán operations từ oldContent sang newContent
  const computeOperations = (oldContent, newContent) => {
    const operations = [];
    let i = 0;
    let j = 0;

    while (i < oldContent.length || j < newContent.length) {
      if (i < oldContent.length && j < newContent.length && 
          oldContent[i] === newContent[j]) {
        i++;
        j++;
      } else if (j < newContent.length && 
                 (i >= oldContent.length || oldContent[i] !== newContent[j])) {
        // Insert
        const insertStart = j;
        let insertEnd = j;
        while (insertEnd < newContent.length && 
               (i >= oldContent.length || oldContent[i] !== newContent[insertEnd])) {
          insertEnd++;
        }
        operations.push({
          type: 'INSERT',
          index: insertStart,
          text: newContent.substring(insertStart, insertEnd)
        });
        j = insertEnd;
      } else if (i < oldContent.length) {
        // Delete
        const deleteStart = i;
        let deleteEnd = i;
        while (deleteEnd < oldContent.length && 
               (j >= newContent.length || oldContent[deleteEnd] !== newContent[j])) {
          deleteEnd++;
        }
        operations.push({
          type: 'DELETE',
          index: deleteStart,
          length: deleteEnd - deleteStart
        });
        i = deleteEnd;
      }
    }

    return operations;
  };

  return (
    <div className="canvas-editor-container">
      {/* Toolbar tùy chỉnh vì canvas-editor không tự động tạo toolbar */}
      {isInitialized && editorRef.current && (
        <div className="custom-toolbar" style={{
          display: 'flex',
          gap: '8px',
          padding: '8px',
          borderBottom: '1px solid #ddd',
          backgroundColor: '#f5f5f5',
          flexWrap: 'wrap',
          borderRadius: '4px 4px 0 0'
        }}>
          <button 
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              try {
                editorRef.current?.command?.executeBold();
              } catch (err) {
                console.error('Error executing bold:', err);
              }
            }}
            title="Bold"
            style={{ padding: '4px 8px', cursor: 'pointer', border: '1px solid #ccc', borderRadius: '2px', backgroundColor: '#fff' }}
          >
            <strong>B</strong>
          </button>
          <button 
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              try {
                editorRef.current?.command?.executeItalic();
              } catch (err) {
                console.error('Error executing italic:', err);
              }
            }}
            title="Italic"
            style={{ padding: '4px 8px', cursor: 'pointer', fontStyle: 'italic', border: '1px solid #ccc', borderRadius: '2px', backgroundColor: '#fff' }}
          >
            I
          </button>
          <button 
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              try {
                editorRef.current?.command?.executeUnderline();
              } catch (err) {
                console.error('Error executing underline:', err);
              }
            }}
            title="Underline"
            style={{ padding: '4px 8px', cursor: 'pointer', textDecoration: 'underline', border: '1px solid #ccc', borderRadius: '2px', backgroundColor: '#fff' }}
          >
            U
          </button>
          <button 
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              try {
                editorRef.current?.command?.executeStrikeout();
              } catch (err) {
                console.error('Error executing strikeout:', err);
              }
            }}
            title="Strikeout"
            style={{ padding: '4px 8px', cursor: 'pointer', textDecoration: 'line-through', border: '1px solid #ccc', borderRadius: '2px', backgroundColor: '#fff' }}
          >
            S
          </button>
          <div style={{ width: '1px', backgroundColor: '#ddd', margin: '0 4px' }}></div>
          <button 
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              try {
                editorRef.current?.command?.executeUndo();
              } catch (err) {
                console.error('Error executing undo:', err);
              }
            }}
            title="Undo"
            style={{ padding: '4px 8px', cursor: 'pointer', border: '1px solid #ccc', borderRadius: '2px', backgroundColor: '#fff' }}
          >
            ↶ Undo
          </button>
          <button 
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              try {
                editorRef.current?.command?.executeRedo();
              } catch (err) {
                console.error('Error executing redo:', err);
              }
            }}
            title="Redo"
            style={{ padding: '4px 8px', cursor: 'pointer', border: '1px solid #ccc', borderRadius: '2px', backgroundColor: '#fff' }}
          >
            ↷ Redo
          </button>
        </div>
      )}
      <div 
        ref={containerRef} 
        className="canvas-editor-wrapper"
        style={{
          width: '100%',
          height: '600px',
          minHeight: '500px',
          border: '1px solid #ddd',
          borderRadius: isInitialized ? '0 0 4px 4px' : '4px',
          borderTop: isInitialized ? 'none' : '1px solid #ddd'
        }}
      ></div>
      {!isInitialized && (
        <div style={{ 
          padding: '20px', 
          textAlign: 'center', 
          color: '#666',
          marginTop: '20px'
        }}>
          Đang khởi tạo editor...
        </div>
      )}
    </div>
  );
};

export default CanvasEditor;

