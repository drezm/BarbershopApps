const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const app = express();

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "script-src": ["'self'", "'unsafe-inline'"],
      "script-src-attr": ["'unsafe-inline'"]
    }
  }
}));

app.use(cors({ 
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000', 
  credentials: true 
}));

app.use(rateLimit({ 
  windowMs: 15 * 60 * 1000, 
  max: 100 
}));

app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Статические файлы
app.use('/frontend', express.static(path.join(__dirname, 'frontend')));

// Импорт маршрутов
let authRoutes, registrationRoutes, clientRoutes, bookingRoutes, serviceRoutes, masterRoutes;

try {
  authRoutes = require('./backend/routes/auth');
  console.log('✅ Auth routes импортированы');
} catch (error) {
  console.error('❌ Ошибка импорта auth routes:', error.message);
}

try {
  registrationRoutes = require('./backend/routes/registration');
  console.log('✅ Registration routes импортированы');
} catch (error) {
  console.error('❌ Ошибка импорта registration routes:', error.message);
}

try {
  clientRoutes = require('./backend/routes/clients');
  console.log('✅ Client routes импортированы');
} catch (error) {
  console.error('❌ Ошибка импорта client routes:', error.message);
}

try {
  bookingRoutes = require('./backend/routes/bookings');
  console.log('✅ Booking routes импортированы');
} catch (error) {
  console.error('❌ Ошибка импорта booking routes:', error.message);
}

try {
  serviceRoutes = require('./backend/routes/services');
  console.log('✅ Service routes импортированы');
} catch (error) {
  console.error('❌ Ошибка импорта service routes:', error.message);
}

try {
  masterRoutes = require('./backend/routes/masters');
  console.log('✅ Master routes импортированы');
} catch (error) {
  console.error('❌ Ошибка импорта master routes:', error.message);
}

// Корневой API маршрут
app.get('/api', (req, res) => {
  res.json({ 
    ok: true, 
    name: 'Barbershop API', 
    version: '1.0',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: authRoutes ? '/api/auth' : 'НЕ ПОДКЛЮЧЕН',
      registration: registrationRoutes ? '/api/register' : 'НЕ ПОДКЛЮЧЕН',
      clients: clientRoutes ? '/api/clients' : 'НЕ ПОДКЛЮЧЕН',
      bookings: bookingRoutes ? '/api/bookings' : 'НЕ ПОДКЛЮЧЕН',
      services: serviceRoutes ? '/api/services' : 'НЕ ПОДКЛЮЧЕН',
      masters: masterRoutes ? '/api/masters' : 'НЕ ПОДКЛЮЧЕН'
    }
  });
});

// Подключение маршрутов
if (authRoutes) {
  app.use('/api/auth', authRoutes);
  console.log('✅ Auth routes подключены к /api/auth');
}

if (registrationRoutes) {
  app.use('/api/register', registrationRoutes);
  console.log('✅ Registration routes подключены к /api/register');
}

if (clientRoutes) {
  app.use('/api/clients', clientRoutes);
  console.log('✅ Client routes подключены');
}

if (bookingRoutes) {
  app.use('/api/bookings', bookingRoutes);
  console.log('✅ Booking routes подключены');
}

if (serviceRoutes) {
  app.use('/api/services', serviceRoutes);
  console.log('✅ Service routes подключены');
}

if (masterRoutes) {
  app.use('/api/masters', masterRoutes);
  console.log('✅ Master routes подключены');
}

// Главная страница
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// 404 обработчик
app.use((req, res) => {
  console.log(`❌ 404 - Route not found: ${req.method} ${req.path}`);
  res.status(404).json({ 
    success: false, 
    message: 'Route not found',
    path: req.path,
    method: req.method,
    availableRoutes: {
      'GET /api': 'Информация об API',
      'GET /api/auth': 'Авторизация',
      'POST /api/auth/login': 'Вход',
      'GET /api/register': 'Регистрация',
      'POST /api/register': 'Зарегистрировать клиента'
    }
  });
});

// Обработчик ошибок
app.use((error, req, res, next) => {
  console.error('💥 Server Error:', error);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('\n🚀 ===============================================');
  console.log(`🚀 Сервер запущен на порту ${PORT}`);
  console.log(`📱 Веб-интерфейс: http://localhost:${PORT}`);
  console.log(`🔧 API: http://localhost:${PORT}/api`);
  console.log(`🔐 Авторизация: http://localhost:${PORT}/api/auth`);
  console.log(`📝 Регистрация: http://localhost:${PORT}/api/register`);
  console.log('🚀 ===============================================\n');
});
