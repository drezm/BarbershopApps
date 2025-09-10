const { query } = require('../config/database');
const { validationResult } = require('express-validator');

class ServiceController {
    // Получение всех активных услуг
    async getAllServices(req, res) {
        try {
            const result = await query(
                `SELECT service_id, service_name, description, price, duration_minutes, is_active
                 FROM services 
                 WHERE is_active = true
                 ORDER BY service_name`,
                []
            );

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error) {
            console.error('Ошибка при получении услуг:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении списка услуг'
            });
        }
    }

    // Получение услуг конкретного мастера
    async getServicesByMaster(req, res) {
        try {
            const { master_id } = req.params;

            const result = await query(
                `SELECT s.service_id, s.service_name, s.description, s.price, s.duration_minutes
                 FROM services s
                 JOIN master_services ms ON s.service_id = ms.service_id
                 WHERE ms.master_id = $1 AND s.is_active = true
                 ORDER BY s.service_name`,
                [master_id]
            );

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error) {
            console.error('Ошибка при получении услуг мастера:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении услуг мастера'
            });
        }
    }

    // Получение услуги по ID
    async getServiceById(req, res) {
        try {
            const { id } = req.params;

            const result = await query(
                'SELECT * FROM services WHERE service_id = $1 AND is_active = true',
                [id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Услуга не найдена'
                });
            }

            res.json({
                success: true,
                data: result.rows[0]
            });
        } catch (error) {
            console.error('Ошибка при получении услуги:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении услуги'
            });
        }
    }

    // Создание новой услуги (для админки)
    async createService(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Ошибки валидации',
                    errors: errors.array()
                });
            }

            const { service_name, description, price, duration_minutes } = req.body;

            const result = await query(
                `INSERT INTO services (service_name, description, price, duration_minutes)
                 VALUES ($1, $2, $3, $4)
                 RETURNING service_id, service_name, description, price, duration_minutes, created_at`,
                [service_name, description, price, duration_minutes]
            );

            res.status(201).json({
                success: true,
                message: 'Услуга успешно создана',
                data: result.rows[0]
            });
        } catch (error) {
            console.error('Ошибка при создании услуги:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при создании услуги'
            });
        }
    }

    // Обновление услуги
    async updateService(req, res) {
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
            const { service_name, description, price, duration_minutes } = req.body;

            const result = await query(
                `UPDATE services 
                 SET service_name = $1, description = $2, price = $3, duration_minutes = $4, updated_at = CURRENT_TIMESTAMP
                 WHERE service_id = $5 AND is_active = true
                 RETURNING service_id, service_name, description, price, duration_minutes, updated_at`,
                [service_name, description, price, duration_minutes, id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Услуга не найдена'
                });
            }

            res.json({
                success: true,
                message: 'Услуга успешно обновлена',
                data: result.rows[0]
            });
        } catch (error) {
            console.error('Ошибка при обновлении услуги:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при обновлении услуги'
            });
        }
    }

    // Деактивация услуги
    async deleteService(req, res) {
        try {
            const { id } = req.params;

            const result = await query(
                'UPDATE services SET is_active = false WHERE service_id = $1 AND is_active = true RETURNING service_id',
                [id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Услуга не найдена'
                });
            }

            res.json({
                success: true,
                message: 'Услуга успешно деактивирована'
            });
        } catch (error) {
            console.error('Ошибка при деактивации услуги:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при деактивации услуги'
            });
        }
    }
}

module.exports = new ServiceController();
