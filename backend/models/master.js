// Модель мастера
class Master {
    constructor(data) {
        this.master_id = data.master_id;
        this.first_name = data.first_name;
        this.last_name = data.last_name;
        this.phone = data.phone;
        this.email = data.email;
        this.specialization = data.specialization;
        this.experience_years = data.experience_years;
        this.rating = data.rating;
        this.is_available = data.is_available;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    getFullName() {
        return `${this.first_name} ${this.last_name}`;
    }

    getDisplayName() {
        return `${this.getFullName()} (★${this.rating || '0.0'})`;
    }

    validate() {
        const errors = [];

        if (!this.first_name || this.first_name.length < 2) {
            errors.push('Имя должно содержать минимум 2 символа');
        }

        if (!this.last_name || this.last_name.length < 2) {
            errors.push('Фамилия должна содержать минимум 2 символа');
        }

        if (!this.phone || !/^\+?[1-9]\d{1,14}$/.test(this.phone)) {
            errors.push('Некорректный номер телефона');
        }

        if (!this.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) {
            errors.push('Некорректный email адрес');
        }

        if (this.experience_years < 0 || this.experience_years > 50) {
            errors.push('Опыт работы должен быть от 0 до 50 лет');
        }

        return errors;
    }
}

module.exports = Master;
