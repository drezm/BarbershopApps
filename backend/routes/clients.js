const express = require('express');
const { body, param } = require('express-validator');
const clientController = require('../controllers/clientController');

const router = express.Router();

// Валидация для создания/обновления клиента
const clientValidation = [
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
        .optional()
        .isEmail()
        .withMessage('Некорректный email адрес'),
    body('date_of_birth')
        .optional()
        .isDate()
        .withMessage('Некорректная дата рождения')
];

const idValidation = [
    param('id').isInt({ min: 1 }).withMessage('ID должен быть положительным числом')
];

// Маршруты
router.get('/', clientController.getAllClients);
router.get('/:id', idValidation, clientController.getClientById);
router.get('/:id/bookings', idValidation, clientController.getClientBookings);
router.post('/', clientValidation, clientController.createClient);
router.put('/:id', [...idValidation, ...clientValidation], clientController.updateClient);
router.delete('/:id', idValidation, clientController.deleteClient);

module.exports = router;
