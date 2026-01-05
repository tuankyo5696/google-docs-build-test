/**
 * Rich Text Editor Component
 * Sử dụng contenteditable để chỉnh sửa văn bản
 */

import React, { useRef, useEffect, useState } from 'react';
import './Editor.css';

const Editor = ({ content, onContentChange, onSelectionChange, syncEngine }) => {
  const editorRef = useRef(null);
  const [isApplyingRemoteUpdate, setIsApplyingRemoteUpdate] = useState(false);
  const lastContentRef = useRef('');
  const cursorPositionRef = useRef(0);

  // Lưu vị trí con trỏ hiện tại
  const saveCursorPosition = () => {
    if (editorRef.current) {
      const selection = window.getSelection();
      if (selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const textNode = editorRef.current.firstChild || editorRef.current;
        if (textNode && textNode.nodeType === Node.TEXT_NODE) {
          cursorPositionRef.current = range.startOffset;
        } else {
          // Nếu không phải text node, tính toán offset
          const textContent = editorRef.current.textContent || '';
          cursorPositionRef.current = Math.min(range.startOffset, textContent.length);
        }
      }
    }
  };

  // Khôi phục vị trí con trỏ
  const restoreCursorPosition = (offset) => {
    if (editorRef.current) {
      try {
        const selection = window.getSelection();
        const textNode = editorRef.current.firstChild || editorRef.current;
        
        // Đảm bảo có text node
        if (!textNode || textNode.nodeType !== Node.TEXT_NODE) {
          // Tạo text node nếu chưa có
          if (editorRef.current.childNodes.length === 0) {
            editorRef.current.appendChild(document.createTextNode(''));
          }
        }
        
        const finalTextNode = editorRef.current.firstChild || editorRef.current;
        const maxOffset = finalTextNode.textContent ? finalTextNode.textContent.length : 0;
        const safeOffset = Math.min(Math.max(0, offset), maxOffset);
        
        const range = document.createRange();
        range.setStart(finalTextNode, safeOffset);
        range.setEnd(finalTextNode, safeOffset);
        
        selection.removeAllRanges();
        selection.addRange(range);
        
        // Focus lại editor
        editorRef.current.focus();
      } catch (e) {
        console.error('Error restoring cursor:', e);
      }
    }
  };

  useEffect(() => {
    // Chỉ cập nhật nếu content thay đổi từ bên ngoài (peer update)
    if (content !== lastContentRef.current && !isApplyingRemoteUpdate) {
      setIsApplyingRemoteUpdate(true);
      
      if (editorRef.current) {
        // Lưu vị trí con trỏ hiện tại
        saveCursorPosition();
        let savedOffset = cursorPositionRef.current;
        
        const oldContent = lastContentRef.current || '';
        const newContent = content || '';
        
        // Tính toán vị trí con trỏ mới dựa trên sự khác biệt
        if (oldContent !== newContent) {
          // Tìm vị trí thay đổi đầu tiên
          let i = 0;
          while (i < Math.min(oldContent.length, newContent.length) && 
                 oldContent[i] === newContent[i]) {
            i++;
          }
          
          // Tính toán độ dài thay đổi
          const oldLength = oldContent.length;
          const newLength = newContent.length;
          const lengthDiff = newLength - oldLength;
          
          // Nếu thay đổi xảy ra trước hoặc tại vị trí con trỏ
          if (i <= savedOffset) {
            // Điều chỉnh vị trí con trỏ
            // Nếu insert: di chuyển con trỏ về sau
            // Nếu delete: di chuyển con trỏ về trước
            savedOffset = Math.max(0, Math.min(savedOffset + lengthDiff, newLength));
          }
          // Nếu thay đổi xảy ra sau con trỏ, giữ nguyên vị trí
        }
        
        // Cập nhật content
        const wasFocused = document.activeElement === editorRef.current;
        const currentText = editorRef.current.textContent || '';
        
        // Chỉ update nếu thực sự khác biệt
        if (currentText !== newContent) {
          editorRef.current.textContent = newContent;
        }
        
        lastContentRef.current = newContent;
        
        // Khôi phục vị trí con trỏ sau khi DOM update
        requestAnimationFrame(() => {
          restoreCursorPosition(savedOffset);
          if (wasFocused) {
            editorRef.current.focus();
          }
          setIsApplyingRemoteUpdate(false);
        });
      } else {
        setIsApplyingRemoteUpdate(false);
      }
    }
  }, [content, isApplyingRemoteUpdate]);

  const handleInput = (e) => {
    if (isApplyingRemoteUpdate) return;

    const newContent = e.target.textContent || '';
    const oldContent = lastContentRef.current;

    // Lấy vị trí con trỏ hiện tại từ DOM (sau khi user gõ)
    const selection = window.getSelection();
    let currentCursorPos = 0;
    if (selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const textNode = editorRef.current.firstChild || editorRef.current;
      if (textNode && textNode.nodeType === Node.TEXT_NODE) {
        currentCursorPos = range.startOffset;
      } else {
        currentCursorPos = Math.min(range.startOffset, newContent.length);
      }
    }
    
    // Lưu vị trí con trỏ
    cursorPositionRef.current = currentCursorPos;

    // Tính toán operations
    const operations = computeOperations(oldContent, newContent);
    
    // Áp dụng cục bộ - cập nhật lastContentRef để tránh trigger useEffect
    lastContentRef.current = newContent;
    onContentChange(newContent);

    // Gửi operations đến sync engine
    if (syncEngine) {
      operations.forEach(op => {
        syncEngine.addOperation(op);
      });
    }
    
    // Đảm bảo con trỏ ở đúng vị trí sau khi gõ
    // Đặc biệt quan trọng khi gõ ở cuối document
    requestAnimationFrame(() => {
      restoreCursorPosition(currentCursorPos);
    });
  };

  const handleKeyDown = (e) => {
    // Xử lý các phím đặc biệt
    if (e.key === 'Backspace' || e.key === 'Delete') {
      // Để handleInput xử lý
      return;
    }
  };

  const handleSelectionChange = () => {
    if (isApplyingRemoteUpdate) return;
    
    if (editorRef.current) {
      const selection = window.getSelection();
      if (selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const textNode = editorRef.current.firstChild || editorRef.current;
        let start = 0;
        let end = 0;
        
        if (textNode && textNode.nodeType === Node.TEXT_NODE) {
          start = range.startOffset;
          end = range.endOffset;
        } else {
          // Fallback: tính toán từ textContent
          const textContent = editorRef.current.textContent || '';
          start = Math.min(range.startOffset, textContent.length);
          end = Math.min(range.endOffset, textContent.length);
        }
        
        const position = { start, end };
        cursorPositionRef.current = start;
        
        if (onSelectionChange) {
          onSelectionChange(position);
        }
        
        if (syncEngine) {
          syncEngine.sendCursorUpdate(position);
        }
      }
    }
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
    <div className="editor-container">
      <div
        ref={editorRef}
        className="editor"
        contentEditable
        suppressContentEditableWarning
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onSelect={handleSelectionChange}
        onMouseUp={handleSelectionChange}
        onKeyUp={handleSelectionChange}
      >
        {content}
      </div>
    </div>
  );
};

export default Editor;


