const { query } = require('../config/database');

class RegistrationController {
  // Простая регистрация без токенов (стрелочная функция)
  registerClient = async (req, res) => {
    try {
      console.log('🔵 SIMPLE REGISTER: Начало регистрации клиента');
      const { first_name, last_name, phone, email, password, date_of_birth } = req.body;

      console.log('🔵 SIMPLE REGISTER: Входные данные:', {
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

      console.log('🔵 SIMPLE REGISTER: Проверка существующих клиентов:', existingClient.rows.length);

      if (existingClient.rows.length > 0) {
        const existing = existingClient.rows[0];
        console.log('🔵 SIMPLE REGISTER: Найден существующий клиент:', existing);
        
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

      console.log('🔵 SIMPLE REGISTER: Сохранение пароля (простой текст)...');

      // Вставляем нового клиента
      const result = await query(
        `INSERT INTO barbershop.clients 
         (first_name, last_name, phone, email, password_hash, role, date_of_birth, is_active)
         VALUES ($1, $2, $3, $4, $5, 'client', $6, true)
         RETURNING client_id, first_name, last_name, email, phone, role, created_at`,
        [first_name, last_name, phone, email, password, date_of_birth]
      );

      const newClient = result.rows[0];
      console.log('🔵 SIMPLE REGISTER: Клиент создан:', {
        id: newClient.client_id,
        name: newClient.first_name + ' ' + newClient.last_name,
        email: newClient.email
      });

      // Возвращаем успешный ответ БЕЗ токенов
      res.status(201).json({
        success: true,
        message: 'Регистрация прошла успешно! Теперь можете войти в систему.',
        data: {
          user: {
            id: newClient.client_id,
            first_name: newClient.first_name,
            last_name: newClient.last_name,
            email: newClient.email,
            phone: newClient.phone,
            role: newClient.role,
            created_at: newClient.created_at
          }
        }
      });

      console.log('🟢 SIMPLE REGISTER: Регистрация завершена успешно');

    } catch (error) {
      console.error('🔴 SIMPLE REGISTER ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Ошибка сервера при регистрации. Попробуйте позже.'
      });
    }
  };
}

module.exports = new RegistrationController();
