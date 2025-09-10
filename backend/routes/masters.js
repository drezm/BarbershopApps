const express = require('express');
const { body, param } = require('express-validator');
const masterController = require('../controllers/masterController');

const router = express.Router();

// Валидация для создания/обновления мастера
const masterValidation = [
    body('first_name')
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('Имя должно содержать от 2 до 50 символов'),
    body('last_name')
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('Фамилия должна содержать от 2 до 50 символов'),
    body('phone')
        .matches(/^\+?[1-9]\d{1,14}$/)
        .withMessage('Некорректный формат телефона'),
    body('email')
        .isEmail()
        .withMessage('Некорректный email адрес'),
    body('specialization')
        .optional()
        .isLength({ max: 200 })
        .withMessage('Специализация не должна превышать 200 символов'),
    body('experience_years')
        .optional()
        .isInt({ min: 0, max: 50 })
        .withMessage('Опыт работы должен быть от 0 до 50 лет')
];

const idValidation = [
    param('id').isInt({ min: 1 }).withMessage('ID должен быть положительным числом')
];

const serviceIdValidation = [
    param('service_id').isInt({ min: 1 }).withMessage('ID услуги должен быть положительным числом')
];

// Маршруты
router.get('/', masterController.getAllMasters);
router.get('/service/:service_id', serviceIdValidation, masterController.getMastersByService);
router.get('/:id', idValidation, masterController.getMasterById);
router.get('/:id/schedule', idValidation, masterController.getMasterSchedule);
router.get('/:id/stats', idValidation, masterController.getMasterStats);
router.post('/', masterValidation, masterController.createMaster);
router.put('/:id', [...idValidation, ...masterValidation], masterController.updateMaster);
router.delete('/:id', idValidation, masterController.deleteMaster);

module.exports = router;
