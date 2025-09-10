# Инструкция по установке и настройке

## Системные требования

### Программное обеспечение
- **Node.js** >= 16.0.0
- **PostgreSQL** >= 12.0
- **npm** (поставляется с Node.js)
- **Git** (для клонирования репозитория)

### Рекомендуемые инструменты
- **pgAdmin 4** - для управления PostgreSQL
- **VS Code** - для разработки
- **Postman** - для тестирования API

## Пошаговая установка

### 1. Установка Node.js

#### Windows:
1. Скачайте установщик с https://nodejs.org/
2. Запустите установщик и следуйте инструкциям
3. Проверьте установку:
   ```cmd
   node --version
   npm --version
   ```

#### macOS:
```bash
# Используя Homebrew
brew install node

# Или скачайте установщик с nodejs.org
```

#### Linux (Ubuntu/Debian):
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### 2. Установка PostgreSQL

#### Windows:
1. Скачайте установщик с https://www.postgresql.org/download/windows/
2. Запустите установщик
3. Запомните пароль для пользователя `postgres`
4. Установите порт `5432` (по умолчанию)

#### macOS:
```bash
# Используя Homebrew
brew install postgresql
brew services start postgresql
```

#### Linux (Ubuntu/Debian):
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### 3. Настройка PostgreSQL

#### Создание пользователя и базы данных:
```bash
# Подключение к PostgreSQL
sudo -u postgres psql

# Создание базы данных
CREATE DATABASE barbershop_booking;

# Создание пользователя (опционально)
CREATE USER barbershop_user WITH ENCRYPTED PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE barbershop_booking TO barbershop_user;

# Выход
\q
```

### 4. Установка проекта

#### Клонирование и установка зависимостей:
```bash
# Клонирование проекта
git clone <repository-url>
cd barbershop_booking_system

# Установка зависимостей
npm install
```

#### Настройка переменных окружения:
```bash
# Копирование файла конфигурации
cp .env.example .env

# Редактирование настроек
nano .env
```

#### Пример .env файла:
```env
# Конфигурация базы данных
DB_HOST=localhost
DB_PORT=5432
DB_NAME=barbershop_booking
DB_USER=postgres
DB_PASSWORD=your_password

# Конфигурация сервера
PORT=3000
NODE_ENV=development

# JWT секрет (для будущих версий)
JWT_SECRET=your_super_secret_key_here
JWT_EXPIRES_IN=24h

# CORS настройки
CORS_ORIGIN=http://localhost:3000
```

### 5. Инициализация базы данных

#### Автоматическая инициализация:
```bash
# Выполнение всех SQL скриптов
npm run init-db
```

#### Ручная инициализация:
```bash
# Создание схемы
psql -U postgres -d barbershop_booking -f database/schema.sql

# Загрузка тестовых данных
psql -U postgres -d barbershop_booking -f database/data.sql
```

### 6. Запуск приложения

#### Режим разработки (с автоперезагрузкой):
```bash
npm run dev
```

#### Продакшн режим:
```bash
npm start
```

### 7. Проверка работоспособности

1. Откройте браузер и перейдите по адресу: http://localhost:3000
2. Вы должны увидеть главную страницу барбершопа
3. Попробуйте создать тестовую запись
4. Проверьте админ панель

## Возможные проблемы и решения

### Проблема: "Error: connect ECONNREFUSED"
**Решение:**
- Убедитесь, что PostgreSQL запущен
- Проверьте правильность настроек в .env файле
- Проверьте доступность порта 5432

### Проблема: "Permission denied"
**Решение:**
```bash
# Настройка прав доступа к PostgreSQL
sudo -u postgres psql
ALTER USER postgres PASSWORD 'new_password';
```

### Проблема: "Port 3000 already in use"
**Решение:**
```bash
# Изменение порта в .env файле
PORT=3001

# Или завершение процесса на порту 3000
lsof -ti:3000 | xargs kill -9
```

### Проблема: "Module not found"
**Решение:**
```bash
# Переустановка зависимостей
rm -rf node_modules
rm package-lock.json
npm install
```

## Тестирование API

### Использование curl:

```bash
# Получение списка услуг
curl http://localhost:3000/api/services

# Получение списка мастеров
curl http://localhost:3000/api/masters

# Создание нового клиента
curl -X POST http://localhost:3000/api/clients \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "Иван",
    "last_name": "Петров",
    "phone": "+7-900-123-45-67",
    "email": "ivan@example.com"
  }'
```

### Использование Postman:

1. Импортируйте коллекцию API endpoints
2. Настройте базовый URL: http://localhost:3000/api
3. Тестируйте каждый endpoint

## Развертывание

### Локальное развертывание:
```bash
# Установка PM2 для управления процессами
npm install -g pm2

# Запуск приложения через PM2
pm2 start app.js --name barbershop-app
pm2 startup
pm2 save
```

### Настройка веб-сервера (Nginx):
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Резервное копирование

### Создание резервной копии БД:
```bash
pg_dump -U postgres -h localhost barbershop_booking > backup.sql
```

### Восстановление из резервной копии:
```bash
psql -U postgres -h localhost barbershop_booking < backup.sql
```

## Поддержка

При возникновении проблем:
1. Проверьте логи приложения
2. Убедитесь в правильности настроек
3. Проверьте версии установленного ПО
4. Обратитесь к документации используемых технологий

## Полезные команды

```bash
# Просмотр логов
npm run logs

# Проверка статуса БД
pg_isready -h localhost -p 5432

# Подключение к БД
psql -U postgres -h localhost -d barbershop_booking

# Просмотр процессов Node.js
ps aux | grep node

# Проверка использования портов
netstat -tulpn | grep :3000
```
