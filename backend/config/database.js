const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'barbershop_booking',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 20, // максимальное количество соединений в пуле
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// Проверка подключения
pool.on('connect', () => {
    console.log('✅ Подключение к PostgreSQL установлено');
});

pool.on('error', (err) => {
    console.error('❌ Ошибка PostgreSQL:', err);
    process.exit(-1);
});

// Функция для тестирования подключения
const testConnection = async () => {
    try {
        const client = await pool.connect();
        const result = await client.query('SELECT NOW()');
        console.log('🗄️  База данных готова:', result.rows[0].now);
        client.release();
    } catch (error) {
        console.error('❌ Ошибка подключения к базе данных:', error.message);
        throw error;
    }
};

// Универсальная функция для выполнения запросов
const query = async (text, params) => {
    const start = Date.now();
    try {
        const result = await pool.query(text, params);
        const duration = Date.now() - start;
        console.log('Выполнен запрос', { text, duration, rows: result.rowCount });
        return result;
    } catch (error) {
        console.error('Ошибка запроса к БД:', { text, error: error.message });
        throw error;
    }
};

// Функция для получения клиента из пула
const getClient = async () => {
    return await pool.connect();
};

module.exports = {
    pool,
    query,
    getClient,
    testConnection
};
