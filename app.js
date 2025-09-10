const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

// Импорт роутов
const authRoutes = require('./backend/routes/auth');
const clientRoutes = require('./backend/routes/clients');
const bookingRoutes = require('./backend/routes/bookings');
const serviceRoutes = require('./backend/routes/services');
const masterRoutes = require('./backend/routes/masters');

const app = express();

// Middleware безопасности
app.use(helmet());
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true
}));

// Ограничение запросов
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 минут
    max: 100, // максимум 100 запросов с одного IP за 15 минут
    message: 'Слишком много запросов с этого IP, попробуйте позже'
});
app.use('/api/', limiter);

// Логирование
app.use(morgan('combined'));

// Парсинг JSON
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Статические файлы

// 1) Публикуем фронтенд под префиксом /frontend
app.use('/frontend', express.static(path.join(__dirname, 'frontend')));

// (опционально) также корневое монтирование, если где-то используются пути без префикса
app.use(express.static(path.join(__dirname, 'frontend')));



// API роуты
app.use('/api/auth', authRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/masters', masterRoutes);

// Главная страница
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Обработка 404
app.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'Страница не найдена'
    });
});

// Глобальная обработка ошибок
app.use((err, req, res, next) => {
    console.error(err.stack);

    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Внутренняя ошибка сервера',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`🚀 Сервер запущен на порту ${PORT}`);
    console.log(`📱 Веб-интерфейс: http://localhost:${PORT}`);
    console.log(`🔧 API: http://localhost:${PORT}/api`);
});

module.exports = app;
