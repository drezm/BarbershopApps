// Модель записи
class Booking {
    constructor(data) {
        this.booking_id = data.booking_id;
        this.client_id = data.client_id;
        this.master_id = data.master_id;
        this.service_id = data.service_id;
        this.booking_date = data.booking_date;
        this.booking_time = data.booking_time;
        this.end_time = data.end_time;
        this.status = data.status;
        this.total_price = data.total_price;
        this.notes = data.notes;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    getFormattedDate() {
        const date = new Date(this.booking_date);
        return date.toLocaleDateString('ru-RU');
    }

    getFormattedDateTime() {
        const date = new Date(`${this.booking_date}T${this.booking_time}`);
        return date.toLocaleString('ru-RU');
    }

    getStatusText() {
        const statusMap = {
            'confirmed': 'Подтверждена',
            'completed': 'Завершена',
            'cancelled': 'Отменена',
            'no_show': 'Не пришел'
        };
        return statusMap[this.status] || this.status;
    }

    canBeCancelled() {
        const bookingDateTime = new Date(`${this.booking_date}T${this.booking_time}`);
        const now = new Date();
        const hoursDifference = (bookingDateTime - now) / (1000 * 60 * 60);

        return this.status === 'confirmed' && hoursDifference > 2; // Можно отменить за 2+ часа
    }

    validate() {
        const errors = [];

        if (!this.client_id || this.client_id < 1) {
            errors.push('Некорректный ID клиента');
        }

        if (!this.master_id || this.master_id < 1) {
            errors.push('Некорректный ID мастера');
        }

        if (!this.service_id || this.service_id < 1) {
            errors.push('Некорректный ID услуги');
        }

        if (!this.booking_date) {
            errors.push('Дата записи обязательна');
        }

        if (!this.booking_time || !/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(this.booking_time)) {
            errors.push('Некорректное время записи');
        }

        if (!['confirmed', 'completed', 'cancelled', 'no_show'].includes(this.status)) {
            errors.push('Некорректный статус записи');
        }

        if (this.total_price <= 0) {
            errors.push('Стоимость должна быть положительным числом');
        }

        return errors;
    }
}

module.exports = Booking;
