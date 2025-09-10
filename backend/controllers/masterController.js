const { query } = require('../config/database');
const { validationResult } = require('express-validator');

class MasterController {
    // Получение всех доступных мастеров
    async getAllMasters(req, res) {
        try {
            const result = await query(
                `SELECT master_id, first_name, last_name, phone, email, 
                        specialization, experience_years, rating, is_available
                 FROM masters 
                 WHERE is_available = true
                 ORDER BY rating DESC, first_name`,
                []
            );

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error) {
            console.error('Ошибка при получении мастеров:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении списка мастеров'
            });
        }
    }

    // Получение мастера по ID с его услугами
    async getMasterById(req, res) {
        try {
            const { id } = req.params;

            const masterResult = await query(
                'SELECT * FROM masters WHERE master_id = $1 AND is_available = true',
                [id]
            );

            if (masterResult.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Мастер не найден'
                });
            }

            // Получаем услуги мастера
            const servicesResult = await query(
                `SELECT s.service_id, s.service_name, s.description, s.price, s.duration_minutes
                 FROM services s
                 JOIN master_services ms ON s.service_id = ms.service_id
                 WHERE ms.master_id = $1 AND s.is_active = true
                 ORDER BY s.service_name`,
                [id]
            );

            const master = masterResult.rows[0];
            master.services = servicesResult.rows;

            res.json({
                success: true,
                data: master
            });
        } catch (error) {
            console.error('Ошибка при получении мастера:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении мастера'
            });
        }
    }

    // Получение мастеров, которые оказывают определенную услугу
    async getMastersByService(req, res) {
        try {
            const { service_id } = req.params;

            const result = await query(
                `SELECT m.master_id, m.first_name, m.last_name, m.specialization, 
                        m.experience_years, m.rating
                 FROM masters m
                 JOIN master_services ms ON m.master_id = ms.master_id
                 WHERE ms.service_id = $1 AND m.is_available = true
                 ORDER BY m.rating DESC, m.first_name`,
                [service_id]
            );

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error) {
            console.error('Ошибка при получении мастеров по услуге:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении мастеров по услуге'
            });
        }
    }

    // Получение расписания мастера
    async getMasterSchedule(req, res) {
        try {
            const { id } = req.params;
            const { date_from, date_to } = req.query;

            let queryText = `
                SELECT work_date, start_time, end_time, is_available
                FROM master_schedule 
                WHERE master_id = $1
            `;
            let queryParams = [id];

            if (date_from) {
                queryText += ` AND work_date >= $2`;
                queryParams.push(date_from);

                if (date_to) {
                    queryText += ` AND work_date <= $3`;
                    queryParams.push(date_to);
                }
            }

            queryText += ` ORDER BY work_date, start_time`;

            const result = await query(queryText, queryParams);

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error) {
            console.error('Ошибка при получении расписания мастера:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении расписания мастера'
            });
        }
    }

    // Создание нового мастера (для админки)
    async createMaster(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Ошибки валидации',
                    errors: errors.array()
                });
            }

            const { 
                first_name, 
                last_name, 
                phone, 
                email, 
                specialization, 
                experience_years 
            } = req.body;

            const result = await query(
                `INSERT INTO masters (first_name, last_name, phone, email, specialization, experience_years)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING master_id, first_name, last_name, phone, email, specialization, experience_years, created_at`,
                [first_name, last_name, phone, email, specialization, experience_years]
            );

            res.status(201).json({
                success: true,
                message: 'Мастер успешно создан',
                data: result.rows[0]
            });
        } catch (error) {
            console.error('Ошибка при создании мастера:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при создании мастера'
            });
        }
    }

    // Обновление информации о мастере
    async updateMaster(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Ошибки валидации',
                    errors: errors.array()
                });
            }

            const { id } = req.params;
            const { 
                first_name, 
                last_name, 
                phone, 
                email, 
                specialization, 
                experience_years 
            } = req.body;

            const result = await query(
                `UPDATE masters 
                 SET first_name = $1, last_name = $2, phone = $3, email = $4, 
                     specialization = $5, experience_years = $6, updated_at = CURRENT_TIMESTAMP
                 WHERE master_id = $7 AND is_available = true
                 RETURNING master_id, first_name, last_name, phone, email, specialization, experience_years, updated_at`,
                [first_name, last_name, phone, email, specialization, experience_years, id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Мастер не найден'
                });
            }

            res.json({
                success: true,
                message: 'Информация о мастере успешно обновлена',
                data: result.rows[0]
            });
        } catch (error) {
            console.error('Ошибка при обновлении мастера:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при обновлении мастера'
            });
        }
    }

    // Деактивация мастера
    async deleteMaster(req, res) {
        try {
            const { id } = req.params;

            const result = await query(
                'UPDATE masters SET is_available = false WHERE master_id = $1 AND is_available = true RETURNING master_id',
                [id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Мастер не найден'
                });
            }

            res.json({
                success: true,
                message: 'Мастер успешно деактивирован'
            });
        } catch (error) {
            console.error('Ошибка при деактивации мастера:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при деактивации мастера'
            });
        }
    }

    // Получение статистики мастера
    async getMasterStats(req, res) {
        try {
            const { id } = req.params;

            const statsResult = await query(
                `SELECT 
                    COUNT(*) as total_bookings,
                    COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_bookings,
                    COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_bookings,
                    ROUND(AVG(CASE WHEN status = 'completed' THEN total_price END), 2) as avg_service_price,
                    SUM(CASE WHEN status = 'completed' THEN total_price ELSE 0 END) as total_revenue
                 FROM bookings 
                 WHERE master_id = $1 AND booking_date >= CURRENT_DATE - INTERVAL '30 days'`,
                [id]
            );

            const ratingResult = await query(
                `SELECT 
                    ROUND(AVG(r.rating), 1) as avg_rating,
                    COUNT(r.rating) as total_reviews
                 FROM reviews r
                 JOIN bookings b ON r.booking_id = b.booking_id
                 WHERE b.master_id = $1`,
                [id]
            );

            const stats = {
                ...statsResult.rows[0],
                ...ratingResult.rows[0]
            };

            res.json({
                success: true,
                data: stats
            });
        } catch (error) {
            console.error('Ошибка при получении статистики мастера:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении статистики мастера'
            });
        }
    }
}

module.exports = new MasterController();
