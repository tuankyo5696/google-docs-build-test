/**
 * Document State Management
 * Quản lý trạng thái tài liệu và revision log
 */

class Document {
  constructor(initialContent = '') {
    this.content = initialContent;
    this.revision = 0;
    this.revisionLog = [];
    this.pendingOperations = [];
  }

  /**
   * Áp dụng một operation vào tài liệu
   */
  applyOperation(operation) {
    const transformedOp = this.transformOperation(operation);
    
    switch (transformedOp.type) {
      case 'INSERT':
        this.content = 
          this.content.slice(0, transformedOp.index) +
          transformedOp.text +
          this.content.slice(transformedOp.index);
        break;
      
      case 'DELETE':
        const start = transformedOp.index;
        const end = start + transformedOp.length;
        this.content = 
          this.content.slice(0, start) +
          this.content.slice(end);
        break;
      
      default:
        break;
    }

    this.revision++;
    this.revisionLog.push({
      revision: this.revision,
      operation: transformedOp,
      timestamp: Date.now()
    });

    return transformedOp;
  }

  /**
   * Transform operation dựa trên các pending operations
   */
  transformOperation(operation) {
    let transformedOp = { ...operation };

    // Transform chống lại tất cả pending operations
    for (const pendingOp of this.pendingOperations) {
      transformedOp = this.transform(transformedOp, pendingOp);
    }

    return transformedOp;
  }

  /**
   * Transform một operation chống lại operation khác
   */
  transform(op1, op2) {
    // Nếu operations không conflict, không cần transform
    if (op1.index + (op1.length || 0) <= op2.index) {
      return op1;
    }

    if (op2.index + (op2.length || 0) <= op1.index) {
      return op1;
    }

    // Transform dựa trên loại operation
    if (op1.type === 'INSERT' && op2.type === 'INSERT') {
      if (op1.index <= op2.index) {
        return op1;
      } else {
        return { ...op1, index: op1.index + op2.text.length };
      }
    }

    if (op1.type === 'INSERT' && op2.type === 'DELETE') {
      if (op1.index <= op2.index) {
        return op1;
      } else {
        return { ...op1, index: op1.index - op2.length };
      }
    }

    if (op1.type === 'DELETE' && op2.type === 'INSERT') {
      if (op1.index + op1.length <= op2.index) {
        return op1;
      } else if (op1.index >= op2.index + op2.text.length) {
        return { ...op1, index: op1.index - op2.text.length };
      } else {
        // Overlap - cần xử lý cẩn thận hơn
        return { ...op1, length: Math.max(0, op1.length - op2.text.length) };
      }
    }

    if (op1.type === 'DELETE' && op2.type === 'DELETE') {
      if (op1.index + op1.length <= op2.index) {
        return op1;
      } else if (op1.index >= op2.index + op2.length) {
        return { ...op1, index: op1.index - op2.length };
      } else {
        // Overlap
        const overlap = Math.min(op1.index + op1.length, op2.index + op2.length) - 
                       Math.max(op1.index, op2.index);
        return { ...op1, length: op1.length - overlap };
      }
    }

    return op1;
  }

  /**
   * Lấy operations từ một revision cụ thể
   */
  getOperationsSince(revision) {
    return this.revisionLog
      .filter(log => log.revision > revision)
      .map(log => log.operation);
  }

  /**
   * Lấy trạng thái hiện tại
   */
  getState() {
    return {
      content: this.content,
      revision: this.revision
    };
  }
}

module.exports = Document;

