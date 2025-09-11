const { query } = require('../config/database');
const { 
  generateTokens, 
  savePassword, 
  comparePassword,
  JWT_REFRESH_SECRET
} = require('../middlewares/auth');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

class AuthController {
  // Вспомогательный метод для сохранения refresh token (ПЕРЕМЕЩЕН В НАЧАЛО)
  async saveRefreshToken(userId, userType, refreshToken) {
    try {
      console.log('💾 SAVE TOKEN: Сохранение refresh token для пользователя:', userId);
      
      const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 дней

      await query(
        `INSERT INTO barbershop.refresh_tokens (user_id, user_type, token_hash, expires_at)
         VALUES ($1, $2, $3, $4)`,
        [userId, userType, tokenHash, expiresAt]
      );
      
      console.log('💾 SAVE TOKEN: Refresh token сохранен');
    } catch (error) {
      console.error('🔴 SAVE TOKEN ERROR:', error);
      throw error;
    }
  }

  // Регистрация клиента
  async registerClient(req, res) {
    try {
      console.log('🔵 REGISTER: Начало регистрации клиента');
      const { first_name, last_name, phone, email, password, date_of_birth } = req.body;

      console.log('🔵 REGISTER: Входные данные:', {
        first_name,
        last_name,
        phone,
        email,
        hasPassword: !!password,
        date_of_birth
      });

      // Проверяем, существует ли пользователь
      const existingClient = await query(
        'SELECT client_id, email, phone FROM barbershop.clients WHERE email = $1 OR phone = $2',
        [email, phone]
      );

      console.log('🔵 REGISTER: Проверка существующих клиентов:', existingClient.rows.length);

      if (existingClient.rows.length > 0) {
        const existing = existingClient.rows[0];
        console.log('🔵 REGISTER: Найден существующий клиент:', existing);
        
        if (existing.email === email && existing.phone === phone) {
          return res.status(400).json({
            success: false,
            message: 'Пользователь с таким email и телефоном уже зарегистрирован'
          });
        } else if (existing.email === email) {
          return res.status(400).json({
            success: false,
            message: 'Пользователь с таким email уже зарегистрирован'
          });
        } else {
          return res.status(400).json({
            success: false,
            message: 'Пользователь с таким телефоном уже зарегистрирован'
          });
        }
      }

      console.log('🔵 REGISTER: Сохранение пароля (без хеширования)...');
      const plainPassword = savePassword(password); // Просто сохраняем как есть

      const result = await query(
        `INSERT INTO barbershop.clients 
         (first_name, last_name, phone, email, password_hash, role, date_of_birth)
         VALUES ($1, $2, $3, $4, $5, 'client', $6)
         RETURNING client_id, first_name, last_name, email, phone, role, created_at`,
        [first_name, last_name, phone, email, plainPassword, date_of_birth]
      );

      const newClient = result.rows[0];
      console.log('🔵 REGISTER: Клиент создан:', {
        id: newClient.client_id,
        name: newClient.first_name + ' ' + newClient.last_name,
        email: newClient.email
      });

      const { accessToken, refreshToken } = generateTokens(newClient, 'client');
      console.log('🔵 REGISTER: Токены сгенерированы');

      // Сохраняем refresh token
      await this.saveRefreshToken(newClient.client_id, 'client', refreshToken);

      res.status(201).json({
        success: true,
        message: 'Клиент успешно зарегистрирован',
        data: {
          user: {
            id: newClient.client_id,
            first_name: newClient.first_name,
            last_name: newClient.last_name,
            email: newClient.email,
            phone: newClient.phone,
            role: newClient.role,
            userType: 'client'
          },
          accessToken,
          refreshToken
        }
      });
    } catch (error) {
      console.error('🔴 REGISTER ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Ошибка сервера при регистрации'
      });
    }
  }

  // Вход для клиента или мастера
  async login(req, res) {
    try {
      console.log('\n🟡 LOGIN: =============== НАЧАЛО ВХОДА ===============');
      const { login, password, userType = 'client' } = req.body;

      console.log('🟡 LOGIN: Входные данные:', {
        login,
        password: password ? password.substring(0, 3) + '*'.repeat(Math.max(0, password.length - 3)) : 'ОТСУТСТВУЕТ',
        userType
      });

      if (!login || !password) {
        console.log('🔴 LOGIN ERROR: Отсутствуют login или password');
        return res.status(400).json({
          success: false,
          message: 'Email/телефон и пароль обязательны'
        });
      }

      const tableName = userType === 'client' ? 'clients' : 'masters';
      const idField = userType === 'client' ? 'client_id' : 'master_id';

      console.log('🟡 LOGIN: Поиск в таблице:', tableName);

      // Проверяем наличие столбца is_active для мастеров
      let activeCondition = '';
      if (userType === 'master') {
        console.log('🟡 LOGIN: Проверяем столбец is_active для мастеров...');
        const columnCheck = await query(`
          SELECT column_name 
          FROM information_schema.columns 
          WHERE table_schema = 'barbershop' 
          AND table_name = 'masters' 
          AND column_name = 'is_active'
        `);
        
        if (columnCheck.rows.length > 0) {
          activeCondition = 'AND is_active = true';
          console.log('🟡 LOGIN: Используем is_active для мастеров');
        } else {
          activeCondition = 'AND is_available = true';
          console.log('🟡 LOGIN: Используем is_available для мастеров (is_active не найден)');
        }
      } else {
        activeCondition = 'AND is_active = true';
        console.log('🟡 LOGIN: Используем is_active для клиентов');
      }

      // Ищем пользователя по email или телефону
      const searchQuery = `
        SELECT ${idField} as id, first_name, last_name, email, phone, password_hash, role
        FROM barbershop.${tableName} 
        WHERE (email = $1 OR phone = $1) AND password_hash IS NOT NULL ${activeCondition}
      `;

      console.log('🟡 LOGIN: SQL запрос:', searchQuery);
      console.log('🟡 LOGIN: Параметры поиска:', [login]);

      const result = await query(searchQuery, [login]);

      console.log('🟡 LOGIN: Найдено пользователей:', result.rows.length);

      if (result.rows.length === 0) {
        console.log('🔴 LOGIN ERROR: Пользователь не найден или неактивен');
        
        return res.status(401).json({
          success: false,
          message: 'Неверные учетные данные или пользователь не активен'
        });
      }

      const user = result.rows[0];

      console.log('🟡 LOGIN: Найден пользователь:', {
        id: user.id,
        email: user.email,
        phone: user.phone,
        role: user.role,
        name: user.first_name + ' ' + user.last_name,
        hasPasswordHash: !!user.password_hash,
        storedPassword: user.password_hash
      });

      console.log('🟡 LOGIN: Проверяем пароль (простое сравнение)...');
      console.log('🔍 DEBUG: Введенный пароль:', password);
      console.log('🔍 DEBUG: Пароль из БД:', user.password_hash);

      const isPasswordValid = comparePassword(password, user.password_hash);
      
      console.log('🟡 LOGIN: Результат проверки пароля:', isPasswordValid);

      if (!isPasswordValid) {
        console.log('🔴 LOGIN ERROR: Неверный пароль');
        
        return res.status(401).json({
          success: false,
          message: 'Неверные учетные данные'
        });
      }

      console.log('🟢 LOGIN SUCCESS: Пароль верный!');

      // Обновляем время последнего входа (если столбец существует)
      try {
        await query(
          `UPDATE barbershop.${tableName} SET last_login = CURRENT_TIMESTAMP WHERE ${idField} = $1`,
          [user.id]
        );
        console.log('🟡 LOGIN: last_login обновлен');
      } catch (updateError) {
        console.log('🟠 LOGIN WARNING: Не удалось обновить last_login (возможно, столбец не существует)');
      }

      const { accessToken, refreshToken } = generateTokens(user, userType);
      console.log('🟡 LOGIN: Токены сгенерированы');

      // Сохраняем refresh token (ИСПРАВЛЕНО: используем this)
      try {
        await this.saveRefreshToken(user.id, userType, refreshToken);
        console.log('🟡 LOGIN: Refresh token сохранен');
      } catch (tokenError) {
        console.error('🔴 LOGIN: Ошибка сохранения refresh token:', tokenError);
        // Продолжаем даже если не удалось сохранить refresh token
      }

      const responseData = {
        success: true,
        message: 'Успешный вход',
        data: {
          user: {
            id: user.id,
            first_name: user.first_name,
            last_name: user.last_name,
            email: user.email,
            phone: user.phone,
            role: user.role,
            userType
          },
          accessToken,
          refreshToken
        }
      };

      console.log('🟢 LOGIN SUCCESS: Отправляем успешный ответ для пользователя:', user.email);
      console.log('🟡 LOGIN: =============== КОНЕЦ ВХОДА ===============\n');

      res.json(responseData);

    } catch (error) {
      console.error('🔴 LOGIN FATAL ERROR:', error);
      console.error('🔴 LOGIN ERROR STACK:', error.stack);
      res.status(500).json({
        success: false,
        message: 'Ошибка сервера при входе'
      });
    }
  }

  // Обновление токена
  async refreshToken(req, res) {
    try {
      console.log('🔄 REFRESH: Начало обновления токена');
      const { refreshToken } = req.body;

      if (!refreshToken) {
        console.log('🔴 REFRESH ERROR: Refresh token отсутствует');
        return res.status(401).json({
          success: false,
          message: 'Refresh token отсутствует'
        });
      }

      // Проверяем refresh token
      const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
      console.log('🔄 REFRESH: Токен декодирован:', { userId: decoded.id, userType: decoded.userType });
      
      if (decoded.tokenType !== 'refresh') {
        console.log('🔴 REFRESH ERROR: Неверный тип токена');
        return res.status(401).json({
          success: false,
          message: 'Неверный тип токена'
        });
      }

      // Проверяем, есть ли токен в БД и не отозван ли он
      const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      const tokenResult = await query(
        'SELECT * FROM barbershop.refresh_tokens WHERE token_hash = $1 AND is_revoked = false AND expires_at > CURRENT_TIMESTAMP',
        [tokenHash]
      );

      console.log('🔄 REFRESH: Проверка токена в БД:', tokenResult.rows.length > 0 ? 'НАЙДЕН' : 'НЕ НАЙДЕН');

      if (tokenResult.rows.length === 0) {
        console.log('🔴 REFRESH ERROR: Токен не найден в БД или истек');
        return res.status(401).json({
          success: false,
          message: 'Недействительный refresh token'
        });
      }

      // Получаем актуальные данные пользователя
      const tableName = decoded.userType === 'client' ? 'clients' : 'masters';
      const idField = decoded.userType === 'client' ? 'client_id' : 'master_id';
      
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

      const userResult = await query(
        `SELECT * FROM barbershop.${tableName} WHERE ${idField} = $1 ${activeCondition}`,
        [decoded.id]
      );

      console.log('🔄 REFRESH: Пользователь найден:', userResult.rows.length > 0 ? 'ДА' : 'НЕТ');

      if (userResult.rows.length === 0) {
        console.log('🔴 REFRESH ERROR: Пользователь не найден или неактивен');
        return res.status(401).json({
          success: false,
          message: 'Пользователь не найден или неактивен'
        });
      }

      const user = userResult.rows[0];
      const { accessToken, refreshToken: newRefreshToken } = generateTokens(user, decoded.userType);

      // Отзываем старый refresh token
      await query(
        'UPDATE barbershop.refresh_tokens SET is_revoked = true WHERE token_hash = $1',
        [tokenHash]
      );

      // Сохраняем новый refresh token
      await this.saveRefreshToken(decoded.id, decoded.userType, newRefreshToken);

      console.log('🟢 REFRESH SUCCESS: Токены обновлены');

      res.json({
        success: true,
        data: {
          accessToken,
          refreshToken: newRefreshToken
        }
      });
    } catch (error) {
      console.error('🔴 REFRESH ERROR:', error);
      res.status(401).json({
        success: false,
        message: 'Недействительный refresh token'
      });
    }
  }

  // Выход
  async logout(req, res) {
    try {
      console.log('👋 LOGOUT: Начало выхода');
      const { refreshToken } = req.body;

      if (refreshToken) {
        const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
        await query(
          'UPDATE barbershop.refresh_tokens SET is_revoked = true WHERE token_hash = $1',
          [tokenHash]
        );
        console.log('👋 LOGOUT: Refresh token отозван');
      }

      console.log('🟢 LOGOUT SUCCESS: Выход выполнен');
      res.json({
        success: true,
        message: 'Успешный выход'
      });
    } catch (error) {
      console.error('🔴 LOGOUT ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Ошибка сервера при выходе'
      });
    }
  }

  // Получение профиля пользователя
  async getProfile(req, res) {
    try {
      console.log('👤 PROFILE: Запрос профиля для пользователя:', req.user.id);
      
      res.json({
        success: true,
        data: {
          user: {
            id: req.user.id,
            first_name: req.user.userData.first_name,
            last_name: req.user.userData.last_name,
            email: req.user.userData.email,
            phone: req.user.userData.phone,
            role: req.user.role,
            userType: req.user.userType,
            date_of_birth: req.user.userData.date_of_birth,
            created_at: req.user.userData.created_at,
            last_login: req.user.userData.last_login
          }
        }
      });
      
      console.log('🟢 PROFILE SUCCESS: Профиль отправлен');
    } catch (error) {
      console.error('🔴 PROFILE ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Ошибка получения профиля'
      });
    }
  }
}

module.exports = new AuthController();
