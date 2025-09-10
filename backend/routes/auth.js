const express = require('express');
const router = express.Router();

// Простая заглушка для авторизации (для курсовой работы)
router.post('/login', (req, res) => {
    const { email, password } = req.body;

    // Простая проверка (в реальном проекте нужна полноценная аутентификация)
    if (email === 'admin@barbershop.ru' && password === 'admin123') {
        res.json({
            success: true,
            message: 'Авторизация успешна',
            user: {
                id: 1,
                email: 'admin@barbershop.ru',
                role: 'admin'
            },
            token: 'fake-jwt-token-for-demo'
        });
    } else {
        res.status(401).json({
            success: false,
            message: 'Неверные учетные данные'
        });
    }
});

router.post('/logout', (req, res) => {
    res.json({
        success: true,
        message: 'Выход выполнен успешно'
    });
});

module.exports = router;
