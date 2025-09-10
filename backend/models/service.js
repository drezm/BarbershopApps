// Модель услуги
class Service {
    constructor(data) {
        this.service_id = data.service_id;
        this.service_name = data.service_name;
        this.description = data.description;
        this.price = data.price;
        this.duration_minutes = data.duration_minutes;
        this.is_active = data.is_active;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    getFormattedPrice() {
        return new Intl.NumberFormat('ru-RU', {
            style: 'currency',
            currency: 'RUB',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(this.price);
    }

    getFormattedDuration() {
        const hours = Math.floor(this.duration_minutes / 60);
        const minutes = this.duration_minutes % 60;

        if (hours > 0) {
            return minutes > 0 ? `${hours}ч ${minutes}мин` : `${hours}ч`;
        }
        return `${minutes}мин`;
    }

    validate() {
        const errors = [];

        if (!this.service_name || this.service_name.length < 3) {
            errors.push('Название услуги должно содержать минимум 3 символа');
        }

        if (this.price <= 0) {
            errors.push('Цена должна быть положительным числом');
        }

        if (this.duration_minutes < 5 || this.duration_minutes > 480) {
            errors.push('Длительность должна быть от 5 до 480 минут');
        }

        return errors;
    }
}

module.exports = Service;
