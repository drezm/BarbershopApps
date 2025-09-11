const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-change-in-production';

// Генерация токенов
const generateTokens = (user, userType) => {
  const payload = {
    id: userType === 'client' ? user.client_id : user.master_id,
    email: user.email,
    role: user.role,
    userType,
    phone: user.phone
  };

  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ ...payload, tokenType: 'refresh' }, JWT_REFRESH_SECRET, { expiresIn: '7d' });
  
  return { accessToken, refreshToken };
};

// Простое сохранение пароля (БЕЗ хеширования)
const savePassword = (password) => {
  return password; // Просто возвращаем пароль как есть
};

// Простая проверка пароля (БЕЗ bcrypt) с ДЕТАЛЬНОЙ отладкой
const comparePassword = (password, storedPassword) => {
  console.log('🔍 COMPARE DEBUG: ==================');
  console.log('🔍 COMPARE: Входящий пароль (password):', JSON.stringify(password));
  console.log('🔍 COMPARE: Тип входящего:', typeof password);
  console.log('🔍 COMPARE: Длина входящего:', password ? password.length : 'NULL');
  
  console.log('🔍 COMPARE: Сохраненный пароль (storedPassword):', JSON.stringify(storedPassword));
  console.log('🔍 COMPARE: Тип сохраненного:', typeof storedPassword);
  console.log('🔍 COMPARE: Длина сохраненного:', storedPassword ? storedPassword.length : 'NULL');
  
  // Детальное сравнение по символам
  if (password && storedPassword) {
    console.log('🔍 COMPARE: Сравнение по символам:');
    const minLength = Math.min(password.length, storedPassword.length);
    for (let i = 0; i < Math.max(password.length, storedPassword.length); i++) {
      const char1 = password[i] || 'undefined';
      const char2 = storedPassword[i] || 'undefined';
      const code1 = password[i] ? password[i].charCodeAt(0) : 'undefined';
      const code2 = storedPassword[i] ? storedPassword[i].charCodeAt(0) : 'undefined';
      
      if (char1 !== char2) {
        console.log(`🔍 COMPARE: Различие на позиции ${i}: "${char1}" (${code1}) vs "${char2}" (${code2})`);
      }
    }
  }
  
  // Пробуем разные способы сравнения
  const result1 = password === storedPassword;
  const result2 = String(password) === String(storedPassword);
  const result3 = password?.toString() === storedPassword?.toString();
  const result4 = password?.trim() === storedPassword?.trim();
  
  console.log('🔍 COMPARE: password === storedPassword:', result1);
  console.log('🔍 COMPARE: String(password) === String(storedPassword):', result2);
  console.log('🔍 COMPARE: toString() сравнение:', result3);
  console.log('🔍 COMPARE: trim() сравнение:', result4);
  console.log('🔍 COMPARE DEBUG: ==================');
  
  // Возвращаем результат с trim (убираем пробелы)
  return String(password).trim() === String(storedPassword).trim();
};

// Middleware проверки токена
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'Токен доступа отсутствует' 
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Проверяем, существует ли пользователь
    const tableName = decoded.userType === 'client' ? 'clients' : 'masters';
    const idField = decoded.userType === 'client' ? 'client_id' : 'master_id';
    
    // Проверяем наличие is_active
    let activeCondition = '';
    if (decoded.userType === 'master') {
      const columnCheck = await query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_schema = 'barbershop' 
        AND table_name = 'masters' 
        AND column_name = 'is_active'
      `);
      activeCondition = columnCheck.rows.length > 0 ? 'AND is_active = true' : 'AND is_available = true';
    } else {
      activeCondition = 'AND is_active = true';
    }
    
    const result = await query(
      `SELECT * FROM barbershop.${tableName} WHERE ${idField} = $1 ${activeCondition}`,
      [decoded.id]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ 
        success: false, 
        message: 'Пользователь не найден или деактивирован' 
      });
    }

    req.user = { ...decoded, userData: result.rows[0] };
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        success: false, 
        message: 'Токен истек', 
        code: 'TOKEN_EXPIRED' 
      });
    }
    return res.status(403).json({ 
      success: false, 
      message: 'Недействительный токен' 
    });
  }
};

// Middleware проверки ролей
const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Необходима аутентификация' 
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: 'Недостаточно прав доступа' 
      });
    }

    next();
  };
};

// Опциональная аутентификация
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      const decoded = jwt.verify(token, JWT_SECRET);
      const tableName = decoded.userType === 'client' ? 'clients' : 'masters';
      const idField = decoded.userType === 'client' ? 'client_id' : 'master_id';
      
      // Проверяем наличие is_active
      let activeCondition = '';
      if (decoded.userType === 'master') {
        const columnCheck = await query(`
          SELECT column_name 
          FROM information_schema.columns 
          WHERE table_schema = 'barbershop' 
          AND table_name = 'masters' 
          AND column_name = 'is_active'
        `);
        activeCondition = columnCheck.rows.length > 0 ? 'AND is_active = true' : 'AND is_available = true';
      } else {
        activeCondition = 'AND is_active = true';
      }
      
      const result = await query(
        `SELECT * FROM barbershop.${tableName} WHERE ${idField} = $1 ${activeCondition}`,
        [decoded.id]
      );

      if (result.rows.length > 0) {
        req.user = { ...decoded, userData: result.rows[0] };
      }
    }
    next();
  } catch (error) {
    next();
  }
};

module.exports = {
  generateTokens,
  savePassword,
  comparePassword,
  authenticateToken,
  requireRole,
  optionalAuth,
  JWT_SECRET,
  JWT_REFRESH_SECRET
};
