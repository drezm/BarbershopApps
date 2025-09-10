// =====================
// Вспомогательные функции (без inline и совместимо с CSP)
// =====================

// Нормализация телефона в E.164 для РФ (+7XXXXXXXXXX)
function normalizePhoneRU(raw) {
  if (!raw) return '';
  const digits = String(raw).replace(/\D/g, ''); // убираем все нецифровые символы
  let num = digits;
  // РФ: если ввод был с 8XXXXXXXXXX, приводим к 7XXXXXXXXXX
  if (digits.length === 11 && digits.startsWith('8')) {
    num = '7' + digits.slice(1);
  }
  // Если уже 7XXXXXXXXXX (11 цифр), добавляем "+"
  if (num.length === 11 && num.startsWith('7')) {
    return '+' + num; // +7XXXXXXXXXX
  }
  // Если уже корректный международный формат — пропускаем
  const trimmed = String(raw).replace(/\s+/g, '');
  if (/^\+[1-9]\d{1,14}$/.test(trimmed)) return trimmed; // E.164
  // Fallback: добавляем "+" к очищенным цифрам
  return '+' + num;
}

class BarbershopApp {
  constructor() {
    this.currentSection = 'booking';
    this.services = [];
    this.masters = [];
    this.selectedTimeSlot = null;
    this.init();
  }

  init() {
    this.bindEvents();
    this.loadInitialData();
    this.setMinDate();
  }

  bindEvents() {
    // Навигация
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.switchSection(e.currentTarget.dataset.section);
      });
    });

    // Формы/поля
    const form = document.getElementById('bookingForm');
    if (form) form.addEventListener('submit', this.handleBookingSubmit.bind(this)); // обработка отправки формы

    const serviceSelect = document.getElementById('serviceSelect');
    if (serviceSelect) serviceSelect.addEventListener('change', this.handleServiceChange.bind(this));

    const masterSelect = document.getElementById('masterSelect');
    if (masterSelect) masterSelect.addEventListener('change', this.handleMasterChange.bind(this));

    const bookingDate = document.getElementById('bookingDate');
    if (bookingDate) bookingDate.addEventListener('change', this.handleDateChange.bind(this));

    // Модалка
    const closeBtn = document.querySelector('.close');
    if (closeBtn) {
      closeBtn.addEventListener('click', this.closeModal.bind(this));
    }
    const modal = document.getElementById('modal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target.id === 'modal') this.closeModal();
      });
    }
  }

  switchSection(sectionName) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

    const section = document.getElementById(sectionName);
    const navBtn = document.querySelector(`[data-section="${sectionName}"]`);
    if (section) section.classList.add('active');
    if (navBtn) navBtn.classList.add('active');

    this.currentSection = sectionName;
    this.loadSectionData(sectionName);
  }

  async loadSectionData(section) {
    if (section === 'services') {
      await this.loadServices();
    } else if (section === 'masters') {
      await this.loadMasters();
    } else if (section === 'admin') {
      if (window.adminApp && typeof window.adminApp.loadData === 'function') {
        window.adminApp.loadData();
      }
    }
  }

  async loadInitialData() {
    try {
      await Promise.all([this.loadServices(), this.loadMasters()]);
      this.populateSelects();
    } catch (err) {
      console.error('Ошибка загрузки данных:', err);
      this.showNotification('Ошибка загрузки данных', 'error');
    }
  }

  async loadServices() {
    try {
      const res = await fetch('/api/services');
      const data = await res.json();
      if (data.success) {
        this.services = data.data || [];
        this.displayServices();
      }
    } catch (err) {
      console.error('Ошибка загрузки услуг:', err);
    }
  }

  async loadMasters() {
    try {
      const res = await fetch('/api/masters');
      const data = await res.json();
      if (data.success) {
        this.masters = data.data || [];
        this.displayMasters();
      }
    } catch (err) {
      console.error('Ошибка загрузки мастеров:', err);
    }
  }

  displayServices() {
    const container = document.getElementById('servicesList');
    if (!container) return;

    if (!this.services.length) {
      container.innerHTML = '<p class="text-center">Услуги не найдены</p>';
      return;
    }

    container.innerHTML = this.services.map(service => `
      <div class="service-card">
        <h3>${this.escape(service.service_name)}</h3>
        <p>${this.escape(service.description || 'Описание отсутствует')}</p>
        <div class="price">${this.escape(String(service.price))} ₽</div>
        <div class="duration"><i class="fas fa-clock"></i> ${this.escape(String(service.duration_minutes))} мин</div>
      </div>
    `).join('');
  }

  displayMasters() {
    const container = document.getElementById('mastersList');
    if (!container) return;

    if (!this.masters.length) {
      container.innerHTML = '<p class="text-center">Мастера не найдены</p>';
      return;
    }

    container.innerHTML = this.masters.map(master => `
      <div class="master-card">
        <h3>${this.escape(`${master.first_name} ${master.last_name}`)}</h3>
        <div class="specialization">${this.escape(master.specialization || 'Универсальный мастер')}</div>
        <div class="rating">
          ${this.generateStars(master.rating || 0)}
          <span>${this.escape(String(master.rating || '0.0'))}</span>
        </div>
        <p><strong>Опыт:</strong> ${this.escape(String(master.experience_years || 0))} лет</p>
        <p><strong>Телефон:</strong> ${this.escape(master.phone || '')}</p>
      </div>
    `).join('');
  }

  generateStars(rating) {
    const stars = [];
    const full = Math.floor(rating || 0);
    const hasHalf = (rating || 0) % 1 !== 0;

    for (let i = 0; i < full; i++) stars.push('<i class="fas fa-star"></i>');
    if (hasHalf) stars.push('<i class="fas fa-star-half-alt"></i>');
    for (let i = 0; i < 5 - Math.ceil(rating || 0); i++) stars.push('<i class="far fa-star"></i>');
    return stars.join('');
  }

  populateSelects() {
    const serviceSelect = document.getElementById('serviceSelect');
    const masterSelect = document.getElementById('masterSelect');
    if (!serviceSelect || !masterSelect) return;

    serviceSelect.innerHTML = '<option value="">Выберите услугу</option>';
    this.services.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.service_id;
      opt.textContent = `${s.service_name} (${s.price}₽, ${s.duration_minutes}мин)`;
      serviceSelect.appendChild(opt);
    });

    masterSelect.innerHTML = '<option value="">Выберите мастера</option>';
    this.masters.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.master_id;
      opt.textContent = `${m.first_name} ${m.last_name}`;
      masterSelect.appendChild(opt);
    });
  }

  setMinDate() {
    const dateInput = document.getElementById('bookingDate');
    if (!dateInput) return;
    const today = new Date().toISOString().split('T');
    dateInput.min = today;
  }

  async handleServiceChange() {
    const serviceId = document.getElementById('serviceSelect').value;
    if (!serviceId) return;

    // Обновляем список мастеров по выбранной услуге
    try {
      const res = await fetch(`/api/masters/service/${serviceId}`);
      const data = await res.json();
      if (data.success) {
        const masterSelect = document.getElementById('masterSelect');
        masterSelect.innerHTML = '<option value="">Выберите мастера</option>';
        data.data.forEach(master => {
          const opt = document.createElement('option');
          opt.value = master.master_id;
          opt.textContent = `${master.first_name} ${master.last_name} (★${master.rating})`;
          masterSelect.appendChild(opt);
        });
      }
    } catch (err) {
      console.error('Ошибка загрузки мастеров для услуги:', err);
    }

    this.updateAvailableSlots();
  }

  handleMasterChange() {
    this.updateAvailableSlots();
  }

  handleDateChange() {
    this.updateAvailableSlots();
  }

  async updateAvailableSlots() {
    const serviceId = document.getElementById('serviceSelect').value;
    const masterId = document.getElementById('masterSelect').value;
    const date = document.getElementById('bookingDate').value;
    const slotsContainer = document.getElementById('timeSlots');

    if (!slotsContainer) return;

    if (!serviceId || !masterId || !date) {
      slotsContainer.innerHTML = '<p class="no-slots">Выберите услугу, мастера и дату для отображения доступного времени</p>';
      return;
    }

    slotsContainer.innerHTML = '<p class="loading">Загружаем доступное время...</p>';

    try {
      const res = await fetch(`/api/bookings/available-slots?master_id=${masterId}&date=${date}&service_id=${serviceId}`);
      const data = await res.json();

      if (data.success && Array.isArray(data.data) && data.data.length > 0) {
        slotsContainer.innerHTML = data.data.map(slot => `
          <div class="time-slot" data-time="${slot.start_time}">${slot.start_time}</div>
        `).join('');

        // Выбор слота — без inline
        slotsContainer.querySelectorAll('.time-slot').forEach(slot => {
          slot.addEventListener('click', (e) => {
            slotsContainer.querySelectorAll('.time-slot').forEach(s => s.classList.remove('selected'));
            e.currentTarget.classList.add('selected');
            this.selectedTimeSlot = e.currentTarget.dataset.time;
          });
        });
      } else {
        slotsContainer.innerHTML = '<p class="no-slots">На выбранную дату нет доступного времени</p>';
      }
    } catch (err) {
      console.error('Ошибка загрузки доступного времени:', err);
      slotsContainer.innerHTML = '<p class="no-slots">Ошибка загрузки доступного времени</p>';
    }
  }

  async handleBookingSubmit(e) {
    e.preventDefault(); // управляем отправкой формы вручную

    if (!this.selectedTimeSlot) {
      this.showNotification('Пожалуйста, выберите время записи', 'error');
      return;
    }

    // Считываем поля формы
    const nameInput   = document.getElementById('clientName');
    const phoneInput  = document.getElementById('clientPhone');
    const emailInput  = document.getElementById('clientEmail');
    const serviceId   = parseInt(document.getElementById('serviceSelect').value, 10);
    const masterId    = parseInt(document.getElementById('masterSelect').value, 10);
    const bookingDate = document.getElementById('bookingDate').value;
    const bookingTime = this.selectedTimeSlot;
    const notes       = document.getElementById('bookingNotes').value;

    const clientName = (nameInput?.value || '').trim();
    const rawPhone   = (phoneInput?.value || '').trim();
    const email      = (emailInput?.value || '').trim();

    // Нормализация телефона для соответствия E.164
    const normalizedPhone = normalizePhoneRU(rawPhone);

    try {
      // Создаём/находим клиента
      const clientId = await this.findOrCreateClient({
        client_name: clientName,
        client_phone: normalizedPhone, // отправляем нормализованный номер
        client_email: email
      });

      if (!clientId) {
        this.showNotification('Ошибка создания клиента', 'error');
        return;
      }

      // Создаём запись
      const bookingResponse = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          service_id: serviceId,
          master_id: masterId,
          booking_date: bookingDate,
          booking_time: bookingTime,
          notes
        })
      });

      const bookingData = await bookingResponse.json();

      if (bookingData.success) {
        this.showNotification('Запись успешно создана!', 'success');
        this.resetBookingForm();
        this.updateAvailableSlots(); // обновить слоты после записи
      } else {
        this.showNotification(bookingData.message || 'Ошибка создания записи', 'error');
      }
    } catch (err) {
      console.error('Ошибка создания записи:', err);
      this.showNotification('Ошибка создания записи', 'error');
    }
  }

  async findOrCreateClient(formData) {
    // Разделяем имя на имя и фамилию
    const parts = formData.client_name.split(' ').filter(Boolean);
    const firstName = parts || '';
    const lastName  = parts.slice(1).join(' ');

    try {
      // Пытаемся создать клиента
      const resp = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          phone: formData.client_phone, // уже нормализован
          email: formData.client_email
        })
      });
      const data = await resp.json();

      if (data.success) {
        return data.data.client_id;
      } else if (data.message && data.message.includes('уже существует')) {
        // Клиент уже есть — находим по телефону (в том же нормализованном виде)
        const searchResp = await fetch(`/api/clients?search=${encodeURIComponent(formData.client_phone)}`);
        const searchData = await searchResp.json();
        if (searchData.success && Array.isArray(searchData.data) && searchData.data.length > 0) {
          return searchData.data.client_id;
        }
      }
    } catch (err) {
      console.error('Ошибка работы с клиентом:', err);
    }

    return null;
  }

  resetBookingForm() {
    const form = document.getElementById('bookingForm');
    if (form) form.reset();
    this.selectedTimeSlot = null;
    const slotsContainer = document.getElementById('timeSlots');
    if (slotsContainer) {
      slotsContainer.innerHTML = '<p class="no-slots">Выберите услугу, мастера и дату для отображения доступного времени</p>';
    }
    this.setMinDate();
  }

  showNotification(message, type = 'info') {
    const container = document.getElementById('notifications');
    if (!container) return;

    const note = document.createElement('div');
    note.className = `notification ${type}`;
    note.innerHTML = `
      <strong>${type === 'error' ? 'Ошибка' : type === 'success' ? 'Успех' : 'Информация'}</strong>
      <p>${this.escape(message)}</p>
    `;
    container.appendChild(note);
    setTimeout(() => note.remove(), 5000);
  }

  showModal(title, content) {
    const modal = document.getElementById('modal');
    const body  = document.getElementById('modalBody');
    if (!modal || !body) return;

    body.innerHTML = `<h2>${this.escape(title)}</h2>${content}`;
    modal.classList.add('show');
  }

  closeModal() {
    const modal = document.getElementById('modal');
    if (modal) modal.classList.remove('show');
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

// Инициализация после загрузки DOM (без inline)
document.addEventListener('DOMContentLoaded', () => {
  window.barbershopApp = new BarbershopApp();
});
