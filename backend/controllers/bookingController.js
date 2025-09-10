const { query, getClient } = require('../config/database');
const { validationResult } = require('express-validator');

class BookingController {
    // Получение всех записей с фильтрацией
    async getAllBookings(req, res) {
        try {
            const { 
                page = 1, 
                limit = 10, 
                status = '', 
                date_from = '', 
                date_to = '', 
                master_id = '' 
            } = req.query;

            const offset = (page - 1) * limit;

            let queryText = `
                SELECT b.booking_id, b.booking_date, b.booking_time, b.end_time, 
                       b.status, b.total_price, b.notes,
                       c.first_name as client_first_name, c.last_name as client_last_name, 
                       c.phone as client_phone,
                       m.first_name as master_first_name, m.last_name as master_last_name,
                       s.service_name, s.duration_minutes
                FROM bookings b
                JOIN clients c ON b.client_id = c.client_id
                JOIN masters m ON b.master_id = m.master_id
                JOIN services s ON b.service_id = s.service_id
                WHERE 1=1
            `;
            let queryParams = [];
            let paramCount = 0;

            if (status) {
                paramCount++;
                queryText += ` AND b.status = $${paramCount}`;
                queryParams.push(status);
            }

            if (date_from) {
                paramCount++;
                queryText += ` AND b.booking_date >= $${paramCount}`;
                queryParams.push(date_from);
            }

            if (date_to) {
                paramCount++;
                queryText += ` AND b.booking_date <= $${paramCount}`;
                queryParams.push(date_to);
            }

            if (master_id) {
                paramCount++;
                queryText += ` AND b.master_id = $${paramCount}`;
                queryParams.push(master_id);
            }

            queryText += ` ORDER BY b.booking_date DESC, b.booking_time DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
            queryParams.push(limit, offset);

            const result = await query(queryText, queryParams);

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error) {
            console.error('Ошибка при получении записей:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении списка записей'
            });
        }
    }

    // Получение доступных слотов для записи
    async getAvailableSlots(req, res) {
        try {
            const { master_id, date, service_id } = req.query;

            if (!master_id || !date || !service_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Необходимо указать master_id, date и service_id'
                });
            }

            // Получаем длительность услуги
            const serviceResult = await query(
                'SELECT duration_minutes FROM services WHERE service_id = $1',
                [service_id]
            );

            if (serviceResult.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Услуга не найдена'
                });
            }

            const serviceDuration = serviceResult.rows[0].duration_minutes;

            // Получаем расписание мастера на указанную дату
            const scheduleResult = await query(
                `SELECT start_time, end_time 
                 FROM master_schedule 
                 WHERE master_id = $1 AND work_date = $2 AND is_available = true`,
                [master_id, date]
            );

            if (scheduleResult.rows.length === 0) {
                return res.json({
                    success: true,
                    data: [],
                    message: 'Мастер не работает в указанную дату'
                });
            }

            const { start_time, end_time } = scheduleResult.rows[0];

            // Получаем уже занятые слоты
            const bookedSlotsResult = await query(
                `SELECT booking_time, end_time 
                 FROM bookings 
                 WHERE master_id = $1 AND booking_date = $2 AND status != 'cancelled'`,
                [master_id, date]
            );

            const bookedSlots = bookedSlotsResult.rows;

            // Генерируем доступные слоты
            const availableSlots = this.generateAvailableSlots(
                start_time, 
                end_time, 
                serviceDuration, 
                bookedSlots
            );

            res.json({
                success: true,
                data: availableSlots
            });
        } catch (error) {
            console.error('Ошибка при получении доступных слотов:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении доступных слотов'
            });
        }
    }

    // Вспомогательная функция для генерации доступных слотов
    generateAvailableSlots(startTime, endTime, serviceDuration, bookedSlots) {
        const slots = [];
        const slotInterval = 15; // Интервал между слотами в минутах

        const start = this.timeToMinutes(startTime);
        const end = this.timeToMinutes(endTime);

        for (let time = start; time + serviceDuration <= end; time += slotInterval) {
            const slotStart = this.minutesToTime(time);
            const slotEnd = this.minutesToTime(time + serviceDuration);

            // Проверяем, не занят ли слот
            const isBooked = bookedSlots.some(slot => {
                const bookedStart = this.timeToMinutes(slot.booking_time);
                const bookedEnd = this.timeToMinutes(slot.end_time);
                return (time < bookedEnd && time + serviceDuration > bookedStart);
            });

            if (!isBooked) {
                slots.push({
                    start_time: slotStart,
                    end_time: slotEnd
                });
            }
        }

        return slots;
    }

    // Преобразование времени в минуты
    timeToMinutes(time) {
        const [hours, minutes] = time.split(':').map(Number);
        return hours * 60 + minutes;
    }

    // Преобразование минут во время
    minutesToTime(minutes) {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
    }

    // Создание новой записи
    async createBooking(req, res) {
        const client = await getClient();

        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Ошибки валидации',
                    errors: errors.array()
                });
            }

            await client.query('BEGIN');

            const { client_id, master_id, service_id, booking_date, booking_time, notes } = req.body;

            // Проверяем доступность слота
            const conflictCheck = await client.query(
                `SELECT booking_id FROM bookings 
                 WHERE master_id = $1 AND booking_date = $2 AND booking_time = $3 AND status != 'cancelled'`,
                [master_id, booking_date, booking_time]
            );

            if (conflictCheck.rows.length > 0) {
                await client.query('ROLLBACK');
                return res.status(409).json({
                    success: false,
                    message: 'Выбранное время уже занято'
                });
            }

            // Получаем информацию об услуге
            const serviceResult = await client.query(
                'SELECT price, duration_minutes FROM services WHERE service_id = $1',
                [service_id]
            );

            if (serviceResult.rows.length === 0) {
                await client.query('ROLLBACK');
                return res.status(404).json({
                    success: false,
                    message: 'Услуга не найдена'
                });
            }

            const { price, duration_minutes } = serviceResult.rows[0];

            // Вычисляем время окончания
            const endTime = this.minutesToTime(
                this.timeToMinutes(booking_time) + duration_minutes
            );

            // Создаем запись
            const bookingResult = await client.query(
                `INSERT INTO bookings (client_id, master_id, service_id, booking_date, booking_time, end_time, total_price, notes)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                 RETURNING booking_id, booking_date, booking_time, end_time, total_price, status`,
                [client_id, master_id, service_id, booking_date, booking_time, endTime, price, notes]
            );

            await client.query('COMMIT');

            res.status(201).json({
                success: true,
                message: 'Запись успешно создана',
                data: bookingResult.rows[0]
            });

        } catch (error) {
            await client.query('ROLLBACK');
            console.error('Ошибка при создании записи:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при создании записи'
            });
        } finally {
            client.release();
        }
    }

    // Обновление статуса записи
    async updateBookingStatus(req, res) {
        try {
            const { id } = req.params;
            const { status } = req.body;

            const validStatuses = ['confirmed', 'completed', 'cancelled', 'no_show'];
            if (!validStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'Недопустимый статус записи'
                });
            }

            const result = await query(
                `UPDATE bookings 
                 SET status = $1, updated_at = CURRENT_TIMESTAMP
                 WHERE booking_id = $2
                 RETURNING booking_id, status, updated_at`,
                [status, id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Запись не найдена'
                });
            }

            res.json({
                success: true,
                message: 'Статус записи успешно обновлен',
                data: result.rows[0]
            });
        } catch (error) {
            console.error('Ошибка при обновлении статуса записи:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при обновлении статуса записи'
            });
        }
    }

    // Получение записи по ID
    async getBookingById(req, res) {
        try {
            const { id } = req.params;

            const result = await query(
                `SELECT b.*, 
                        c.first_name as client_first_name, c.last_name as client_last_name, c.phone as client_phone,
                        m.first_name as master_first_name, m.last_name as master_last_name,
                        s.service_name, s.duration_minutes
                 FROM bookings b
                 JOIN clients c ON b.client_id = c.client_id
                 JOIN masters m ON b.master_id = m.master_id
                 JOIN services s ON b.service_id = s.service_id
                 WHERE b.booking_id = $1`,
                [id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Запись не найдена'
                });
            }

            res.json({
                success: true,
                data: result.rows[0]
            });
        } catch (error) {
            console.error('Ошибка при получении записи:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении записи'
            });
        }
    }

    // Отмена записи
    async cancelBooking(req, res) {
        try {
            const { id } = req.params;

            const result = await query(
                `UPDATE bookings 
                 SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
                 WHERE booking_id = $1 AND status = 'confirmed'
                 RETURNING booking_id`,
                [id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Запись не найдена или уже отменена'
                });
            }

            res.json({
                success: true,
                message: 'Запись успешно отменена'
            });
        } catch (error) {
            console.error('Ошибка при отмене записи:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при отмене записи'
            });
        }
    }
}

module.exports = new BookingController();
