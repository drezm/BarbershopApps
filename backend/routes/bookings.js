const express = require('express');
const { body, param, query: validateQuery } = require('express-validator');
const bookingController = require('../controllers/bookingController');
const { authenticateToken, optionalAuth } = require('../middlewares/auth');
const { handleValidationErrors } = require('../middlewares/validation');

const router = express.Router();

// Функция для нормализации времени
const normalizeTime = (timeString) => {
  if (!timeString) return timeString;
  
  // Если время в формате HH:MM:SS, обрезаем до HH:MM
  if (timeString.match(/^\d{2}:\d{2}:\d{2}$/)) {
    return timeString.substring(0, 5);
  }
  
  return timeString;
};

// Тестовый маршрут
router.get('/', (req, res) => {
  res.json({
    message: 'Bookings API is working!',
    timestamp: new Date().toISOString(),
    routes: {
      'GET /available-slots': 'Получить доступные слоты времени (требует master_id, date, service_id)',
      'GET /list': 'Получить все записи с фильтрацией',
      'GET /:id': 'Получить запись по ID',
      'POST /': 'Создать новую запись',
      'PATCH /:id/status': 'Обновить статус записи',
      'DELETE /:id': 'Отменить запись'
    },
    examples: {
      available_slots: '/api/bookings/available-slots?master_id=1&date=2025-09-12&service_id=1',
      list_bookings: '/api/bookings/list?status=confirmed&page=1&limit=10',
      get_booking: '/api/bookings/1',
      create_booking: 'POST /api/bookings с JSON данными'
    }
  });
});

// Получение доступных временных слотов
router.get('/available-slots', [
  validateQuery('master_id').isInt({ min: 1 }).withMessage('master_id должен быть положительным числом'),
  validateQuery('date').isDate().withMessage('date должна быть в формате YYYY-MM-DD'),
  validateQuery('service_id').isInt({ min: 1 }).withMessage('service_id должен быть положительным числом'),
  handleValidationErrors
], bookingController.getAvailableSlots);

// Получение всех записей с фильтрацией
router.get('/list', [
  validateQuery('page').optional().isInt({ min: 1 }).withMessage('page должна быть положительным числом'),
  validateQuery('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit должен быть от 1 до 100'),
  validateQuery('status').optional().isIn(['confirmed', 'completed', 'cancelled', 'no_show']).withMessage('Неверный статус'),
  validateQuery('date').optional().isDate().withMessage('date должна быть в формате YYYY-MM-DD'),
  validateQuery('date_from').optional().isDate().withMessage('date_from должна быть в формате YYYY-MM-DD'),
  validateQuery('date_to').optional().isDate().withMessage('date_to должна быть в формате YYYY-MM-DD'),
  validateQuery('master_id').optional().isInt({ min: 1 }).withMessage('master_id должен быть положительным числом'),
  validateQuery('client_id').optional().isInt({ min: 1 }).withMessage('client_id должен быть положительным числом'),
  handleValidationErrors
], bookingController.getAllBookings);

// Получение записи по ID
router.get('/:id', [
  param('id').isInt({ min: 1 }).withMessage('ID должен быть положительным числом'),
  handleValidationErrors
], bookingController.getBookingById);

// Создание новой записи
router.post('/', [
  body('master_id').isInt({ min: 1 }).withMessage('master_id обязателен и должен быть положительным числом'),
  body('service_id').isInt({ min: 1 }).withMessage('service_id обязателен и должен быть положительным числом'),
  body('booking_date').isDate().withMessage('booking_date обязательна и должна быть в формате YYYY-MM-DD'),
  
  // ИСПРАВЛЕННАЯ валидация времени - принимает HH:MM и HH:MM:SS
  body('booking_time')
    .customSanitizer(normalizeTime) // Нормализуем время
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('booking_time должно быть в формате HH:MM или HH:MM:SS'),
  
  // Валидация клиента - либо client_id, либо данные для создания
  body().custom((value) => {
    const { client_id, client_name, client_phone } = value;
    if (!client_id && (!client_name || !client_phone)) {
      throw new Error('Необходимо указать client_id или client_name и client_phone');
    }
    return true;
  }),
  
  body('client_id').optional().isInt({ min: 1 }).withMessage('client_id должен быть положительным числом'),
  body('client_name').optional().isLength({ min: 2, max: 100 }).withMessage('client_name должно быть от 2 до 100 символов'),
  body('client_phone').optional().matches(/^\+?[1-9]\d{1,14}$/).withMessage('Некорректный формат телефона'),
  body('client_email').optional().isEmail().withMessage('Некорректный email'),
  body('notes').optional().isLength({ max: 500 }).withMessage('notes не должны превышать 500 символов'),
  
  handleValidationErrors
], bookingController.createBooking);

// Обновление статуса записи
router.patch('/:id/status', [
  param('id').isInt({ min: 1 }).withMessage('ID должен быть положительным числом'),
  body('status').isIn(['confirmed', 'completed', 'cancelled', 'no_show']).withMessage('Неверный статус записи'),
  handleValidationErrors
], authenticateToken, bookingController.updateBookingStatus);

// Отмена записи
router.delete('/:id', [
  param('id').isInt({ min: 1 }).withMessage('ID должен быть положительным числом'),
  handleValidationErrors
], optionalAuth, bookingController.cancelBooking);

console.log('✅ Booking routes загружены');

module.exports = router;
