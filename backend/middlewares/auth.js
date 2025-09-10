// Middleware для аутентификации (упрощенная версия для курсовой)
const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Токен доступа не предоставлен'
        });
    }

    // В реальном проекте здесь была бы полноценная проверка JWT
    // Для курсовой работы используем упрощенную проверку
    if (token === 'fake-jwt-token-for-demo') {
        req.user = { id: 1, role: 'admin' };
        next();
    } else {
        return res.status(403).json({
            success: false,
            message: 'Недействительный токен'
        });
    }
};

const requireAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Требуются права администратора'
        });
    }
    next();
};

module.exports = {
    authenticateToken,
    requireAdmin
};
