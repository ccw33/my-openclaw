/**
 * Logger - 前端日志收集模块
 * 自动捕获全局错误并发送到后端存储
 */

const Logger = {
  queue: [],
  sending: false,
  recentKeys: [],
  recentTime: 0,

  /**
   * 发送日志到后端
   * @param {Object} data - 日志数据
   */
  send(data) {
    // 生成错误唯一标识key
    const key = `${data.message}_${data.stack || ''}`.slice(0, 100);

    // 相同错误5秒内不重复发送
    if (this.hasRecent(key)) {
      console.log('[Logger] 跳过重复错误:', data.message);
      return;
    }

    // 记录最近错误key
    this.recentKeys.push(key);
    this.recentTime = Date.now();
    // 保留最近10个key
    if (this.recentKeys.length > 10) {
      this.recentKeys.shift();
    }

    this.queue.push({
      ...data,
      timestamp: new Date().toISOString()
    });

    console.log('[Logger] 错误入队:', data.message);
    this.processQueue();
  },

  /**
   * 处理日志队列，批量发送到后端
   */
  async processQueue() {
    if (this.sending || this.queue.length === 0) return;
    this.sending = true;

    while (this.queue.length > 0) {
      const batch = this.queue.splice(0, 10);
      try {
        const response = await fetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ logs: batch })
        });

        if (response.ok) {
          console.log('[Logger] 日志发送成功:', batch.length, '条');
        } else {
          console.error('[Logger] 日志发送失败:', response.status);
          // 失败放回队列
          this.queue.unshift(...batch);
          break;
        }
      } catch (e) {
        console.error('[Logger] 日志发送异常:', e);
        // 失败放回队列
        this.queue.unshift(...batch);
        break;
      }
    }

    this.sending = false;
  },

  /**
   * 检查是否在近期有相同错误
   * @param {string} key - 错误唯一标识
   * @returns {boolean}
   */
  hasRecent(key) {
    const now = Date.now();
    // 5秒内的错误视为重复
    return this.recentKeys.some(k => k === key && now - this.recentTime < 5000);
  },

  /**
   * 手动记录日志
   * @param {string} level - 日志级别 error|warn|info
   * @param {string} message - 日志消息
   * @param {string} [stack] - 堆栈信息
   */
  log(level, message, stack = '') {
    this.send({
      level,
      message,
      stack,
      url: window.location.href,
      userAgent: navigator.userAgent
    });
  }
};

// 初始化全局错误捕获
function initGlobalErrorCapture() {
  // 捕获未处理的 JavaScript 错误
  window.onerror = (message, source, lineno, colno, error) => {
    Logger.send({
      level: 'error',
      message: String(message),
      stack: error?.stack || `at ${source}:${lineno}:${colno}`,
      url: window.location.href,
      userAgent: navigator.userAgent
    });
    return false; // 不阻止默认错误处理
  };

  // 捕获未处理的 Promise 拒绝
  window.addEventListener('unhandledrejection', (event) => {
    Logger.send({
      level: 'error',
      message: `Unhandled Promise Rejection: ${event.reason}`,
      stack: event.reason?.stack || String(event.reason),
      url: window.location.href,
      userAgent: navigator.userAgent
    });
  });

  console.log('[Logger] 全局错误捕获已初始化');
}

// 页面加载完成后初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGlobalErrorCapture);
} else {
  initGlobalErrorCapture();
}
