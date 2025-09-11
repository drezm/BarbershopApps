const { query } = require('../config/database');
const { normalizePhoneE164 } = require('../middlewares/validation');

class BookingController {
  // Получение доступных временных слотов
  getAvailableSlots = async (req, res) => {
    try {
      console.log('🕐 AVAILABLE SLOTS: Запрос доступных слотов');
      
      const { master_id, date, service_id } = req.query;
      
      console.log('🕐 AVAILABLE SLOTS: Параметры:', {
        master_id,
        date,
        service_id
      });

      // Валидация параметров
      if (!master_id || !date || !service_id) {
        return res.status(400).json({
          success: false,
          message: 'Необходимы параметры: master_id, date, service_id',
          required: ['master_id', 'date', 'service_id']
        });
      }

      // Проверяем корректность даты
      const requestDate = new Date(date);
      if (isNaN(requestDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Некорректный формат даты. Используйте YYYY-MM-DD'
        });
      }

      // Проверяем, что дата не в прошлом
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      requestDate.setHours(0, 0, 0, 0);
      
      if (requestDate < today) {
        return res.status(400).json({
          success: false,
          message: 'Нельзя выбрать дату в прошлом'
        });
      }

      // Получаем информацию об услуге
      const serviceResult = await query(
        'SELECT service_id, service_name, duration_minutes, price FROM barbershop.services WHERE service_id = $1 AND is_active = true',
        [service_id]
      );

      if (serviceResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Услуга не найдена или неактивна'
        });
      }

      const service = serviceResult.rows[0];
      console.log('🕐 AVAILABLE SLOTS: Услуга найдена:', service.service_name, service.duration_minutes, 'минут');

      // Проверяем существование мастера
      const masterResult = await query(
        'SELECT master_id, first_name, last_name, is_available FROM barbershop.masters WHERE master_id = $1',
        [master_id]
      );

      if (masterResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Мастер не найден'
        });
      }

      const master = masterResult.rows[0];
      if (!master.is_available) {
        return res.status(400).json({
          success: false,
          message: 'Мастер временно недоступен'
        });
      }

      console.log('🕐 AVAILABLE SLOTS: Мастер найден:', `${master.first_name} ${master.last_name}`);

      // Получаем расписание мастера на указанную дату
      const scheduleResult = await query(`
        SELECT schedule_id, start_time, end_time, is_available 
        FROM barbershop.master_schedule 
        WHERE master_id = $1 AND work_date = $2 AND is_available = true
        ORDER BY start_time
      `, [master_id, date]);

      console.log('🕐 AVAILABLE SLOTS: Найдено слотов в расписании:', scheduleResult.rows.length);

      if (scheduleResult.rows.length === 0) {
        return res.json({
          success: true,
          message: 'На выбранную дату нет доступного времени',
          data: []
        });
      }

      // Получаем уже забронированные слоты
      const bookedSlotsResult = await query(`
        SELECT booking_time, end_time, status 
        FROM barbershop.bookings 
        WHERE master_id = $1 AND booking_date = $2 
        AND status IN ('confirmed', 'completed')
        ORDER BY booking_time
      `, [master_id, date]);

      const bookedSlots = bookedSlotsResult.rows;
      console.log('🕐 AVAILABLE SLOTS: Забронированных слотов:', bookedSlots.length);

      // Фильтруем доступные слоты
      const availableSlots = [];
      
      for (const slot of scheduleResult.rows) {
        const slotStart = this.normalizeTime(slot.start_time);
        const slotEnd = this.normalizeTime(slot.end_time);
        
        // Проверяем, не пересекается ли с забронированными слотами
        const isBooked = bookedSlots.some(booked => {
          const bookedStart = this.normalizeTime(booked.booking_time);
          const bookedEnd = this.normalizeTime(booked.end_time);
          return this.timesOverlap(slotStart, slotEnd, bookedStart, bookedEnd);
        });

        if (!isBooked) {
          // Проверяем, хватает ли времени для услуги
          const slotDurationMinutes = this.getTimeDifferenceInMinutes(slotStart, slotEnd);
          
          if (slotDurationMinutes >= service.duration_minutes) {
            const serviceEndTime = this.addMinutesToTime(slotStart, service.duration_minutes);
            
            availableSlots.push({
              start_time: slotStart,
              end_time: serviceEndTime,
              duration: service.duration_minutes,
              slot_duration: slotDurationMinutes
            });
          }
        }
      }

      console.log('🕐 AVAILABLE SLOTS: Доступных слотов после фильтрации:', availableSlots.length);

      res.json({
        success: true,
        data: availableSlots,
        meta: {
          date: date,
          master_id: parseInt(master_id),
          master_name: `${master.first_name} ${master.last_name}`,
          service_id: parseInt(service_id),
          service_name: service.service_name,
          service_duration: service.duration_minutes,
          service_price: service.price
        }
      });

    } catch (error) {
      console.error('🔴 AVAILABLE SLOTS ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Ошибка получения доступных слотов',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  };

  // Получение всех записей с фильтрацией
  getAllBookings = async (req, res) => {
    try {
      console.log('📋 GET BOOKINGS: Получение списка записей');

      const { 
        status, 
        date, 
        date_from, 
        date_to, 
        master_id, 
        client_id, 
        page = 1, 
        limit = 50 
      } = req.query;
      
      console.log('📋 GET BOOKINGS: Параметры фильтрации:', {
        status, date, date_from, date_to, master_id, client_id, page, limit
      });

      let whereConditions = [];
      let queryParams = [];
      let paramIndex = 1;

      // Фильтр по статусу
      if (status) {
        whereConditions.push(`b.status = $${paramIndex}`);
        queryParams.push(status);
        paramIndex++;
      }

      // Фильтр по конкретной дате
      if (date) {
        whereConditions.push(`b.booking_date = $${paramIndex}`);
        queryParams.push(date);
        paramIndex++;
      }

      // Фильтр по диапазону дат
      if (date_from) {
        whereConditions.push(`b.booking_date >= $${paramIndex}`);
        queryParams.push(date_from);
        paramIndex++;
      }

      if (date_to) {
        whereConditions.push(`b.booking_date <= $${paramIndex}`);
        queryParams.push(date_to);
        paramIndex++;
      }

      // Фильтр по мастеру
      if (master_id) {
        whereConditions.push(`b.master_id = $${paramIndex}`);
        queryParams.push(master_id);
        paramIndex++;
      }

      // Фильтр по клиенту
      if (client_id) {
        whereConditions.push(`b.client_id = $${paramIndex}`);
        queryParams.push(client_id);
        paramIndex++;
      }

      // Построение WHERE условия
      const whereClause = whereConditions.length > 0 ? 'WHERE ' + whereConditions.join(' AND ') : '';

      // Пагинация
      const offset = (parseInt(page) - 1) * parseInt(limit);
      const limitClause = `LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
      queryParams.push(parseInt(limit), offset);

      // Основной запрос
      const bookingsQuery = `
        SELECT 
          b.booking_id,
          b.booking_date,
          b.booking_time,
          b.end_time,
          b.total_price,
          b.status,
          b.notes,
          b.created_at,
          c.client_id,
          c.first_name as client_first_name,
          c.last_name as client_last_name,
          c.phone as client_phone,
          c.email as client_email,
          m.master_id,
          m.first_name as master_first_name,
          m.last_name as master_last_name,
          s.service_id,
          s.service_name,
          s.duration_minutes,
          s.price as service_price
        FROM barbershop.bookings b
        JOIN barbershop.clients c ON b.client_id = c.client_id
        JOIN barbershop.masters m ON b.master_id = m.master_id
        JOIN barbershop.services s ON b.service_id = s.service_id
        ${whereClause}
        ORDER BY b.booking_date DESC, b.booking_time DESC
        ${limitClause}
      `;

      const result = await query(bookingsQuery, queryParams);

      // Запрос для подсчета общего количества
      const countQuery = `
        SELECT COUNT(*) as total
        FROM barbershop.bookings b
        JOIN barbershop.clients c ON b.client_id = c.client_id
        JOIN barbershop.masters m ON b.master_id = m.master_id
        JOIN barbershop.services s ON b.service_id = s.service_id
        ${whereClause}
      `;

      const countResult = await query(countQuery, queryParams.slice(0, -2)); // убираем LIMIT и OFFSET
      const totalCount = parseInt(countResult.rows[0].total);

      console.log('📋 GET BOOKINGS: Найдено записей:', result.rows.length, 'из', totalCount);

      const bookings = result.rows.map(row => ({
        booking_id: row.booking_id,
        booking_date: row.booking_date,
        booking_time: this.normalizeTime(row.booking_time),
        end_time: this.normalizeTime(row.end_time),
        total_price: parseFloat(row.total_price),
        status: row.status,
        notes: row.notes,
        created_at: row.created_at,
        client: {
          client_id: row.client_id,
          name: `${row.client_first_name} ${row.client_last_name}`,
          first_name: row.client_first_name,
          last_name: row.client_last_name,
          phone: row.client_phone,
          email: row.client_email
        },
        master: {
          master_id: row.master_id,
          name: `${row.master_first_name} ${row.master_last_name}`,
          first_name: row.master_first_name,
          last_name: row.master_last_name
        },
        service: {
          service_id: row.service_id,
          name: row.service_name,
          duration: row.duration_minutes,
          price: parseFloat(row.service_price)
        }
      }));

      res.json({
        success: true,
        data: bookings,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: totalCount,
          pages: Math.ceil(totalCount / parseInt(limit))
        }
      });

    } catch (error) {
      console.error('🔴 GET BOOKINGS ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Ошибка получения записей',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  };

  // Получение записи по ID
  getBookingById = async (req, res) => {
    try {
      const { id } = req.params;
      console.log('📋 GET BOOKING BY ID:', id);

      const bookingQuery = `
        SELECT 
          b.*,
          c.first_name as client_first_name,
          c.last_name as client_last_name,
          c.phone as client_phone,
          c.email as client_email,
          m.first_name as master_first_name,
          m.last_name as master_last_name,
          s.service_name,
          s.duration_minutes,
          s.price as service_price
        FROM barbershop.bookings b
        JOIN barbershop.clients c ON b.client_id = c.client_id
        JOIN barbershop.masters m ON b.master_id = m.master_id
        JOIN barbershop.services s ON b.service_id = s.service_id
        WHERE b.booking_id = $1
      `;

      const result = await query(bookingQuery, [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Запись не найдена'
        });
      }

      const row = result.rows[0];
      const booking = {
        booking_id: row.booking_id,
        booking_date: row.booking_date,
        booking_time: this.normalizeTime(row.booking_time),
        end_time: this.normalizeTime(row.end_time),
        total_price: parseFloat(row.total_price),
        status: row.status,
        notes: row.notes,
        created_at: row.created_at,
        client: {
          client_id: row.client_id,
          name: `${row.client_first_name} ${row.client_last_name}`,
          phone: row.client_phone,
          email: row.client_email
        },
        master: {
          master_id: row.master_id,
          name: `${row.master_first_name} ${row.master_last_name}`
        },
        service: {
          service_id: row.service_id,
          name: row.service_name,
          duration: row.duration_minutes,
          price: parseFloat(row.service_price)
        }
      };

      console.log('📋 GET BOOKING BY ID: Запись найдена');

      res.json({
        success: true,
        data: booking
      });

    } catch (error) {
      console.error('🔴 GET BOOKING BY ID ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Ошибка получения записи'
      });
    }
  };

  // Создание новой записи
  createBooking = async (req, res) => {
    try {
      console.log('📝 CREATE BOOKING: Создание новой записи');
      
      const {
        client_id,
        client_name,
        client_phone,
        client_email,
        master_id,
        service_id,
        booking_date,
        booking_time,
        notes
      } = req.body;

      console.log('📝 CREATE BOOKING: Входные данные:', {
        client_id,
        client_name,
        client_phone,
        client_email,
        master_id,
        service_id,
        booking_date,
        booking_time: this.normalizeTime(booking_time),
        notes: notes ? 'есть' : 'нет'
      });

      // Валидация обязательных полей
      if (!master_id || !service_id || !booking_date || !booking_time) {
        return res.status(400).json({
          success: false,
          message: 'Обязательные поля: master_id, service_id, booking_date, booking_time'
        });
      }

      // Нормализуем время
      const normalizedBookingTime = this.normalizeTime(booking_time);

      // Определяем client_id
      let finalClientId = client_id;
      
      if (!finalClientId) {
        if (!client_name || !client_phone) {
          return res.status(400).json({
            success: false,
            message: 'Необходимо указать client_id или client_name и client_phone'
          });
        }

        // Ищем или создаем клиента
        finalClientId = await this.findOrCreateClient({
          name: client_name,
          phone: client_phone,
          email: client_email
        });

        if (!finalClientId) {
          return res.status(400).json({
            success: false,
            message: 'Ошибка создания клиента'
          });
        }
      }

      // Получаем информацию об услуге
      const serviceResult = await query(
        'SELECT duration_minutes, price FROM barbershop.services WHERE service_id = $1 AND is_active = true',
        [service_id]
      );

      if (serviceResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Услуга не найдена'
        });
      }

      const service = serviceResult.rows[0];
      const endTime = this.addMinutesToTime(normalizedBookingTime, service.duration_minutes);

      console.log('📝 CREATE BOOKING: Время услуги:', normalizedBookingTime, '-', endTime, `(${service.duration_minutes} мин)`);

      // Проверяем доступность мастера
      const masterAvailability = await query(`
        SELECT schedule_id FROM barbershop.master_schedule 
        WHERE master_id = $1 AND work_date = $2 
        AND start_time <= $3 AND end_time >= $4 AND is_available = true
      `, [master_id, booking_date, normalizedBookingTime, endTime]);

      if (masterAvailability.rows.length === 0) {
        return res.status(409).json({
          success: false,
          message: 'Мастер недоступен в выбранное время'
        });
      }

      // Проверяем конфликты с существующими записями
      const conflictCheck = await query(`
        SELECT booking_id FROM barbershop.bookings 
        WHERE master_id = $1 AND booking_date = $2 
        AND status IN ('confirmed', 'completed')
        AND (
          (booking_time < $4 AND end_time > $3) OR
          (booking_time >= $3 AND booking_time < $4) OR
          (end_time > $3 AND end_time <= $4)
        )
      `, [master_id, booking_date, normalizedBookingTime, endTime]);

      if (conflictCheck.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Выбранное время уже занято'
        });
      }

      // Создаем запись (добавляем секунды для БД)
      const dbBookingTime = this.addSecondsToTime(normalizedBookingTime);
      const dbEndTime = this.addSecondsToTime(endTime);

      const bookingResult = await query(`
        INSERT INTO barbershop.bookings 
        (client_id, master_id, service_id, booking_date, booking_time, end_time, total_price, status, notes)
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'confirmed', $8)
        RETURNING booking_id, booking_date, booking_time, end_time, total_price, status, created_at
      `, [finalClientId, master_id, service_id, booking_date, dbBookingTime, dbEndTime, service.price, notes || null]);

      const newBooking = bookingResult.rows[0];
      
      console.log('📝 CREATE BOOKING: Запись создана с ID:', newBooking.booking_id);

      res.status(201).json({
        success: true,
        message: 'Запись успешно создана',
        data: {
          booking_id: newBooking.booking_id,
          client_id: finalClientId,
          master_id: parseInt(master_id),
          service_id: parseInt(service_id),
          booking_date: newBooking.booking_date,
          booking_time: this.normalizeTime(newBooking.booking_time),
          end_time: this.normalizeTime(newBooking.end_time),
          total_price: parseFloat(newBooking.total_price),
          status: newBooking.status,
          created_at: newBooking.created_at
        }
      });

    } catch (error) {
      console.error('🔴 CREATE BOOKING ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Ошибка создания записи',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  };

  // Обновление статуса записи
  updateBookingStatus = async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      console.log('📝 UPDATE BOOKING STATUS:', { booking_id: id, new_status: status });

      const validStatuses = ['confirmed', 'completed', 'cancelled', 'no_show'];
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Неверный статус. Допустимые: ${validStatuses.join(', ')}`
        });
      }

      const result = await query(
        'UPDATE barbershop.bookings SET status = $1 WHERE booking_id = $2 RETURNING *',
        [status, id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Запись не найдена'
        });
      }

      console.log('📝 UPDATE BOOKING STATUS: Статус обновлен на:', status);

      res.json({
        success: true,
        message: 'Статус записи обновлен',
        data: {
          booking_id: result.rows[0].booking_id,
          status: result.rows[0].status
        }
      });

    } catch (error) {
      console.error('🔴 UPDATE BOOKING STATUS ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Ошибка обновления статуса'
      });
    }
  };

  // Отмена записи
  cancelBooking = async (req, res) => {
    try {
      const { id } = req.params;
      console.log('❌ CANCEL BOOKING:', id);

      const result = await query(
        'UPDATE barbershop.bookings SET status = $1 WHERE booking_id = $2 AND status = $3 RETURNING *',
        ['cancelled', id, 'confirmed']
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Запись не найдена или уже не может быть отменена'
        });
      }

      console.log('❌ CANCEL BOOKING: Запись отменена');

      res.json({
        success: true,
        message: 'Запись отменена',
        data: {
          booking_id: result.rows[0].booking_id,
          status: result.rows[0].status
        }
      });

    } catch (error) {
      console.error('🔴 CANCEL BOOKING ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Ошибка отмены записи'
      });
    }
  };

  // Вспомогательные методы

  // Поиск или создание клиента
  findOrCreateClient = async (clientData) => {
    try {
      const { name, phone, email } = clientData;
      
      // Нормализуем телефон
      const normalizedPhone = normalizePhoneE164 ? normalizePhoneE164(phone, 'RU') : phone;
      
      // Ищем существующего клиента
      let existingClient;
      if (email) {
        existingClient = await query(
          'SELECT client_id FROM barbershop.clients WHERE phone = $1 OR email = $2',
          [normalizedPhone, email]
        );
      } else {
        existingClient = await query(
          'SELECT client_id FROM barbershop.clients WHERE phone = $1',
          [normalizedPhone]
        );
      }
      
      if (existingClient.rows.length > 0) {
        console.log('📝 FIND CLIENT: Найден существующий клиент:', existingClient.rows[0].client_id);
        return existingClient.rows[0].client_id;
      }

      // Создаем нового клиента
      const nameParts = name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';
      
      const newClientResult = await query(`
        INSERT INTO barbershop.clients (first_name, last_name, phone, email, role, is_active)
        VALUES ($1, $2, $3, $4, 'client', true)
        RETURNING client_id
      `, [firstName, lastName, normalizedPhone, email || null]);
      
      const newClientId = newClientResult.rows[0].client_id;
      console.log('📝 CREATE CLIENT: Создан новый клиент:', newClientId);
      
      return newClientId;
      
    } catch (error) {
      console.error('🔴 FIND OR CREATE CLIENT ERROR:', error);
      return null;
    }
  };

  // Нормализация времени - убирает секунды
  normalizeTime = (timeString) => {
    if (!timeString) return timeString;
    
    // Если время в формате HH:MM:SS, обрезаем до HH:MM
    if (typeof timeString === 'string' && timeString.includes(':')) {
      return timeString.substring(0, 5);
    }
    
    return timeString;
  };

  // Добавляет секунды для сохранения в БД
  addSecondsToTime = (timeString) => {
    if (!timeString) return timeString;
    
    // Если время в формате HH:MM, добавляем :00
    if (timeString.length === 5 && timeString.includes(':')) {
      return timeString + ':00';
    }
    
    return timeString;
  };

  // Проверка пересечения временных интервалов
  timesOverlap = (start1, end1, start2, end2) => {
    return (start1 < end2) && (end1 > start2);
  };

  // Разность времени в минутах
  getTimeDifferenceInMinutes = (startTime, endTime) => {
    const [startHours, startMinutes] = startTime.split(':').map(Number);
    const [endHours, endMinutes] = endTime.split(':').map(Number);
    
    const startTotalMinutes = startHours * 60 + startMinutes;
    const endTotalMinutes = endHours * 60 + endMinutes;
    
    return endTotalMinutes - startTotalMinutes;
  };

  // Добавление минут к времени (ИСПРАВЛЕНО - возвращает HH:MM)
  addMinutesToTime = (timeString, minutes) => {
    if (!timeString) return timeString;
    
    // Убираем секунды если есть
    const cleanTime = this.normalizeTime(timeString);
    const [hours, mins] = cleanTime.split(':').map(Number);
    const totalMinutes = hours * 60 + mins + minutes;
    
    const newHours = Math.floor(totalMinutes / 60);
    const newMins = totalMinutes % 60;
    
    // Возвращаем в формате HH:MM (без секунд)
    return `${newHours.toString().padStart(2, '0')}:${newMins.toString().padStart(2, '0')}`;
  };

  // Форматирование времени для отображения
  formatTime = (timeString) => {
    return this.normalizeTime(timeString);
  };
}

module.exports = new BookingController();
