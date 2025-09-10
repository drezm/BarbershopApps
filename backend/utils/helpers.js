// Утилиты и вспомогательные функции
class Helpers {
    // Форматирование даты
    static formatDate(date, locale = 'ru-RU') {
        if (!date) return '';
        return new Date(date).toLocaleDateString(locale);
    }

    // Форматирование даты и времени
    static formatDateTime(date, locale = 'ru-RU') {
        if (!date) return '';
        return new Date(date).toLocaleString(locale);
    }

    // Форматирование времени
    static formatTime(time) {
        if (!time) return '';
        return time.substring(0, 5); // HH:MM
    }

    // Форматирование цены
    static formatPrice(price, currency = 'RUB') {
        return new Intl.NumberFormat('ru-RU', {
            style: 'currency',
            currency,
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(price);
    }

    // Форматирование телефона
    static formatPhone(phone) {
        const cleaned = phone.replace(/\D/g, '');
        if (cleaned.length === 11 && cleaned[0] === '7') {
            return `+7 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7, 9)}-${cleaned.slice(9)}`;
        }
        return phone;
    }

    // Преобразование времени в минуты
    static timeToMinutes(time) {
        const [hours, minutes] = time.split(':').map(Number);
        return hours * 60 + minutes;
    }

    // Преобразование минут во время
    static minutesToTime(minutes) {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
    }

    // Генерация временных слотов
    static generateTimeSlots(startTime, endTime, interval = 15) {
        const slots = [];
        const start = this.timeToMinutes(startTime);
        const end = this.timeToMinutes(endTime);

        for (let time = start; time < end; time += interval) {
            slots.push(this.minutesToTime(time));
        }

        return slots;
    }

    // Проверка пересечения временных интервалов
    static hasTimeConflict(newStart, newEnd, existingStart, existingEnd) {
        const newStartMin = this.timeToMinutes(newStart);
        const newEndMin = this.timeToMinutes(newEnd);
        const existingStartMin = this.timeToMinutes(existingStart);
        const existingEndMin = this.timeToMinutes(existingEnd);

        return newStartMin < existingEndMin && newEndMin > existingStartMin;
    }

    // Валидация email
    static isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // Валидация телефона
    static isValidPhone(phone) {
        const phoneRegex = /^\+?[1-9]\d{1,14}$/;
        return phoneRegex.test(phone);
    }

    // Генерация уникального ID (простая версия)
    static generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // Сонификация строки
    static sanitizeString(str) {
        if (!str) return '';
        return str.trim().replace(/<[^>]*>/g, ''); // Удаляем HTML теги
    }

    // Пагинация
    static paginate(array, page = 1, limit = 10) {
        const offset = (page - 1) * limit;
        const paginatedItems = array.slice(offset, offset + limit);
        const totalPages = Math.ceil(array.length / limit);

        return {
            data: paginatedItems,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: array.length,
                pages: totalPages,
                hasNext: page < totalPages,
                hasPrev: page > 1
            }
        };
    }

    // Группировка по ключу
    static groupBy(array, key) {
        return array.reduce((groups, item) => {
            const group = groups[item[key]] || [];
            group.push(item);
            groups[item[key]] = group;
            return groups;
        }, {});
    }

    // Удаление дубликатов
    static unique(array, key) {
        const seen = new Set();
        return array.filter(item => {
            const identifier = key ? item[key] : item;
            if (seen.has(identifier)) {
                return false;
            }
            seen.add(identifier);
            return true;
        });
    }

    // Сортировка по ключу
    static sortBy(array, key, direction = 'asc') {
        return array.sort((a, b) => {
            const aVal = a[key];
            const bVal = b[key];

            if (direction === 'desc') {
                return bVal > aVal ? 1 : bVal < aVal ? -1 : 0;
            }
            return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
        });
    }

    // Логирование с временной меткой
    static log(message, level = 'info') {
        const timestamp = new Date().toISOString();
        const logMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;

        if (level === 'error') {
            console.error(logMessage);
        } else if (level === 'warn') {
            console.warn(logMessage);
        } else {
            console.log(logMessage);
        }
    }
}

module.exports = Helpers;
