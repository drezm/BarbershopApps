// Система аутентификации на фронтенде (исправленная версия)
class AuthSystem {
  constructor() {
    this.currentUser = null;
    this.accessToken = localStorage.getItem('accessToken');
    this.refreshToken = localStorage.getItem('refreshToken');
    this.init();
  }

  async init() {
    console.log('AuthSystem: Инициализация системы авторизации');
    
    if (this.accessToken) {
      try {
        await this.loadProfile();
        this.updateUI();
        console.log('AuthSystem: Пользователь загружен из токена');
      } catch (error) {
        console.error('AuthSystem: Ошибка загрузки профиля из токена:', error);
        this.logout();
      }
    }
    
    this.bindEvents();
    console.log('AuthSystem: Система авторизации готова');
  }

  bindEvents() {
    console.log('AuthSystem: Привязка событий');

    // Обработчик отправки формы входа
    document.addEventListener('submit', (e) => {
      if (e.target.id === 'loginForm') {
        console.log('AuthSystem: Перехвачена отправка формы входа');
        this.handleLogin(e);
      } else if (e.target.id === 'registerForm') {
        console.log('AuthSystem: Перехвачена отправка формы регистрации');
        this.handleRegister(e);
      }
    });

    // Кнопка выхода
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('logout-btn')) {
        console.log('AuthSystem: Нажата кнопка выхода');
        this.logout();
      }
    });

    // Переключение табов
    document.addEventListener('click', (e) => {
      if (e.target.id === 'loginTab') {
        this.switchAuthTab('login');
      } else if (e.target.id === 'registerTab') {
        this.switchAuthTab('register');
      }
    });

    // Закрытие модального окна
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('close') && e.target.closest('#authModal')) {
        this.closeAuthModal();
      }
    });
  }

  async handleLogin(e) {
    e.preventDefault();
    console.log('AuthSystem: Начало процесса входа');
    
    const formData = new FormData(e.target);
    const loginData = {
      login: formData.get('login')?.trim(),
      password: formData.get('password'),
      userType: formData.get('userType') || 'client'
    };

    console.log('AuthSystem: Данные для входа:', {
      login: loginData.login,
      userType: loginData.userType,
      hasPassword: !!loginData.password
    });

    if (!loginData.login || !loginData.password) {
      this.showNotification('Заполните все поля', 'error');
      return;
    }

    try {
      console.log('AuthSystem: Отправляем запрос на /api/auth/login');
      
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(loginData)
      });

      console.log('AuthSystem: Получен ответ:', {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok
      });

      const data = await response.json();
      console.log('AuthSystem: Данные ответа:', data);

      if (data.success) {
        console.log('AuthSystem: Успешный вход для:', data.data.user);
        this.setTokens(data.data.accessToken, data.data.refreshToken);
        this.currentUser = data.data.user;
        this.updateUI();
        this.showNotification(`Добро пожаловать, ${data.data.user.first_name}!`, 'success');
        this.closeAuthModal();
      } else {
        console.log('AuthSystem: Ошибка входа:', data.message);
        this.showNotification(data.message || 'Неверные учетные данные', 'error');
      }
    } catch (error) {
      console.error('AuthSystem: Ошибка при выполнении запроса:', error);
      this.showNotification('Ошибка соединения с сервером', 'error');
    }
  }

  async handleRegister(e) {
    e.preventDefault();
    console.log('AuthSystem: Начало процесса регистрации');
    
    const formData = new FormData(e.target);
    const registerData = {
      first_name: formData.get('first_name')?.trim(),
      last_name: formData.get('last_name')?.trim(),
      phone: formData.get('phone')?.trim(),
      email: formData.get('email')?.trim(),
      password: formData.get('password'),
      date_of_birth: formData.get('date_of_birth') || null
    };

    console.log('AuthSystem: Данные для регистрации:', {
      ...registerData,
      password: '***'
    });

    // Простая валидация
    if (!registerData.first_name || !registerData.last_name || !registerData.phone || 
        !registerData.email || !registerData.password) {
      this.showNotification('Заполните все обязательные поля', 'error');
      return;
    }

    if (registerData.password.length < 6) {
      this.showNotification('Пароль должен быть не менее 6 символов', 'error');
      return;
    }

    try {
      console.log('AuthSystem: Отправляем запрос на /api/register');
      
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(registerData)
      });

      console.log('AuthSystem: Получен ответ регистрации:', response.status);

      const data = await response.json();
      console.log('AuthSystem: Данные ответа регистрации:', data);

      if (data.success) {
        console.log('AuthSystem: Успешная регистрация для:', data.data.user);
        
        // НЕ авторизуем автоматически, показываем сообщение
        this.showNotification('Регистрация прошла успешно! Теперь войдите в систему.', 'success');
        this.closeAuthModal();
        
        // Очищаем форму регистрации
        e.target.reset();
        
        // Переключаемся на форму входа через 2 секунды
        setTimeout(() => {
          this.showAuthModal('login');
          // Предзаполняем email в форме входа
          const loginEmailField = document.getElementById('loginEmail');
          if (loginEmailField && registerData.email) {
            loginEmailField.value = registerData.email;
          }
        }, 2000);
        
      } else {
        console.log('AuthSystem: Ошибка регистрации:', data.message);
        this.showNotification(data.message, 'error');
      }
    } catch (error) {
      console.error('AuthSystem: Ошибка при регистрации:', error);
      this.showNotification('Ошибка соединения с сервером', 'error');
    }
  }

  async loadProfile() {
    console.log('AuthSystem: Загрузка профиля пользователя');
    const response = await this.authenticatedFetch('/api/auth/profile');
    const data = await response.json();
    
    if (data.success) {
      this.currentUser = data.data.user;
      console.log('AuthSystem: Профиль загружен:', this.currentUser);
    } else {
      throw new Error(data.message);
    }
  }

  async authenticatedFetch(url, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...options.headers
    };

    if (this.accessToken) {
      headers.Authorization = `Bearer ${this.accessToken}`;
    }

    let response = await fetch(url, {
      ...options,
      headers
    });

    // Если токен истек, пытаемся обновить
    if (response.status === 401 && this.refreshToken) {
      console.log('AuthSystem: Токен истек, обновляем');
      const refreshed = await this.refreshAccessToken();
      if (refreshed && this.accessToken) {
        headers.Authorization = `Bearer ${this.accessToken}`;
        response = await fetch(url, {
          ...options,
          headers
        });
      }
    }

    return response;
  }

  async refreshAccessToken() {
    try {
      console.log('AuthSystem: Обновление токена доступа');
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken })
      });

      const data = await response.json();

      if (data.success) {
        this.setTokens(data.data.accessToken, data.data.refreshToken);
        console.log('AuthSystem: Токен обновлен');
        return true;
      } else {
        console.log('AuthSystem: Не удалось обновить токен');
        this.logout();
        return false;
      }
    } catch (error) {
      console.error('AuthSystem: Ошибка обновления токена:', error);
      this.logout();
      return false;
    }
  }

  setTokens(accessToken, refreshToken) {
    console.log('AuthSystem: Сохранение токенов');
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
  }

  async logout() {
    console.log('AuthSystem: Выход из системы');
    try {
      if (this.refreshToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: this.refreshToken })
        });
      }
    } catch (error) {
      console.error('AuthSystem: Ошибка при выходе:', error);
    }

    this.accessToken = null;
    this.refreshToken = null;
    this.currentUser = null;
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    this.updateUI();
    this.showNotification('Вы вышли из системы', 'info');
  }

  updateUI() {
    console.log('AuthSystem: Обновление интерфейса');
    const authButtons = document.getElementById('authButtons');
    const userInfo = document.getElementById('userInfo');
    
    if (this.currentUser) {
      console.log('AuthSystem: Показываем информацию о пользователе');
      if (authButtons) authButtons.style.display = 'none';
      if (userInfo) {
        userInfo.style.display = 'block';
        userInfo.innerHTML = `
          <div class="user-greeting">
            <span>Добро пожаловать, ${this.escape(this.currentUser.first_name)}! (${this.currentUser.role})</span>
            <button class="btn btn-secondary btn-sm logout-btn">Выйти</button>
          </div>
        `;
      }

      // Обновляем форму записи для авторизованных пользователей
      this.updateBookingForm();
    } else {
      console.log('AuthSystem: Показываем кнопки авторизации');
      if (authButtons) authButtons.style.display = 'block';
      if (userInfo) userInfo.style.display = 'none';
      this.clearBookingForm();
    }
  }

  updateBookingForm() {
    const nameField = document.getElementById('clientName');
    const phoneField = document.getElementById('clientPhone');
    const emailField = document.getElementById('clientEmail');
    
    if (this.currentUser && this.currentUser.userType === 'client') {
      console.log('AuthSystem: Заполняем форму данными клиента');
      if (nameField) {
        nameField.value = `${this.currentUser.first_name} ${this.currentUser.last_name}`;
        nameField.readOnly = true;
        nameField.style.backgroundColor = '#f8f9fa';
      }
      if (phoneField) {
        phoneField.value = this.currentUser.phone;
        phoneField.readOnly = true;
        phoneField.style.backgroundColor = '#f8f9fa';
      }
      if (emailField) {
        emailField.value = this.currentUser.email || '';
        emailField.readOnly = true;
        emailField.style.backgroundColor = '#f8f9fa';
      }

      // Добавляем подсказку
      const formContainer = document.querySelector('.booking-form');
      if (formContainer && !document.getElementById('authNotice')) {
        const notice = document.createElement('div');
        notice.id = 'authNotice';
        notice.className = 'auth-notice';
        notice.innerHTML = '<i class="fas fa-check-circle"></i> Вы авторизованы. Ваши данные заполнены автоматически.';
        formContainer.insertBefore(notice, formContainer.firstChild);
      }
    }
  }

  clearBookingForm() {
    const nameField = document.getElementById('clientName');
    const phoneField = document.getElementById('clientPhone');
    const emailField = document.getElementById('clientEmail');
    
    if (nameField) {
      nameField.value = '';
      nameField.readOnly = false;
      nameField.style.backgroundColor = '';
    }
    if (phoneField) {
      phoneField.value = '';
      phoneField.readOnly = false;
      phoneField.style.backgroundColor = '';
    }
    if (emailField) {
      emailField.value = '';
      emailField.readOnly = false;
      emailField.style.backgroundColor = '';
    }

    // Убираем уведомление
    const notice = document.getElementById('authNotice');
    if (notice) {
      notice.remove();
    }
  }

  showAuthModal(mode = 'login') {
    console.log('AuthSystem: Показ модального окна авторизации:', mode);
    const modal = document.getElementById('authModal');
    
    if (modal) {
      modal.classList.add('show');
      this.switchAuthTab(mode);
    }
  }

  closeAuthModal() {
    console.log('AuthSystem: Закрытие модального окна авторизации');
    const modal = document.getElementById('authModal');
    if (modal) {
      modal.classList.remove('show');
    }
  }

  switchAuthTab(mode) {
    console.log('AuthSystem: Переключение таба:', mode);
    const loginForm = document.getElementById('loginFormContainer');
    const registerForm = document.getElementById('registerFormContainer');
    const loginTab = document.getElementById('loginTab');
    const registerTab = document.getElementById('registerTab');

    if (mode === 'login') {
      if (loginForm) loginForm.style.display = 'block';
      if (registerForm) registerForm.style.display = 'none';
      if (loginTab) loginTab.classList.add('active');
      if (registerTab) registerTab.classList.remove('active');
    } else {
      if (loginForm) loginForm.style.display = 'none';
      if (registerForm) registerForm.style.display = 'block';
      if (loginTab) loginTab.classList.remove('active');
      if (registerTab) registerTab.classList.add('active');
    }
  }

  showNotification(message, type = 'info') {
    console.log('AuthSystem: Показ уведомления:', type, message);
    if (window.barbershopApp && typeof window.barbershopApp.showNotification === 'function') {
      window.barbershopApp.showNotification(message, type);
    } else {
      // Fallback уведомления
      const container = document.getElementById('notifications') || document.body;
      const notification = document.createElement('div');
      notification.className = `notification ${type}`;
      notification.style.cssText = `
        position: fixed; top: 20px; right: 20px; z-index: 9999;
        padding: 15px 20px; border-radius: 10px; color: white; font-weight: bold;
        background: ${type === 'error' ? '#dc3545' : type === 'success' ? '#28a745' : '#17a2b8'};
        box-shadow: 0 5px 20px rgba(0,0,0,0.2);
      `;
      notification.textContent = message;
      container.appendChild(notification);
      setTimeout(() => notification.remove(), 5000);
    }
  }

  escape(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Публичные методы
  isAuthenticated() {
    return !!this.currentUser;
  }

  hasRole(role) {
    return this.currentUser && this.currentUser.role === role;
  }

  getCurrentUser() {
    return this.currentUser;
  }
}

// Инициализация системы аутентификации
document.addEventListener('DOMContentLoaded', () => {
  console.log('Инициализация системы авторизации...');
  window.authSystem = new AuthSystem();
});
