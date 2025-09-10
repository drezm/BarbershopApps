const express = require('express');
const { body, param, query } = require('express-validator');
const bookingController = require('../controllers/bookingController');

const router = express.Router();

// Валидация для создания записи
const bookingValidation = [
    body('client_id')
        .isInt({ min: 1 })
        .withMessage('ID клиента должен быть положительным числом'),
    body('master_id')
        .isInt({ min: 1 })
        .withMessage('ID мастера должен быть положительным числом'),
    body('service_id')
        .isInt({ min: 1 })
        .withMessage('ID услуги должен быть положительным числом'),
    body('booking_date')
        .isDate()
        .withMessage('Некорректная дата записи'),
    body('booking_time')
        .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('Некорректное время записи (формат HH:MM)'),
    body('notes')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Примечания не должны превышать 500 символов')
];

const idValidation = [
    param('id').isInt({ min: 1 }).withMessage('ID должен быть положительным числом')
];

const statusValidation = [
    body('status')
        .isIn(['confirmed', 'completed', 'cancelled', 'no_show'])
        .withMessage('Недопустимый статус записи')
];

router.get('/', bookingController.getAllBookings.bind(bookingController));

router.get('/available-slots', [
  query('master_id').isInt({ min: 1 }).withMessage('ID мастера обязателен'),
  query('date').isDate().withMessage('Дата обязательна'),
  query('service_id').isInt({ min: 1 }).withMessage('ID услуги обязателен')
], bookingController.getAvailableSlots.bind(bookingController));

router.get('/:id', idValidation, bookingController.getBookingById.bind(bookingController));
router.post('/', bookingValidation, bookingController.createBooking.bind(bookingController));
router.put('/:id/status', [...idValidation, ...statusValidation], bookingController.updateBookingStatus.bind(bookingController));
router.delete('/:id', idValidation, bookingController.cancelBooking.bind(bookingController));

module.exports = router;
