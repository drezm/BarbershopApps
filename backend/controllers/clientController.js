const { query } = require('../config/database');
const { validationResult } = require('express-validator');

class ClientController {
    // Получение всех клиентов
    async getAllClients(req, res) {
        try {
            const { page = 1, limit = 10, search = '' } = req.query;
            const offset = (page - 1) * limit;

            let queryText = `
                SELECT client_id, first_name, last_name, phone, email, 
                       date_of_birth, created_at, is_active
                FROM clients 
                WHERE is_active = true
            `;
            let queryParams = [];

            if (search) {
                queryText += ` AND (first_name ILIKE $1 OR last_name ILIKE $1 OR phone ILIKE $1)`;
                queryParams.push(`%${search}%`);
            }

            queryText += ` ORDER BY created_at DESC LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}`;
            queryParams.push(limit, offset);

            const result = await query(queryText, queryParams);

            // Подсчет общего количества
            let countQuery = 'SELECT COUNT(*) FROM clients WHERE is_active = true';
            let countParams = [];

            if (search) {
                countQuery += ` AND (first_name ILIKE $1 OR last_name ILIKE $1 OR phone ILIKE $1)`;
                countParams.push(`%${search}%`);
            }

            const countResult = await query(countQuery, countParams);
            const total = parseInt(countResult.rows[0].count);

            res.json({
                success: true,
                data: result.rows,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            });
        } catch (error) {
            console.error('Ошибка при получении клиентов:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении списка клиентов'
            });
        }
    }

    // Получение клиента по ID
    async getClientById(req, res) {
        try {
            const { id } = req.params;

            const result = await query(
                'SELECT * FROM clients WHERE client_id = $1 AND is_active = true',
                [id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Клиент не найден'
                });
            }

            res.json({
                success: true,
                data: result.rows[0]
            });
        } catch (error) {
            console.error('Ошибка при получении клиента:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении клиента'
            });
        }
    }

    // Создание нового клиента
    async createClient(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Ошибки валидации',
                    errors: errors.array()
                });
            }

            const { first_name, last_name, phone, email, date_of_birth } = req.body;

            // Проверка на существование клиента с таким телефоном
            const existingClient = await query(
                'SELECT client_id FROM clients WHERE phone = $1',
                [phone]
            );

            if (existingClient.rows.length > 0) {
                return res.status(409).json({
                    success: false,
                    message: 'Клиент с таким номером телефона уже существует'
                });
            }

            const result = await query(
                `INSERT INTO clients (first_name, last_name, phone, email, date_of_birth) 
                 VALUES ($1, $2, $3, $4, $5) 
                 RETURNING client_id, first_name, last_name, phone, email, date_of_birth, created_at`,
                [first_name, last_name, phone, email, date_of_birth]
            );

            res.status(201).json({
                success: true,
                message: 'Клиент успешно создан',
                data: result.rows[0]
            });
        } catch (error) {
            console.error('Ошибка при создании клиента:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при создании клиента'
            });
        }
    }

    // Обновление клиента
    async updateClient(req, res) {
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
            const { first_name, last_name, phone, email, date_of_birth } = req.body;

            const result = await query(
                `UPDATE clients 
                 SET first_name = $1, last_name = $2, phone = $3, email = $4, date_of_birth = $5, updated_at = CURRENT_TIMESTAMP
                 WHERE client_id = $6 AND is_active = true
                 RETURNING client_id, first_name, last_name, phone, email, date_of_birth, updated_at`,
                [first_name, last_name, phone, email, date_of_birth, id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Клиент не найден'
                });
            }

            res.json({
                success: true,
                message: 'Клиент успешно обновлен',
                data: result.rows[0]
            });
        } catch (error) {
            console.error('Ошибка при обновлении клиента:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при обновлении клиента'
            });
        }
    }

    // Удаление клиента (soft delete)
    async deleteClient(req, res) {
        try {
            const { id } = req.params;

            const result = await query(
                'UPDATE clients SET is_active = false WHERE client_id = $1 AND is_active = true RETURNING client_id',
                [id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Клиент не найден'
                });
            }

            res.json({
                success: true,
                message: 'Клиент успешно удален'
            });
        } catch (error) {
            console.error('Ошибка при удалении клиента:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при удалении клиента'
            });
        }
    }

    // Получение истории записей клиента
    async getClientBookings(req, res) {
        try {
            const { id } = req.params;

            const result = await query(
                `SELECT b.booking_id, b.booking_date, b.booking_time, b.end_time, 
                        b.status, b.total_price, b.notes,
                        m.first_name as master_first_name, m.last_name as master_last_name,
                        s.service_name, s.duration_minutes
                 FROM bookings b
                 JOIN masters m ON b.master_id = m.master_id
                 JOIN services s ON b.service_id = s.service_id
                 WHERE b.client_id = $1
                 ORDER BY b.booking_date DESC, b.booking_time DESC`,
                [id]
            );

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error) {
            console.error('Ошибка при получении записей клиента:', error);
            res.status(500).json({
                success: false,
                message: 'Ошибка при получении записей клиента'
            });
        }
    }
}

module.exports = new ClientController();
