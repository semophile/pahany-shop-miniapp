# Паханы

Отдельное приложение от Kirka Store. Рабочий URL: https://89-22-229-205.sslip.io/
Бот: https://t.me/pahanistore_bot

Откройте бота → Старт → Магазин. Администратор 839767456 может отправить /admin и пересылать посты с фотографиями боту в личку. Копирование текста без признаков пересылки не импортирует товар. Канальные обновления игнорируются.

Первая строка становится названием. Описание, состояние и замеры сохраняются. Размер/size распознаются отдельно. Цена понимает ₽, Р, руб/руб./рубля/рублей, RUB/RUR; первую рублёвую сумму использует как основную, дополнительные условия сохраняет. Для примера автора 2300Р / 80BYN одна — цена 2300 ₽; 3800Р / 131BYN обе сразу остаётся в описании. Для разных товаров в одном посте после импорта отредактируйте или разделите карточку через /admin: бот создаёт одну карточку на пост/альбом.

Повторная пересылка не перезаписывает ручные правки. Альбомы сохраняют до 10 фото. SOLD задаётся администратором. Фото находятся на VPS в /opt/pahany/data/uploads; база /opt/pahany/data/pahany.sqlite.

## Локальный запуск

```powershell
pnpm install
pnpm build
pnpm db:migrate
pnpm start
```

В .env требуются APP_URL (HTTPS origin), DATABASE_PATH, BOT_TOKEN, BOT_USERNAME, ADMIN_TELEGRAM_IDS, TELEGRAM_WEBHOOK_SECRET. Для локального запуска задайте PORT=4177 и HOST=127.0.0.1. Не копируйте настройки или БД исходного Kirka Store. `pnpm dev` запускает только frontend без backend: используйте собранный Node server для полного приложения.

Проверки: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:node`.

## Telegram

Menu button и webhook настроены через Bot API. allowed_updates — только message. Открытие в Mini App через кнопку Магазин уже работает. Main Mini App в BotFather пока не включён; поэтому ссылки товара — обычные HTTPS URL. После настройки Main Mini App можно включить MAIN_MINI_APP=true в серверном env для Telegram startapp-ссылок.

Для Main Mini App владелец в @BotFather выбирает @pahanistore_bot → Bot Settings → Configure Mini App → Enable Mini App и задаёт https://89-22-229-205.sslip.io/ . Это дополнительная кнопка открытия в профиле бота.

## Развёртывание

Новый VPS: отдельные /opt/pahany, пользователь pahany, сервис pahany.service, backend 127.0.0.1:3010. SSL и reverse proxy — Caddy. Провижининг ориентирован на пустой VPS; повторно его не запускайте на сервере с чужими сервисами. `scripts/deploy-vps.py` обновляет только подготовленный проект, сохраняет data, применяет проверяемые миграции и перезапускает сервис. SSH параметры читает из игнорируемого .env.ssh. Перед дальнейшими обновлениями сохраняйте backup кода и WAL-safe backup базы.

Инфраструктурные источники: [Node.js](https://nodejs.org/en/download), [официальная установка Caddy на Ubuntu](https://caddyserver.com/docs/install#debian-ubuntu-raspbian).
`Main Mini App` настраивается владельцем по [официальной инструкции Telegram](https://core.telegram.org/bots/webapps#launching-the-main-mini-app).
