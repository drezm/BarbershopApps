const express = require('express');
const { body, param } = require('express-validator');
const serviceController = require('../controllers/serviceController');

const router = express.Router();

// Валидация для создания/обновления услуги
const serviceValidation = [
    body('service_name')
        .trim()
        .isLength({ min: 3, max: 100 })
        .withMessage('Название услуги должно содержать от 3 до 100 символов'),
    body('description')
        .optional()
        .isLength({ max: 1000 })
        .withMessage('Описание не должно превышать 1000 символов'),
    body('price')
        .isNumeric({ min: 0 })
        .withMessage('Цена должна быть положительным числом'),
    body('duration_minutes')
        .isInt({ min: 5, max: 480 })
        .withMessage('Длительность должна быть от 5 до 480 минут')
];

const idValidation = [
    param('id').isInt({ min: 1 }).withMessage('ID должен быть положительным числом')
];

const masterIdValidation = [
    param('master_id').isInt({ min: 1 }).withMessage('ID мастера должен быть положительным числом')
];

// Маршруты
router.get('/', serviceController.getAllServices);
router.get('/master/:master_id', masterIdValidation, serviceController.getServicesByMaster);
router.get('/:id', idValidation, serviceController.getServiceById);
router.post('/', serviceValidation, serviceController.createService);
router.put('/:id', [...idValidation, ...serviceValidation], serviceController.updateService);
router.delete('/:id', idValidation, serviceController.deleteService);

module.exports = router;
