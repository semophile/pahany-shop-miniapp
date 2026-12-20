# Состояние — 01.11.2026

Создан отдельный проект apps/pahanistore_bot штатным npm create @tgcloud/bot@0.1.1; CLI 0.2.0. Доступ к app8970352237 проверен через CLI fetch и read-only run/api.getMe, бот pahanistore_bot. Cloud revision 0, modules 0. Никакого push/migrate/webhook sync не выполнялось.

Скопированы исходники и пользовательские assets исходного приложения для адаптации. Echo handler заменён явным guard; deploy заблокирован до готовности миграции. Старый source и production-конфигурация не изменены.

Проверено в реальном runtime: нет Request/Response/URL/URLSearchParams/AbortSignal/btoa/atob/Buffer, есть crypto.subtle/randomUUID и TextEncoder/TextDecoder. SQL json_each работает. BEGIN IMMEDIATE запрещён; sqlite_version также не разрешён. Обычный перенос Node/SQLite adapter некорректен. Требуется адаптация атомарных batches и application-level referential integrity. Endpoint transport — Telegram.WebApp.Serverless.call, initData проверяется платформой.

Блокер: 89.22.229.205 не отвечает на SSH22 и HTTPS443; локального актуального snapshot/фотографий нет. Запрошен статус VPS/новый доступ/backup. Без данных импорт и проверка сохранности невозможны. CLI webhook показывает none, pending=3 (это наблюдаемое исходное состояние, не наше переключение).

Инструменты подготовки: scripts/snapshot-vps.py создаёт WAL-safe snapshot и архив uploads на VPS и скачивает архив; scripts/verify-snapshot.py проверяет SQLite/связи/каждую фотографию/hash. Не подменять реальные данные фикстурами и не публиковать пустой каталог.

Подготовлен и проверен verifier snapshot: валидный архивный каталог принимается, подмена фотографии с тем же размером и отсутствие файла отклоняются. Deploy guard проверен (ожидаемый exit 1). Стартовый echo handler не публиковался; read-only probe удалён из deployable исходников. Runtime probe работал через run без публикации. Pending update count не сбрасывался.

02.11.2026: VPS снова доступен. По последнему явному уточнению владельца Serverless пока не переносим: исправлено только добавление на действующем VPS восстановлением webhook. CLI push/migrate не выполнялись; guard сохранён. См. ../pahany/spec/STATUS.md: 7 updates обработаны, +3 опубликованных товара с фото, pending=0.
