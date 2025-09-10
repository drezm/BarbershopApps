// Дополнительная логика для системы бронирования
class BookingLogic {
    constructor() {
        this.phoneInputMask();
    }

    // Маска для ввода телефона
    phoneInputMask() {
        const phoneInput = document.getElementById('clientPhone');
        if (phoneInput) {
            phoneInput.addEventListener('input', (e) => {
                let value = e.target.value.replace(/\D/g, '');

                if (value.length > 0) {
                    if (value[0] === '8') {
                        value = '7' + value.substring(1);
                    }
                    if (value[0] === '7') {
                        value = value.substring(0, 11);
                        let formatted = '+7';
                        if (value.length > 1) {
                            formatted += ' (' + value.substring(1, 4);
                        }
                        if (value.length >= 4) {
                            formatted += ') ' + value.substring(4, 7);
                        }
                        if (value.length >= 7) {
                            formatted += '-' + value.substring(7, 9);
                        }
                        if (value.length >= 9) {
                            formatted += '-' + value.substring(9, 11);
                        }
                        e.target.value = formatted;
                    }
                }
            });
        }
    }

    // Валидация времени работы
    isWorkingTime(time, workStart = '09:00', workEnd = '18:00') {
        const timeMinutes = this.timeToMinutes(time);
        const startMinutes = this.timeToMinutes(workStart);
        const endMinutes = this.timeToMinutes(workEnd);

        return timeMinutes >= startMinutes && timeMinutes <= endMinutes;
    }

    timeToMinutes(time) {
        const [hours, minutes] = time.split(':').map(Number);
        return hours * 60 + minutes;
    }

    // Проверка доступности даты (не в прошлом и не в выходные)
    isValidBookingDate(date) {
        const bookingDate = new Date(date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Не в прошлом
        if (bookingDate < today) {
            return { valid: false, message: 'Нельзя записаться на прошедшую дату' };
        }

        // Не более чем на 30 дней вперед
        const maxDate = new Date();
        maxDate.setDate(maxDate.getDate() + 30);
        if (bookingDate > maxDate) {
            return { valid: false, message: 'Можно записаться максимум на 30 дней вперед' };
        }

        // Проверяем выходные (можно настроить)
        const dayOfWeek = bookingDate.getDay();
        if (dayOfWeek === 0) { // Воскресенье
            return { valid: false, message: 'По воскресеньям барбершоп не работает' };
        }

        return { valid: true };
    }

    // Форматирование цены
    formatPrice(price) {
        return new Intl.NumberFormat('ru-RU', {
            style: 'currency',
            currency: 'RUB',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(price);
    }

    // Подсчет времени окончания услуги
    calculateEndTime(startTime, duration) {
        const startMinutes = this.timeToMinutes(startTime);
        const endMinutes = startMinutes + duration;

        const hours = Math.floor(endMinutes / 60);
        const minutes = endMinutes % 60;

        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    }

    // Проверка пересечения временных интервалов
    hasTimeConflict(newStart, newEnd, existingBookings) {
        const newStartMinutes = this.timeToMinutes(newStart);
        const newEndMinutes = this.timeToMinutes(newEnd);

        return existingBookings.some(booking => {
            const existingStart = this.timeToMinutes(booking.booking_time);
            const existingEnd = this.timeToMinutes(booking.end_time);

            return (newStartMinutes < existingEnd && newEndMinutes > existingStart);
        });
    }

    // Получение информации о праздниках (заглушка)
    isHoliday(date) {
        // Здесь можно добавить проверку на праздничные дни
        const holidays = [
            '2024-01-01', // Новый год
            '2024-01-07', // Рождество
            '2024-02-23', // День защитника Отечества
            '2024-03-08', // Международный женский день
            '2024-05-01', // День труда
            '2024-05-09', // День Победы
            '2024-06-12', // День России
            '2024-11-04', // День народного единства
        ];

        return holidays.includes(date);
    }

    // Генерация напоминания о записи
    generateBookingReminder(booking) {
        const service = window.barbershopApp.services.find(s => s.service_id === booking.service_id);
        const master = window.barbershopApp.masters.find(m => m.master_id === booking.master_id);

        return {
            title: 'Напоминание о записи в барбершоп',
            message: `Уважаемый клиент! Напоминаем, что у Вас запись на ${booking.booking_date} в ${booking.booking_time} к мастеру ${master.first_name} ${master.last_name} на услугу "${service.service_name}". Стоимость: ${this.formatPrice(booking.total_price)}. Ждем Вас!`,
            phone: booking.client_phone
        };
    }

    // Подсчет статистики
    calculateStats(bookings) {
        const stats = {
            total: bookings.length,
            confirmed: bookings.filter(b => b.status === 'confirmed').length,
            completed: bookings.filter(b => b.status === 'completed').length,
            cancelled: bookings.filter(b => b.status === 'cancelled').length,
            noShow: bookings.filter(b => b.status === 'no_show').length,
            totalRevenue: bookings
                .filter(b => b.status === 'completed')
                .reduce((sum, b) => sum + parseFloat(b.total_price), 0)
        };

        stats.completionRate = stats.total > 0 ? (stats.completed / stats.total * 100).toFixed(1) : 0;
        stats.cancellationRate = stats.total > 0 ? (stats.cancelled / stats.total * 100).toFixed(1) : 0;

        return stats;
    }
}

// Инициализация дополнительной логики
document.addEventListener('DOMContentLoaded', () => {
    window.bookingLogic = new BookingLogic();
});
