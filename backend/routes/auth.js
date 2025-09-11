const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticateToken } = require('../middlewares/auth');
const { handleValidationErrors, normalizePhoneE164 } = require('../middlewares/validation');

const router = express.Router();

// Тестовый GET маршрут
router.get('/', (req, res) => {
  res.json({ 
    message: 'Auth API is working!', 
    timestamp: new Date().toISOString(),
    routes: {
      'POST /login': 'Вход в систему',
      'POST /register': 'Регистрация клиента', 
      'POST /logout': 'Выход',
      'POST /refresh': 'Обновление токена',
      'GET /profile': 'Профиль пользователя (требует токен)'
    }
  });
});

// Валидация регистрации клиента
const registerValidation = [
  body('first_name').trim().isLength({ min: 2, max: 50 }).withMessage('Имя должно быть от 2 до 50 символов'),
  body('last_name').trim().isLength({ min: 2, max: 50 }).withMessage('Фамилия должна быть от 2 до 50 символов'),
  body('phone')
    .customSanitizer(v => normalizePhoneE164(v, 'RU'))
    .matches(/^\+[1-9]\d{1,14}$/)
    .withMessage('Некорректный формат телефона'),
  body('email').isEmail().normalizeEmail().withMessage('Некорректный email'),
  body('password').isLength({ min: 6 }).withMessage('Пароль должен быть не менее 6 символов'),
  body('date_of_birth').optional().isDate().withMessage('Некорректная дата рождения'),
  handleValidationErrors
];

// Валидация входа
const loginValidation = [
  body('login').notEmpty().withMessage('Email или телефон обязательны'),
  body('password').notEmpty().withMessage('Пароль обязателен'),
  body('userType').optional().isIn(['client', 'master']).withMessage('Неверный тип пользователя'),
  handleValidationErrors
];

// Маршруты
router.post('/register', registerValidation, authController.registerClient);
router.post('/login', loginValidation, authController.login);
router.post('/refresh', authController.refreshToken);
router.post('/logout', authController.logout);
router.get('/profile', authenticateToken, authController.getProfile);

console.log('✅ Auth routes загружены');

module.exports = router;
