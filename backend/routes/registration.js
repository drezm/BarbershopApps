const express = require('express');
const { body } = require('express-validator');
const registrationController = require('../controllers/registrationController');
const { handleValidationErrors, normalizePhoneE164 } = require('../middlewares/validation');

const router = express.Router();

// Тестовый GET для регистрации
router.get('/', (req, res) => {
  res.json({ 
    message: 'Registration API is working!', 
    timestamp: new Date().toISOString(),
    routes: {
      'POST /': 'Регистрация нового клиента'
    }
  });
});

// Валидация регистрации
const registerValidation = [
  body('first_name')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Имя должно быть от 2 до 50 символов'),
    
  body('last_name')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Фамилия должна быть от 2 до 50 символов'),
    
  body('phone')
    .customSanitizer(v => normalizePhoneE164(v, 'RU'))
    .matches(/^\+[1-9]\d{1,14}$/)
    .withMessage('Некорректный формат телефона'),
    
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Некорректный email'),
    
  body('password')
    .isLength({ min: 6 })
    .withMessage('Пароль должен быть не менее 6 символов'),
    
  body('date_of_birth')
    .optional()
    .isDate()
    .withMessage('Некорректная дата рождения'),
    
  handleValidationErrors
];

// Маршрут регистрации
router.post('/', registerValidation, registrationController.registerClient);

console.log('✅ Registration routes загружены');

module.exports = router;
