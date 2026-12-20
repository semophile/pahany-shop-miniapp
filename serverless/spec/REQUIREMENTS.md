# Перенос «Паханы» в Telegram Serverless

Источник: ../pahany и production 89.22.229.205. Назначение: app8970352237.

Сохранить все товары (включая SOLD/DRAFT/ARCHIVED), slug и ссылки, фото с порядком/alt, категории, настройки, revisions, receipt/source identities пересылок и защиту от дублей/ручных правок. Администраторы 839767456, 938070121, 669498707. Продавцы leonpivo/stascreator по исходной подписи. Только ручная пересылка, channel updates не подключать.

Frontend сохраняет чёрную тему, пользовательские assets, две вкладки, сортировку newest по умолчанию, поиск/фильтры, loader/анимации/haptics и готовый черновик покупки.

Перенос завершён только после: проверенного snapshot SQLite+uploads, адаптации атомарных операций к runtime без BEGIN/foreign keys, переноса каждой фотографии с hash verification, полного импорта и сравнения counts/полей, проверки SDK endpoints с verified initData и admin permissions, purchase обоих продавцов, реальной пересылки и rollback. Старый VPS не отключать/не удалять.

Публикация стартового echo-бота вместо магазина запрещена. Секреты только в ignored .env.serverless; .tgcloud управляется CLI.
