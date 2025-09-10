// Модель клиента (для будущих версий с ORM)
class Client {
    constructor(data) {
        this.client_id = data.client_id;
        this.first_name = data.first_name;
        this.last_name = data.last_name;
        this.phone = data.phone;
        this.email = data.email;
        this.date_of_birth = data.date_of_birth;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
        this.is_active = data.is_active;
    }

    getFullName() {
        return `${this.first_name} ${this.last_name}`;
    }

    getFormattedPhone() {
        // Форматируем телефон для отображения
        const phone = this.phone.replace(/\D/g, '');
        if (phone.length === 11 && phone[0] === '7') {
            return `+7 (${phone.slice(1, 4)}) ${phone.slice(4, 7)}-${phone.slice(7, 9)}-${phone.slice(9)}`;
        }
        return this.phone;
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

        if (this.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) {
            errors.push('Некорректный email адрес');
        }

        return errors;
    }
}

module.exports = Client;
