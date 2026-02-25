function errorHandler(err, req, res, next) {
    console.error('[Error]', err);

    const status = err.status || err.statusCode || 500;
    const message = err.message || 'Internal server error';

    // 避免在生产环境泄露敏感信息
    const errorResponse = process.env.NODE_ENV === 'production' && status >= 500
        ? { error: 'Internal server error' }
        : { error: message };

    res.status(status).json(errorResponse);
}

module.exports = errorHandler;
