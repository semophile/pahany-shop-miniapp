# Паханы — Telegram Mini App

Магазин @pahanywear (20k подписчиков): импорт товаров из пересланных постов, разбор цены и размеров, отметка SOLD, админка в мини-аппе.

- **Открыть в Telegram:** [@pahanistore_bot](https://t.me/pahanistore_bot?startapp)
- **Стек:** React, TypeScript, Tailwind CSS, Vite; Node.js + SQLite на VPS и версия на Telegram Serverless

> Код опубликован для портфолио. Токены ботов, `.env`, базы данных, служебные файлы деплоя и сборки в репозиторий не входят.

---

## Структура

- [`vps/`](vps/) — основная версия: Node.js-сервер + SQLite + фото на VPS за Caddy. Подробности — в [vps/README.md](vps/README.md).
- [`serverless/`](serverless/) — перенос на Telegram Serverless (tgcloud): обработчики бота, endpoints и SQLite внутри платформы.
