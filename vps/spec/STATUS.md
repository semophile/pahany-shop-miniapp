# Состояние «Паханы» — 04.10.2026

Отдельная копия в apps/pahany. Исходный frontend/backend Kirka не изменён этой задачей; прежние рабочие изменения пользователя сохранены.

KEEP: React/Node runtime, SQLite migrations, админка, local media, Telegram auth, ручной forwarded importer, защита дублей/SOLD. REPLACE: клиентская оболочка, бренд, ссылки, тема и навигация. ADAPT: цена в свободном тексте, условия комплектов, контактные подписи с эмодзи, открытие покупки. Канальные события игнорируются по уточнению пользователя.

Развёрнуто на https://89-22-229-205.sslip.io/ . Node 24.18.1, Ubuntu 24.04, Caddy HTTPS, /opt/pahany, pahany.service, backend 127.0.0.1:3010. База и фото persistent; сервис работает от pahany с ограничениями systemd. Backup: /opt/pahany-backups/2026-10-04-initial (код, env с правами 600, WAL-safe SQLite snapshot, uploads).

Бот @pahanistore_bot: команды, menu button, webhook настроены. allowed_updates=[message], pending=0, delivery errors отсутствуют. ADMIN_TELEGRAM_IDS=839767456. MAIN_MINI_APP отсутствует: ссылки на товары — HTTPS, Mini App открывается через меню бота.

Реальная пересылка пользователя проверена: 2 PUBLISHED/IN_STOCK товара, 2 сохранённые JPEG фотографии (HTTP 200), цены 2200 и 2300 ₽. Цена комплекта 3800 ₽ и замеры сохранены в описании. Контактные строки @leonpivo с примыкающим эмодзи исключены; старые свежие карточки исправлены через API с проверкой revision.

Проверки: 72/72 backend/shared/integration tests, typecheck, production frontend build и Node process smoke PASS. Lint: 0 ошибок, 4 предупреждения в сохранённой основе. Production anonymous admin auth=401, разрешённый ID=200, посторонний=403; SQLite integrity=ok. Browser/IAB: каталог, вкладки, фильтр, реальный поиск, сортировка, карточка товара и черновик покупки. Мобильные ширины 361/390 и desktop; browser console без ошибок. view_image сравнение исходного референса и финальных скриншотов выполнено; подробности docs/VERIFICATION.md.

Практический предел: физический haptic и открытие лички Telegram с черновиком из нативного клиента не проверены на устройстве. В IAB window.open блокируется, поэтому сохранён рабочий fallback с готовым текстом и кнопкой Открыть чат. Альбом 10 фото/повторы/restart проверены интеграционными тестами; в реальной пересылке пока по одному фото на товар.

## Визуальное обновление — 04.10.2026

По запросу владельца: фон #000000, включая Telegram header/background/bottom bar; новый исходный logo-v2.png и reviews-v2.png. Добавлен StartupLoader: чёрная заставка, вращающиеся кольца, пульсация логотипа и бегущая линия. Ожидает фактического завершения первого запроса каталога/товара, исчезает с fade; ошибки освобождают экран для retry. Shell inert до завершения, без фиктивного прогресса. Повторные фильтры используют shimmer карточек. Переходы разделов, stagger карточек, hover/press, скользящий индикатор навигации, галерея/диалог/фильтры анимированы. Reduced motion отключает все новые анимации, включая корневую оболочку.

Проверки этого обновления: build/typecheck PASS, lint без ошибок (4 старых warnings). Browser/IAB не смог открыть localhost (ERR_BLOCKED_BY_CLIENT), использован установленный Playwright Chromium. На 390×844 и 1280×900 проверены: медленный каталог (5 сек), успешное завершение заставки, ошибки каталога и /api/store с retry, прямой вход в товар, вкладки, фильтры, галерея, reduced motion, отсутствие overflow и JS exceptions. Исходные два PNG и скриншоты результата просмотрены; фото карточки Отзывы соответствует новому файлу. Изображения перенесены без редактирования.

Статический dist опубликован отдельно, index переключён после загрузки assets; сервер/БД/webhook/env не изменялись. Backup предыдущего интерфейса: /opt/pahany-backups/ui-motion-20261004-205550.tar.gz. Проверены SHA256 обоих новых assets, активность сервисов, публичный каталог 200 / 2 товара. Production Browser smoke через Playwright: новый логотип, фото отзывов, rgb(0,0,0), навигация, отсутствие runtime errors — PASS. Скриншоты находятся вне репозитория в C:/Users/nozi/AppData/Local/Temp/pahany-ui-update/.

## Сортировка и завершение визуального обновления — 05.10.2026

Кнопка сортировки открывает доступный native dialog с тремя подписанными вариантами и aria-pressed отметкой текущего: новые, дешёвые, дорогие. По умолчанию, при неизвестном старом значении и после сброса — newest. Выбор сохраняет поиск/категорию/размер и сбрасывает пагинацию. Дублирующий старый select с ручной сортировкой убран из фильтров.

Заставка теперь также ждёт загрузки первых четырёх обложек каталога; ошибки/abort освобождают ожидание, ограничение 2,5 сек на изображение предотвращает зависание. Build/typecheck PASS; lint без ошибок, 4 прежних warnings. Playwright local и production: default newest в API, три варианта, порядок цен, отметка выбора, сохранение поиска, сброс, Escape, отсутствие runtime errors PASS. Повторная проверка заставки/ошибок/retry/галереи/reduced motion/desktop overflow PASS.

Опубликован только frontend dist; backup /opt/pahany-backups/ui-motion-20261004-210430.tar.gz. Assets SHA256 проверены, pahany/Caddy active. Production каталог HTTP 200 (13 товаров на момент проверки); новый логотип, чёрный фон, фото отзывов и сортировка проверены. Скриншоты sort-live.png и published-catalog.png просмотрены после загрузки изображений, каталог отображает фото. Backend, БД, env, webhook не менялись.

## Дополнительный администратор — 05.10.2026

По явному запросу владельца в production ADMIN_TELEGRAM_IDS добавлен 938070121; 839767456 сохранён. Обновлён только исключённый из Git env, pahany.service перезапущен и active. Backup env с правами 600: /opt/pahany-backups/admin-env-20261004-211204. Подписанные read-only запросы /api/admin/products: оба admin ID HTTP 200, посторонний ID HTTP 403. Новый ID также допускается ручным forwarded importer через общий isAdmin. Webhook, frontend, товары и billing не менялись.

## Дополнительный администратор — 06.10.2026

По запросу владельца добавлен 669498707; 839767456 и 938070121 сохранены. Production env обновлён, сервис перезапущен и active; локальный исключённый из Git env синхронизирован. Backup: /opt/pahany-backups/admin-env-20261005-234443 (права 600). Подписанные read-only запросы админки: все три ID HTTP 200, посторонний HTTP 403. Общий isAdmin разрешает новому ID ручной forwarded import. Webhook и данные товаров не менялись.

## Продавец по подписи поста — 24.10.2026

По запросу владельца Product.sellerUrl определяется по сохранённой подписи forwarded_posts.caption (или telegram_raw_caption для исторического импорта). Разрешены только leonpivo/stascreator, регистр и примыкающие эмодзи учитываются; неизвестная/неоднозначная подпись использует менеджера магазина. Уже импортированные товары получают маршрут без перезаписи БД. Покупка после fresh product fetch, ссылка готового черновика и связь у SOLD используют продавца товара.

73/73 tests PASS, включая интеграционный импорт обоих продавцов, detail/list, дубли, admin edit, restart и точного адресата. Build/typecheck PASS. Production обновлён: только shared/links.js, worker/catalog.js и dist, сервис active; env/webhook/БД не менялись. Backup /opt/pahany-backups/sellers-20261024-090516.tar.gz. Browser plugin absent: Playwright Chromium, проверены реальные товары обоих продавцов, кнопка Купить -> готовый черновик -> точный адресат/название/ссылка, runtime errors отсутствуют. В наличии 508 товаров на момент проверки. Скриншоты вне репозитория: Temp/pahany-sellers/.

## Восстановление ручного импорта — 02.11.2026

По запросу владельца исправлена доставка личных сообщений: getWebhookInfo показывал пустой URL и 7 pending updates; Serverless revision 0 без handlers. VPS снова доступен, pahany.service active, до восстановления в базе 1007 товаров. Проверен webhook preflight (HTTP 400 для намеренно некорректного JSON), выполнен setWebhook на существующий https://89-22-229-205.sslip.io/api/telegram/webhook, allowed_updates=[message], drop_pending_updates=false. Очередь обработана: 1010 товаров, последние три PUBLISHED/IN_STOCK с 1/1/2 фотографиями; public detail HTTP 200, число сохранённых фото совпадает. Все 7 реальных webhook delivery HTTP 200, pending=0, delivery errors нет. Никакой код/БД/бот-токен не заменялся; Serverless не публиковался.

Владелец уточнил текущий scope: пока исправить только добавление товаров, перенос Serverless не продолжать.
