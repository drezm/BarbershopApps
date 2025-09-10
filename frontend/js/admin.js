// Админ панель для управления записями и клиентами (без inline-обработчиков, с делегированием событий)
class AdminApp {
  constructor() {
    this.currentTab = 'bookings';
    this.bookings = [];
    this.clients = [];
    this.$bookingsList = null;
    this.$clientsList = null;
    this.init();
  }

  init() {
    this.cacheDom();
    this.bindUiEvents();
    this.bindDelegatedEvents();
    this.loadData();
  }

  cacheDom() {
    this.$bookingsList = document.getElementById('bookingsList');
    this.$clientsList = document.getElementById('clientsList');
    this.$statusFilter = document.getElementById('statusFilter');
    this.$dateFilter = document.getElementById('dateFilter');
    this.$clientSearch = document.getElementById('clientSearch');
  }

  bindUiEvents() {
    // Переключение вкладок "Записи/Клиенты"
    document.querySelectorAll('.admin-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.dataset.tab;
        this.switchTab(tab);
      });
    });

    // Фильтры
    if (this.$statusFilter) {
      this.$statusFilter.addEventListener('change', () => this.filterBookings());
    }
    if (this.$dateFilter) {
      this.$dateFilter.addEventListener('change', () => this.filterBookings());
    }
    if (this.$clientSearch) {
      this.$clientSearch.addEventListener('input', () => this.searchClients());
    }
  }

  bindDelegatedEvents() {
    // Делегирование кликов по кнопкам в списке записей
    if (this.$bookingsList) {
      this.$bookingsList.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;

        const id = Number(btn.dataset.id);
        if (!id) return;

        if (btn.classList.contains('js-complete')) {
          this.updateBookingStatus(id, 'completed');
        } else if (btn.classList.contains('js-cancel')) {
          this.updateBookingStatus(id, 'cancelled');
        } else if (btn.classList.contains('js-details')) {
          this.showBookingDetails(id);
        }
      });
    }

    // Делегирование кликов по кнопкам в списке клиентов
    if (this.$clientsList) {
      this.$clientsList.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;

        const id = Number(btn.dataset.id);
        if (!id) return;

        if (btn.classList.contains('js-client-history')) {
          this.showClientBookings(id);
        } else if (btn.classList.contains('js-client-edit')) {
          this.editClient(id);
        }
      });
    }
  }

  switchTab(tabName) {
    document.querySelectorAll('.admin-tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.admin-tab').forEach(tab => tab.classList.remove('active'));

    const btn = document.querySelector(`[data-tab="${tabName}"]`);
    const tab = document.getElementById(`admin-${tabName}`);
    if (btn) btn.classList.add('active');
    if (tab) tab.classList.add('active');

    this.currentTab = tabName;
    this.loadData();
  }

  async loadData() {
    if (this.currentTab === 'bookings') {
      await this.loadBookings();
    } else if (this.currentTab === 'clients') {
      await this.loadClients();
    }
  }

  async loadBookings() {
    try {
      const res = await fetch('/api/bookings');
      const data = await res.json();
      if (data.success) {
        this.bookings = data.data;
        this.displayBookings(this.bookings);
      } else {
        this.renderError(this.$bookingsList, 'Ошибка загрузки записей');
      }
    } catch (e) {
      console.error('Ошибка загрузки записей:', e);
      this.renderError(this.$bookingsList, 'Ошибка загрузки записей');
    }
  }

  async loadClients() {
    try {
      const res = await fetch('/api/clients');
      const data = await res.json();
      if (data.success) {
        // Учёт возможной пагинации
        this.clients = Array.isArray(data.data) ? data.data : (data.data.data || []);
        this.displayClients(this.clients);
      } else {
        this.renderError(this.$clientsList, 'Ошибка загрузки клиентов');
      }
    } catch (e) {
      console.error('Ошибка загрузки клиентов:', e);
      this.renderError(this.$clientsList, 'Ошибка загрузки клиентов');
    }
  }

  displayBookings(bookings) {
    const c = this.$bookingsList;
    if (!c) return;

    if (!bookings || bookings.length === 0) {
      c.innerHTML = '<p class="text-center">Записи не найдены</p>';
      return;
    }

    c.innerHTML = bookings.map(b => `
      <div class="booking-item">
        <div class="booking-info">
          <h4>${this.escape(`${b.client_first_name} ${b.client_last_name}`)}</h4>
          <div class="booking-details">
            <p><strong>Услуга:</strong> ${this.escape(b.service_name)}</p>
            <p><strong>Мастер:</strong> ${this.escape(`${b.master_first_name} ${b.master_last_name}`)}</p>
            <p><strong>Дата и время:</strong> ${this.formatDate(b.booking_date)} в ${this.escape(b.booking_time)}</p>
            <p><strong>Стоимость:</strong> ${this.escape(String(b.total_price))} ₽</p>
            <p><strong>Телефон:</strong> ${this.escape(b.client_phone || '')}</p>
            ${b.notes ? `<p><strong>Примечания:</strong> ${this.escape(b.notes)}</p>` : ''}
          </div>
        </div>
        <div class="booking-actions">
          <span class="status ${this.escape(b.status)}">${this.getStatusText(b.status)}</span>
          <div class="actions">
            ${b.status === 'confirmed' ? `
              <button class="btn btn-success btn-sm js-complete" data-id="${b.booking_id}">Завершить</button>
              <button class="btn btn-danger btn-sm js-cancel" data-id="${b.booking_id}">Отменить</button>
            ` : ''}
            <button class="btn btn-secondary btn-sm js-details" data-id="${b.booking_id}">Детали</button>
          </div>
        </div>
      </div>
    `).join('');
  }

  displayClients(clients) {
    const c = this.$clientsList;
    if (!c) return;

    if (!clients || clients.length === 0) {
      c.innerHTML = '<p class="text-center">Клиенты не найдены</p>';
      return;
    }

    c.innerHTML = clients.map(cl => `
      <div class="client-item">
        <div class="client-info">
          <h4>${this.escape(`${cl.first_name} ${cl.last_name}`)}</h4>
          <div class="client-details">
            <p><strong>Телефон:</strong> ${this.escape(cl.phone || '')}</p>
            ${cl.email ? `<p><strong>Email:</strong> ${this.escape(cl.email)}</p>` : ''}
            ${cl.date_of_birth ? `<p><strong>Дата рождения:</strong> ${this.formatDate(cl.date_of_birth)}</p>` : ''}
            <p><strong>Зарегистрирован:</strong> ${this.formatDate(cl.created_at)}</p>
          </div>
        </div>
        <div class="client-actions">
          <button class="btn btn-secondary btn-sm js-client-history" data-id="${cl.client_id}">История записей</button>
          <button class="btn btn-secondary btn-sm js-client-edit" data-id="${cl.client_id}">Редактировать</button>
        </div>
      </div>
    `).join('');
  }

  filterBookings() {
    const status = this.$statusFilter?.value || '';
    const date = this.$dateFilter?.value || '';

    let list = this.bookings.slice();
    if (status) list = list.filter(b => b.status === status);
    if (date) list = list.filter(b => b.booking_date === date);

    this.displayBookings(list);
  }

  searchClients() {
    const q = (this.$clientSearch?.value || '').toLowerCase().trim();
    if (!q) {
      this.displayClients(this.clients);
      return;
    }
    const filtered = this.clients.filter(c =>
      (c.first_name || '').toLowerCase().includes(q) ||
      (c.last_name || '').toLowerCase().includes(q) ||
      (c.phone || '').includes(q) ||
      ((c.email || '').toLowerCase().includes(q))
    );
    this.displayClients(filtered);
  }

  async updateBookingStatus(bookingId, newStatus) {
    try {
      const res = await fetch(`/api/bookings/${bookingId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (data.success) {
        window.barbershopApp?.showNotification('Статус записи обновлен', 'success');
        await this.loadBookings();
      } else {
        window.barbershopApp?.showNotification(data.message || 'Ошибка обновления статуса', 'error');
      }
    } catch (e) {
      console.error('Ошибка обновления статуса:', e);
      window.barbershopApp?.showNotification('Ошибка обновления статуса', 'error');
    }
  }

  async showBookingDetails(bookingId) {
    try {
      const res = await fetch(`/api/bookings/${bookingId}`);
      const data = await res.json();
      if (!data.success) {
        window.barbershopApp?.showNotification('Ошибка загрузки деталей записи', 'error');
        return;
      }
      const b = data.data;
      const content = `
        <div class="booking-details-modal">
          <p><strong>ID записи:</strong> ${this.escape(String(b.booking_id))}</p>
          <p><strong>Клиент:</strong> ${this.escape(`${b.client_first_name} ${b.client_last_name}`)}</p>
          <p><strong>Телефон:</strong> ${this.escape(b.client_phone || '')}</p>
          <p><strong>Услуга:</strong> ${this.escape(b.service_name)}</p>
          <p><strong>Длительность:</strong> ${this.escape(String(b.duration_minutes))} мин</p>
          <p><strong>Мастер:</strong> ${this.escape(`${b.master_first_name} ${b.master_last_name}`)}</p>
          <p><strong>Дата:</strong> ${this.formatDate(b.booking_date)}</p>
          <p><strong>Время:</strong> ${this.escape(`${b.booking_time} - ${b.end_time}`)}</p>
          <p><strong>Стоимость:</strong> ${this.escape(String(b.total_price))} ₽</p>
          <p><strong>Статус:</strong> <span class="status ${this.escape(b.status)}">${this.getStatusText(b.status)}</span></p>
          ${b.notes ? `<p><strong>Примечания:</strong> ${this.escape(b.notes)}</p>` : ''}
          <p><strong>Создано:</strong> ${this.formatDateTime(b.created_at)}</p>
          <p><strong>Обновлено:</strong> ${this.formatDateTime(b.updated_at)}</p>
        </div>
      `;
      window.barbershopApp?.showModal('Детали записи', content);
    } catch (e) {
      console.error('Ошибка загрузки деталей записи:', e);
      window.barbershopApp?.showNotification('Ошибка загрузки деталей записи', 'error');
    }
  }

  async showClientBookings(clientId) {
    try {
      const res = await fetch(`/api/clients/${clientId}/bookings`);
      const data = await res.json();
      if (!data.success) {
        window.barbershopApp?.showNotification('Ошибка загрузки истории записей', 'error');
        return;
      }
      const bookings = data.data;
      const content = `
        <div class="client-bookings-modal">
          <h3>История записей клиента</h3>
          ${bookings.length > 0 ? bookings.map(b => `
            <div class="booking-history-item">
              <p><strong>${this.escape(b.service_name)}</strong></p>
              <p>Мастер: ${this.escape(`${b.master_first_name} ${b.master_last_name}`)}</p>
              <p>Дата: ${this.formatDate(b.booking_date)} в ${this.escape(b.booking_time)}</p>
              <p>Статус: <span class="status ${this.escape(b.status)}">${this.getStatusText(b.status)}</span></p>
              <p>Стоимость: ${this.escape(String(b.total_price))} ₽</p>
              <hr>
            </div>
          `).join('') : '<p>У клиента пока нет записей</p>'}
        </div>
      `;
      window.barbershopApp?.showModal('История записей', content);
    } catch (e) {
      console.error('Ошибка загрузки истории записей:', e);
      window.barbershopApp?.showNotification('Ошибка загрузки истории записей', 'error');
    }
  }

  editClient(clientId) {
    window.barbershopApp?.showModal('Редактирование клиента', `
      <p>Функция редактирования клиентов в разработке</p>
      <p>ID клиента: ${this.escape(String(clientId))}</p>
    `);
  }

  // Вспомогательные методы
  formatDate(dateString) {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('ru-RU');
  }

  formatDateTime(dateString) {
    if (!dateString) return '';
    return new Date(dateString).toLocaleString('ru-RU');
  }

  getStatusText(status) {
    const map = {
      confirmed: 'Подтверждена',
      completed: 'Завершена',
      cancelled: 'Отменена',
      no_show: 'Не пришел'
    };
    return map[status] || status;
  }

  renderError(container, message) {
    if (!container) return;
    container.innerHTML = `<p class="text-center">${this.escape(message)}</p>`;
  }

  escape(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

// Инициализация после загрузки DOM
document.addEventListener('DOMContentLoaded', () => {
  window.adminApp = new AdminApp();
});
