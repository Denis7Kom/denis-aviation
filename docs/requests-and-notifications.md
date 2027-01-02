# Заявки и оповещения

## Как работает страница

[Страница заявок](https://denis7kom.github.io/denis-aviation/requests.html) позволяет
отправить заявку на совместный полёт или диспетчерский контроль. Данные хранятся в
коллекции `flightRequests` Cloud Firestore. Для отправки и просмотра используется вход
через Google и Firebase Authentication. На странице показываются статусы заявки.

Посетитель видит свои заявки. Он может отменить свою заявку со статусом `new`, `review`
или `confirmed`. Администратор видит все заявки и может менять их статус в рамках
правил. Отменённую заявку восстановить через страницу нельзя. Для администратора
доступны счётчики, поиск и фильтр по статусу. В едином блоке «Комментарии»
администратор и владелец обмениваются ответами до 150 символов. История и поле ответа
видны сразу. Старый комментарий сохранён.
Авторство сообщения проверяется правилами; чужие сообщения нельзя менять или удалять. Выбранный язык (русский, английский
или итальянский) сохраняется для обеих страниц в браузере.
При создании заявки сохраняется подтверждённый адрес входа; администратор видит его
в карточке и может искать по нему. У ранее созданных заявок адреса может не быть.
Поле хранится в документе заявки, поэтому доступно и её владельцу через Firestore API.

В форме используется одно встроенное поле даты с календарём устройства. Формат и
вид календаря зависят от браузера и его языковых настроек. В Firestore дата хранится
в формате `ГГГГ-ММ-ДД`; в карточках и уведомлениях она отображается как `ДД-ММ-ГГГГ`.
Ранее сохранённые черновики с датой в любом из этих форматов восстанавливаются.
Время выбирается отдельно по часам и минутам в 24-часовом формате; элементы выбора
работают с системными меню устройства. В базе время сохраняется как `ЧЧ:ММ`.

## Уведомления посетителю

На странице своих заявок посетитель видит последнее обнаруженное изменение статуса с типом заявки, сетью,
датой и временем, часовым поясом, позывным и маршрутом или аэропортом. Системное
уведомление содержит те же сведения, но не включает контакт и дополнительные детали.
Браузер или операционная система могут сократить текст системного уведомления; полные
данные изменения доступны на странице.
По кнопке он может разрешить системные уведомления браузера. Они работают, пока страница
открыта и пользователь вошёл в аккаунт; в закрытой вкладке фоновая доставка не работает.
На том же устройстве страница сравнивает последние известные статусы при следующем входе
и показывает обнаруженные изменения. Если данные сайта очищены, локальное хранилище
заблокировано или пользователь перешёл на другое устройство, история сравнения недоступна.
Промежуточные изменения между посещениями могут не отображаться: виден последний статус.
Заявки и текущие статусы доступны после входа независимо от разрешения на уведомления.

Черновик формы, включая контакт и детали, сохраняется в локальном хранилище браузера
только при выборе соответствующего флажка. На общем устройстве эти данные могут быть
доступны другим пользователям того же профиля браузера.

## Оповещение на сайте

1. Открой страницу заявок и войди через Google под аккаунтом администратора.
2. В блоке «Оповещения о заявках» посмотри количество заявок со статусом «Новая» и
   данные последней из них. Кнопка «Показать новые» применяет фильтр к списку.
3. Чтобы получать всплывающие уведомления, нажми «Включить уведомления браузера» и
   разреши их в браузере. Если разрешение заблокировано, измени его в настройках сайта
   в браузере. Системные настройки уведомлений тоже могут влиять на показ.
4. Оставь страницу заявок открытой и аккаунт администратора активным. Новые данные
   поступают по соединению Firestore; при потере соединения страница сообщает, что
   оно восстанавливается.

Количество «Новых» — это число заявок со статусом `new`, а не число непрочитанных
уведомлений. Оно включает заявки, существовавшие до открытия страницы. При первом
подключении существующие заявки не создают отдельные всплывающие уведомления; последние
данные доступны в списке и в блоке оповещений. Для заявок, поступивших после установки
соединения, браузер пытается показать отдельное уведомление с данными каждой заявки.
Если открыто несколько вкладок администратора, уведомления могут повторяться.

Когда отслеживаемая заявка меняет статус на `cancelled`, администратор видит сведения
об отмене в блоке оповещений и, при разрешении браузера, получает системное уведомление.
Первоначально загруженные отменённые заявки не вызывают оповещений. Список изменений
сохраняется только на открытой странице; отмены, произошедшие при закрытой странице,
отдельно не оповещаются. Текущий статус можно увидеть в списке заявок.

В уведомление передаются тип, сеть, дата и время с часовым поясом, позывной, маршрут,
контакт и детали. Нажатие на уведомление возвращает к соответствующей заявке, если
страница открыта и вход администратора активен. Браузер или система могут сократить
длинный текст; полные данные доступны на странице. Контакт и детали могут отображаться
в системном центре уведомлений и на экране блокировки.

**Это оповещение не работает как фоновый push:** при закрытой странице заявок оно не
приходит. Уведомление также зависит от разрешения браузера, поддержки устройства,
сетевого соединения и того, не приостановлена ли вкладка. Работу на конкретном
устройстве нужно проверить на тестовой заявке.

## Правила Firestore

Версионированные правила находятся в [`firestore.rules`](../firestore.rules). Файл в
репозитории сам по себе не подтверждает, что такие же правила опубликованы в Firebase.
Сравни его с правилами проекта перед проверкой или изменением. Правила задают:

- создание заявки только вошедшим пользователем со своим `owner`, статусом `new`,
  серверным `createdAt`, подтверждённым email из токена и допустимыми полями;
- необязательный контакт для ответа: поле `contact` присутствует как строка до 120
  символов, включая пустую строку;
- чтение владельцем или администратором; запросы посетителя ограничиваются его `owner`;
- изменение владельцем только поля `status` на `cancelled` из `new`, `review` или
  `confirmed`;
- подтверждённый Google-владелец проекта может менять любой из пяти статусов `new`, `review`, `confirmed`, `declined`, `completed` на любой другой из этих пяти, в том числе возвращать завершённые заявки. `cancelled` остаётся окончательным; отмена доступна только владельцу собственной заявки из прежних состояний. Сотрудники сохраняют ограниченные переходы отдельного сервиса (`new` → `review`/`declined`, `review` → `declined`). Атомарный журнал событий применяет те же допустимые пары; повтор того же статуса не создаёт события.
- запрет удаления документов через клиентские правила.

Права администратора в правилах привязаны к указанному в файле подтверждённому email
и входу через Google. Скрытие чужой заявки интерфейсом не доказывает запрет доступа:
проверяй правила прямым запросом под другим пользователем. Отдельный набор тестов
запускает правила из репозитория в изолированном Firestore Emulator и проверяет, в том
числе, запрет чтения и отмены чужой заявки. Он выполняется в GitHub Actions; инструкция
для локального запуска приведена в [README](../README.md#verification). Эти тесты не
проверяют опубликованные правила. Перед публикацией сравни текущие правила проекта с
файлом, сохрани нужные правила для других коллекций и опубликуй итог в Firebase Console.
Обновлённые правила, допускающие пустой контакт, нужно опубликовать до обновления сайта:
старые правила отклоняют заявки без контакта.
Матрица проверок приведена в [QA_CHECKLIST.md](../QA_CHECKLIST.md#request-and-notification-checks);
не проводи эти проверки на чужих реальных данных.

Правила проверяют формат даты и диапазоны месяца, дня, часа и минут, но не все
календарные сочетания и не то, находится ли дата в будущем. Проверка будущего времени
на странице не защищает от намеренных прямых запросов к Firestore. Ограничения числа
заявок на пользователя в правилах нет, поэтому авторизованные пользователи могут
создавать спам и расходовать квоту.

## Telegram

Telegram-уведомление реализовано отдельным Cloudflare Worker и не зависит от открытой
страницы сайта. Worker задуман для проверки базы раз в пять минут и отправляет общее
сообщение со ссылкой, без содержимого заявки. [Инструкции по настройке и диагностике](../telegram-notifier/README.md).

При последнем известном тесте 29 октября 2026 года сообщение не пришло, а журнал
Worker показал `Missing Worker configuration`. Успешная отправка в Telegram пока не
подтверждена. Перед продолжением проверь текущий журнал и настройки активной версии;
не публикуй ключ сервисного аккаунта, токен бота и другие секреты.

## Версия проекта

Версия отображается внизу обеих страниц и совпадает с `package.json` и `package-lock.json`.
После изменений запусти `node scripts/bump-version.mjs` перед выпуском: после `1.0.9`
скрипт установит `1.1.0`. Начальная опубликованная версия — `1.0.0`.
`npm run check` проверяет диапазон последнего числа (0–9) и совпадение версии
в обеих страницах, `package.json` и `package-lock.json` до остальных проверок.

## Заявки и переписка: выпуск 1.1.5

- В каждой заявке есть раскрываемое обсуждение. Владелец и проверенный администратор
  могут отправлять сообщения до 150 символов. Последние 10 сообщений загружаются
  только при открытом обсуждении. Старый комментарий администратора сохранён.
- Сообщения выводятся через `textContent`; HTML из переписки не исполняется.
  Правила проверяют владельца, автора, роль и серверное время.
  Изменение и удаление сообщений через клиент запрещено.
- Создание заявки и обновление `requestQuotas/{uid}` выполняются одной транзакцией.
  Лимит — 5 успешных созданий за календарные сутки UTC. Отмена не освобождает квоту.
  Связь счётчика с ID новой заявки защищает от создания нескольких заявок за один
  инкремент. Пять сегментов отображают расход; текст с числом лимита не добавлен.
- `notes`: максимум 500 символов, счётчик рядом с полем. Старые длинные записи
  не обрезаются. Контакт остаётся необязательным.
- Обводка «Заявок» в navbar показывает статус последней по времени создания заявки текущего
  пользователя, независимо от типа заявки. Обычная голубая рамка — заявок нет; при ошибке
  загрузки подсказка сообщает о недоступности статуса. Данные чужих заявок не читаются.
- Квота привязана к UID и не предотвращает создание новых аккаунтов.
- Автоматическое удаление отложено. Срок действия заявок и переписки не ограничивается.

### Порядок публикации

1. Сначала заменить **весь** файл правил в Firebase Console содержимым
   `firestore.rules` из этого выпуска и опубликовать. Старый frontend не умеет
   записывать квоту, поэтому сразу после этого выпустить новый frontend.
2. Проверить создание заявки, двустороннее обсуждение, отмену и индикатор.
3. Серверные ключи, GitHub Secrets, платный план и расписание очистки не требуются.

### Почтовая форма

Подписи и примеры приведены к форме на странице заявок: «Позывной или никнейм»,
`RYR3152`, `LIRF → EGLL, SVO → NAP, Los Angeles Airport`. Добавлен необязательный
контакт с тем же списком соцсетей. Детали ограничены 500 символами и снабжены счётчиком.
Дата в подготовленном письме — ДД.ММ.ГГГГ. Обновлены все три языка.
Почтовая форма открывает почтовое приложение и не создаёт запись в Firebase:
дневная квота сайта на неё не распространяется.

Проверка ограничений: `npm run test:firestore-rules` использует только локальный
эмулятор с demo project ID. Проверяет доступ к чужим данным, роли автора, неизменность
сообщений, лимит, сброс суток и попытки обхода транзакции.

## Navbar: выпуск 1.1.6

Точка статуса выровнена с текстом flex-раскладкой. «Ангар» использует ту же капсулу
и плавное заполнение полосами, но с менее заметной обводкой и приглушённой анимацией.
Ограничение анимации `prefers-reduced-motion` сохранено для обеих ссылок.

## Navbar: выпуск 1.1.7

Точка убрана. Цвет рамки «Заявок» соответствует последней заявке пользователя.
При отсутствии заявки сохраняется обычная голубая обводка. Подсказка на RU/EN/IT
открывается при наведении и фокусе клавиатуры; Escape скрывает её. Цвет статуса
сохраняется при наведении, а плавные диагональные полосы остаются.

## Почтовая форма: выпуск 1.1.8

Стрелки списков «Заявка» и «Сеть» имеют одинаковый правый отступ со значками даты
и времени. Нативные поля даты и времени сохранены. Для режима высокой контрастности
возвращается системная стрелка списка.

## Короткие комментарии и сообщения: выпуск 1.1.9

- Раздельный редактор `adminComment` заменён общим обсуждением в той же карточке.
  Старые комментарии и длинные сообщения не удаляются и остаются читаемыми.
  Новые ответы — до 150 символов, счётчик рядом с компактным полем. Подходит для короткого ответа.
- Переписка и поле ответа видны сразу. Загружаются последние 10 сообщений
  в области высотой до 300 px.
- По одной независимой подписке на последнее сообщение каждой доступной заявки
  поддерживают предпросмотр и уведомления, даже при свёрнутом обсуждении и фильтре.
  У администратора это все заявки, у клиента — только его собственные.
  Подписки расходуют чтения Firestore: начально по одному последнему сообщению
  на заявку и далее чтение при его обновлении. Не перезапускаются при смене фильтра.
- На странице показывается уведомление и переход к переписке. Уведомление браузера
  использует уже существующее разрешение; доступ к заявке проверяется при переходе.
  Содержание уведомления не включает контакт и детали заявки.
- История при первом подключении, свои сообщения, локальный кэш и повторные
  snapshot не вызывают новых уведомлений. После закрытия страницы фоновой доставки
  нет. При следующем входе последняя реплика видна в карточке, без всплывающего
  уведомления за весь пропущенный период. Список непрочитанных хранится только
  в памяти текущей страницы; сбрасывается при выходе из аккаунта.
- Для серверного ограничения нужно опубликовать новый `firestore.rules`:
  `messages.body` теперь не более 150 символов. Внутренняя совместимость сохранена:
  старый `adminComment` остаётся читаемым, без нового редактора этого поля.

## Интерфейс переписки и аккаунта: выпуск 1.2.1

- История и поле ответа доступны сразу, без кнопки раскрытия; свои сообщения
  справа, собеседника слева. Лимит новых ответов — 150 символов.
- Чат подписывается на последние 10 сообщений каждой отображаемой заявки.
  Подписки снимаются при смене фильтра, перерисовке и смене аккаунта.
  Это увеличивает начальные чтения по сравнению со свёрнутым обсуждением.
- «Зайти с другого аккаунта» открывает Google с `prompt: select_account`.
  До успешного входа текущая сессия сохраняется; отмена не выполняет выход.
  Двойное нажатие и смена аккаунта во время отправки ответа блокируются.
- Полосы и блик кнопки «Заявки» используют тот же цвет, что и рамка статуса.

## Ответ клиента после администратора: выпуск 1.2.2

У новой заявки клиент не видит блок комментариев и поле ответа. После первого
сообщения администратора блок появляется автоматически. Старый непустой
`adminComment` тоже открывает переписку. Администратору поле доступно сразу.
Первый ответ проверяется отдельной подпиской по всей истории, поэтому он
учитывается и за пределами последних десяти сообщений. Это ограничение интерфейса;
правила Firebase не меняются.

## Исправления и серверная доставка: выпуск 1.2.4

Актуальное поведение и порядок включения описаны в
[request-service-deployment.md](request-service-deployment.md).
Разделы старых выпусков выше сохранены как история: ограничения на последние 10 сообщений,
сброс непрочитанных при перезагрузке и подписка администратора на весь список исправлены.
Фоновая доставка, серверный лимит частоты и точная проверка будущего времени требуют
развёртывания Firebase и включения secureApi; один коммит GitHub Pages их не активирует.

## Уведомления пассажира в Telegram (#153, DA-FR-135, DA-FR-136)

В «Кабинет → Настройки» пассажир включает Telegram, нажимает «Открыть Telegram» и Start в чате с ботом. Код в ссылке одноразовый, считается время нажатия Start: 15 минут после получения ссылки (DA-FR-361). Telegram сразу передаёт сообщение сервису по адресу `/telegram/update` (webhook, #456, DA-FR-360), поэтому бот отвечает сразу. Один аккаунт связан с одним чатом; новый код переносит чат на другой аккаунт. Отключить можно на сайте или командой `/stop` в боте. Бот пишет на языке, на котором пассажир последний раз открывал кабинет (DA-FR-362).

Владелец заявки получает одно сообщение при смене статуса и одно при ответе другого участника: статус или ответ (до 150 символов) и ссылка на заявки. Контакт и email в Telegram не уходят. Если бот заблокирован или чата больше нет, связь и очередь удаляются; отклонённый текст теряется один, связь остаётся (DA-FR-363). Таблицы в D1 создаются при первом запуске, ручной шаг не нужен. Для работы нужен тот же секрет `TELEGRAM_BOT_TOKEN`, что у администратора; webhook ставит сам сервис при запуске по расписанию, вручную ничего делать не нужно. Пока он стоит, `getUpdates` отвечает ошибкой 409.

Согласие даётся при создании аккаунта: версия политики (`docs/PRIVACY_POLICY.md`) и время сохраняются в профиле при первом входе (`POST /account/consent`).

## Смена гейта (#153, DA-FR-137)

Каждые 5 минут уведомитель читает текущий рейс (`liveFlight/current`) и гейты (`liveFlightGates/<рейс>`): гейт вылета и гейт прилёта (фактический, затем данные сборщика, затем плановый). Первое наблюдение рейса только запоминается. Если гейт изменился, одно условное обновление записи `gate_state` закрепляет изменение, поэтому повтор не отправляет ничего. Получают пассажиры с билетом на этот рейс (бронь есть и документ билета существует; отменённые и удалённые билеты не получают) по подключённым каналам: push и Telegram. Текст: «Рейс IBE6251: гейт вылета B14 (был B12)». Гейт вылета и гейт прилёта дают отдельные сообщения. Пока у пассажира нет подключённого канала, сообщение не накапливается.

## Каналы, билет и открытие регистрации (#206, DA-FR-147–150)

В «Кабинет → Профиль и уведомления» три канала: push на этом устройстве, почта и Telegram. Каждое уведомление ставится в очередь каждого включённого канала (`telegram-notifier/notices.js`).

- **Почта** (`email.js`): письма отправляет Brevo на подтверждённый адрес аккаунта Google. Воркеру `denis-aviation` нужны два секрета: `BREVO_API_KEY` и `MAIL_SENDER` (адрес отправителя, подтверждённый в Brevo). Пока их нет, канал выключен и страница пишет, что почта подключается. За один запуск уходит до 8 писем. Если ключ отклонён или исчерпан дневной лимит, очередь ждёт следующего запуска. У Cloudflare нет постоянного исходящего адреса, поэтому в Brevo блокировка неизвестных IP для ключей API должна быть выключена.
- **Чтобы ключ не отключился** (DA-FR-151): Brevo отключает ключ после 90 дней без успешных обращений и удаляет бесплатный аккаунт после 4 месяцев без активности. Поэтому после 60 дней без писем, и один раз сразу после добавления ключа, уходит служебное письмо на адрес `MAIL_SENDER`.
- **Регистрация открыта** (`flight-notices.js`): одно уведомление на рейс в день; исправленный план не даёт второго.
- **Билет**: одно уведомление на бронь в течение примерно 5 минут, и на текущий рейс, и на рейс из расписания. В push и Telegram пассажира имени нет, оно есть только в письме.
- **Куплен билет** (`flight-notices.js`, `noticeForOwner`, #429, DA-FR-310): тот же запуск сообщает владельцу о новом билете: в чат `TELEGRAM_CHAT_ID`, на устройства администратора и письмом, если под его аккаунтом включена почта. О билетах старше суток и о переоформленных не сообщается.
- **Картинки** (#429, DA-FR-311): `assets/notices/<вид>.jpg`, вид выбирает `notice-text.js`, те же имена использует `sw.js`. Письмо и Telegram берут файл с опубликованного сайта. Если Telegram не смог получить картинку, уходит текст без неё.
- **Замена воздушного судна** (`change-notices.js`, #314, DA-FR-197): одно официальное уведомление на каждый заменённый или отменённый из-за нехватки мест билет. Сервис брони ставит в `reservationBookings` время `changedAt`, уведомитель читает только записи после последней обработанной, не больше 3 за запуск. Новый билет не даёт отдельного уведомления «Ваш билет».
- **Отмена рейса, отмена билета и новое время вылета** (`change-notices.js`, #317, DA-FR-198, 199): та же отметка `changedAt`. У отменённого билета причину называет `cancelReason` (`flight` или `admin`), у перенесённого рейса прежнее время лежит в `movedFrom`. Метка отправки `change:<билет>:<время>`, поэтому один билет может получить и перенос, и отмену.
- **Удаление данных** (`forget.js`): адрес, чат, устройства и очереди удаляются вместе с билетами.

Отметки об отправленном хранятся в таблице D1 `sent_notices`. Все таблицы создаются при первом запуске.

## Shadow request event journal (phase 1, issue #666)

The journal is prepared, not active by default. Existing requests, quotas, status transitions,
messages and the existing notifier scan are still authoritative. A new browser may write exactly
one private event in the same commit as its request creation, message or legal status mutation.
An older browser may keep writing without the journal during this shadow phase.

The top-level collection `requestEvents` has no client read, update or delete permissions (even
for the owner). Its records contain only version 1, event kind, request ID, commit timestamp,
and message ID or previous/current status where appropriate. No author, email, message text,
contact, notes or notification destination is copied. IDs are `create:<requestId>`,
`message:<requestId>:<messageId>` and `status:<requestId>:<unique nonce>`. New request/message
sources carry `journalVersion: 1`; status changes set `lastStatusEventId` and
`statusChangedAt`. Rules require the exact matching new event and mutation in both directions
and preserve the existing ownership, legal transition and quota checks. A later unmarked legacy
status mutation leaves any old pointer untouched; the pointer alone is not a current status receipt.

No consumer, cursor, retention deletion, event replay, delivery semantics or migration is changed
in this phase. A future reader must not assume the shadow journal is complete. A separate
approved migration is required before any existing polling can be removed. Each marked change
adds one stored write and the direct-client rules may perform additional dependent document reads.
The feature therefore does not guarantee reduced quota usage until a future consumer is verified.

## Terminal request retention foundation (phase 1, #762)

Every status transition in the current staff service uses Firestore commit time `statusChangedAt`, independent of the shadow journal; the journal keeps its matching atomic event. Direct owner/passenger browser writes use server time on all journal transitions and on non-journal transitions once the existing `requestService/config.requestStatusTimestamps` capability is exactly `true`. Missing/false remains status-only to keep the new static pages compatible with old deployed rules. Deploy compatible rules first, then activate the capability explicitly; no new config reads, writes or periodic work. Old browsers can continue status-only transitions. Rules accept the exact status/time pair only for an already legal transition and reject a caller timestamp, a same-status timestamp edit, or mixed fields. Creation and comments do not change this time.

No retention worker, index, deletion or configuration activation is included. Later terminal-only cleanup must use a trustworthy `statusChangedAt` and document `updateTime` both older than cutoff, recheck in an atomic claim, exclude missing timestamp, and preserve active/reopened requests. The document `updateTime` is a conservative guard for legacy status-only writers, not a substitute date of creation. Activation requires a separate bounded dry-run and owner authorization.

## Terminal request retention preview (phase 2, #764)

Owner-only `GET /admin/request-retention/preview` is an explicit manual check from technical monitoring. Missing/false/malformed `REQUEST_RETENTION_PREVIEW` returns disabled before connecting to Firestore; no periodic read or deletion exists. With the new `flightRequests(status ASC, statusChangedAt ASC)` index deployed and the preview flag explicitly enabled, one read-only transaction runs a timestamp/status candidate COUNT capped at 101 and a masked oldest-first sample capped at 20. Both use `status IN [declined, completed, cancelled]` and `statusChangedAt < UTC-now-minus-30-days`; `createdAt` is never used. The sample validates timestamp type, excludes any claimed row, and independently requires authoritative document `updateTime < cutoff` so a legacy status-only write cannot make a newer terminal request eligible. No names, IDs, contacts, message content or raw documents leave the service. No writes, claims, deletions or queue changes are performed.

The aggregate is an upper bound on eligibility only when uncapped; 100+ means a truncated candidate count, not the total. The verified count is for the bounded sample (exact only if all candidates were sampled). The read-only snapshot may become stale after the request: no later deletion may act from its result. Future claim must atomically recheck state and both times. Firestore charges aggregation index entries in batches up to 1,000; our meter counts one minimum estimated read for the aggregate and at most 20 returned sample documents (empty minimum one), not exact index-entry billing. See [Firestore aggregate query billing](https://firebase.google.com/docs/firestore/query-data/aggregation-queries) and [REST API](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents/runAggregationQuery). There is no scheduled preview, automatic enabling, or production index/config rollout in this PR. Claim, notifier suppression/ack, resumable message deletion and final parent deletion remain separate, guarded stages.

## Terminal request retention claims (phase 3A, #767)

The existing daily contact-purge cron adds a separate claim stage only if the Worker environment `REQUEST_RETENTION_CLAIM` is exactly the string `true`. No new cron, idle read or write when off. Do not set this flag until the notifier suppression/ack protocol, compatible rules and any active Functions notification lane have been deployed and verified; no deployment or activation is part of this phase.

One transaction reads private `requestRetention/current` and `bookingSettings/current`. An active batch blocks further claims; the producer never clears it or deletes data. An idle batch progresses through at most 20 masked terminal rows with exact timestamp/name cursor, ordering by `statusChangedAt ASC, __name__ ASC`. The current transaction itself independently checks strict terminal status, status timestamp type, updateTime, absence of any claim marker and a 30-day cutoff; it writes at most 10 opaque claim markers with exact document updateTime preconditions. Cursor progress avoids repeated starvation by recent legacy updates; when exhausted it resets, and a truly empty first page makes no write. A successful claim writes the bounded private control payload (entry IDs, status, original timestamps, token, cutoff, commit time and cursor), plus a monotonic `requestRetentionVersion` patch in existing settings, atomically. No passenger contact/message fields are read, no status is changed, and all parent/message documents remain intact. Missing/mismatched control/version or malformed candidate metadata fails closed. Existing settings writers preserve other fields.

Firestore client rules forbid all control access, adding/removing a claim marker, post-claim reopening/status/comment edits and new messages, including journalled and legacy writes. Unclaimed permissions remain unchanged. The staff IAM decision and optional callable message transaction independently reject a claim. Optional Functions creation/status notifications re-read current parent only on stale/unknown snapshot time (at least 30 days), and message notifications use their existing parent read; claimed/missing parents are suppressed. This guard alone is not proof of draining in-flight sends: before any deletion the following consumer phase must fence all active request notification lanes, purge only matching queued request notifications, and durably acknowledge the exact token/version. If optional FCM Functions are deployed, their outstanding delivery leases must also be quiesced/verified before enabling deletion; no assumption of provider acceptance or cancellation of already delivered messages. No actual claims or deletion are permitted in production until the complete later protocol is approved. No production config/index changes.

## Terminal request retention notifier barrier (phase 3B, #769)

The notifier uses the existing five-minute trigger. Explicit `REQUEST_RETENTION_NOTIFIER=true` (string) enables this distinct stage; unset, false or malformed uses the unchanged independent lanes, no retention schema or extra reads. Before enabling the producer, deploy this guarded notifier and prove that every invocation of the old unguarded scheduled code is finished. Do not mix old and guarded invocations while the producer or deletion is enabled.

A single private D1 `request_retention_state` row holds the non-expiring request-lane barrier, last version, exact token, at most ten IDs, acknowledgement bit and sanitized outcome. Every guarded invocation acquires the lock before relevant scan and dispatch, and releases it only after **all** started promises have settled, including the direct owner Telegram lane, browser scan and queued PWA sends, passenger Telegram and email. If another invocation holds the barrier (including a stranded lock), or the marker/control/queue is unverified, this invocation skips request scans/direct owner sends and filters only `request/status/message` kinds from all queues. Existing flight, wallet, ticket, summary, service and test notifications continue on their usual paths; no unrelated messages are purged, even when subject ID matches. No new polling or provider calls, and no new Firestore reads while off.

The existing `bookingSettings/current` read moves before request scan only in guarded mode, supplying the strict integer `requestRetentionVersion`. A changed next version or an outstanding unconfirmed acknowledgement reads one masked private control record and validates active state, exact version, token and unique bounded IDs. There is no new Firestore idle read when marker stays unchanged and acknowledged; a missing/failed marker or version gap fails closed. With no source subscribers/owner channel the existing scan may skip its settings read, so this run does not acknowledge, rather than invent a version or add idle Firestore reads. A raw claim field or current tracked IDs suppress stale source pages/direct owner sends; only a raw claim marker allows direct cursor advancement past a suppressed ID. Without that field the row may be a same-ID recreation after retirement; pause the cursor until a strong guarded check verifies retirement. Other request IDs remain eligible when the marker is trusted.

One D1 batch, guarded by exact lock ownership, removes only matching request/status/message rows (at most 100 per channel per invocation, with matching subject/kind indexes created only on an active batch) and matching browser request state, and records the token/version/IDs as unacknowledged. Larger queues resume the next guarded run; matching IDs remain suppressed. Purge is not provider acceptance and does not increment acceptance statistics. After the request lanes settle successfully, recheck local lock/token/version and prove zero matching queue rows by indexed existence checks; persist durable D1 local-drain status 2 **before** the remote CAS, then invoke the named Booking `RETENTION_ACK.acknowledge` capability with only `{version, token, claimUpdateTime}` (#781). The provider patches only `requestRetention/current.notifierAck = {version, token, claimUpdateTime, at}` using exact Firestore document updateTime and server REQUEST_TIME. The notifier has no direct Firestore ACK writer or fallback. Only a sole `confirmed: true` response or existing validated exact immutable receipt marks remote confirmation. A missing binding, disabled provider, negative/malformed response or exception leaves durable local-drain status 2; no acceptance or additional idle Firestore reads. The parent remains active; no Firestore request/message or control deletion occurs. Lost/ambiguous commit response or final D1 confirmation failure leaves local-drain status 2. A retry reads the exact active control or an idle retired receipt for that same immutable token/version/entries, and accepts only an existing exact matching server acknowledgement or retries the same active CAS. No acknowledgement is written to idle control. D1 status 1 means remote confirmation; 0 means no local drain proof. One next consecutive marker can be accepted from status 2 because the producer is now required to verify full previous retirement (same token/version acknowledgement, every original entry in distinct deletedIds, and server retiredAt no earlier than acknowledgement) before advancing. A version gap, wrong token, missing acknowledgement or incomplete retirement fails closed. Deletion retains immutable original entries/token/notifierAck in active and retired state; partial progress is removed children, all parents are deleted only after every child collection is observed empty, then deletedIds records every original entry and retiredAt is set by server time. Idle cursor-only updates preserve the retired receipt until a new claim replaces it. This prevents a remotely completed deletion from permanently stranding a locally unconfirmed notifier. Missing permissions/indexes or invalid response never imply acknowledgement. At most two D1 barrier writes per enabled idle invocation; extra bounded state/queue writes only on changed/pending batches; cold schema setup is separate.

Owner-only technical monitoring displays a fixed sanitized reason (no token, IDs, contacts or internal errors) when the flag is on. A stranded lock is shown as requiring operator verification after twenty minutes, **not automatically stolen**. [Cloudflare runtime limits](https://developers.cloudflare.com/workers/platform/limits/) describe standard cron duration and runtime draining, but elapsed time alone is not proof of no outstanding invocation under every plan/runtime. Recovery requires pausing producer/deletion first, verifying all guarded/unguarded request-sending invocations are stopped (including affected provider operations), then an authorized operator clearing only lock_id/lock_at of this singleton, preserving its version/token/IDs/acked state. Resume the guarded notifier and verify a fresh exact acknowledgement before enabling any deletion. Never reset a missing/mismatched version or clear a pending batch automatically. Do not turn the guarded notifier off while an active claim/deletion is possible.

This acknowledgement covers the Cloudflare notifier lanes only, not the optional Firebase Functions FCM triggers. Before activating claim/deletion, explicitly verify the optional Functions lane is not deployed/active, or deploy and verify its claim-aware guards and a durable drain/fence for outstanding delivery leases. Guarded Functions code from 3A is not proof of quiescence. Already-accepted provider notifications cannot be recalled and may arrive later; this stage only prevents further application dispatch from the guarded queues. No live sends, Firestore deletion, production deployment, flag or IAM changes are in this phase.

## Terminal request retention private acknowledgement provider (#775)

The notifier service account has read-only Cloud Datastore Viewer access. A compatible source-only provider stage adds a named Cloudflare `RequestRetentionAck` RPC entrypoint in the existing `denis-aviation-booking` Worker. It uses only the existing Booking service identity. The public default `fetch` and `scheduled` handlers stay unchanged; neither a public HTTP route nor a shared secret is added. Compatibility date is already sufficient for [named Worker RPC entrypoints](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/rpc/).

The method is independently disabled unless `REQUEST_RETENTION_ACK` is exactly the string `true`. Disabled or malformed inputs make no connection or read. The sole payload contains positive safe-integer `version`, exact UUID `token`, and raw `claimUpdateTime`; no path, other fields or passenger data. A call reads just a masked `requestRetention/current` with raw metadata, validates active state and exact version/token/claim time, and performs a single atomic write of only `notifierAck` and server `REQUEST_TIME` at its original `currentDocument.updateTime`. No blind retry or rewriting an existing receipt; a fully matching active or complete retired receipt confirms an exact replay read-only. Missing, stale, malformed, conflicting or ambiguous responses fail closed. No unrelated read/write, deletion, logs with document metadata, privileges or idle Firestore work; at most one masked read per valid outstanding invocation, not per notifier interval.

The provider-only #777 stage is compatible with the earlier notifier and has been deployed with retention flags OFF. Caller #781 adds the named `RETENTION_ACK` service binding to **both** `wrangler.jsonc` and `telegram-notifier/wrangler.jsonc` (service `denis-aviation-booking`, entrypoint `RequestRetentionAck`) and removes the direct Firestore writer. The provider must exist before deploying either caller config. Existing Viewer IAM, default-off flags and D1 barriers remain unchanged. No broadening IAM, actual retention acknowledgment, deletion, production calls, or activation of configuration/secrets is authorized here.

## Terminal request retention bounded deletion (phase 4, #771)

Implementation is **disabled by default**, separate from preview, claim and notifier. The existing daily UTC contact-purge trigger (`23 3 * * *`) invokes deletion only when **both** Booking Worker environment flags `REQUEST_RETENTION_DELETE=true` and `REQUEST_RETENTION_FCM_QUIESCED=true` are exactly the string `true`. The latter is an explicit operator attestation, not automatic evidence. Do not set it until the optional Firebase Functions request notification lane is confirmed undeployed/inactive and all old invocations drained, or a separately verified durable fence/drain is in place. Merely deploying 3A guards does not meet that condition. No new cron, feature configuration, production query, data removal, provider send, IAM change or activation is included.

A transaction reads the private control and settings marker. An idle batch is untouched; an active batch without notifier acknowledgement waits. A valid active batch must have the exact version, token, original immutable terminal entries, original strict status timestamp and updateTime below the stored 30-day cutoff, server claimedAt and exact acknowledgement at or after claim, and the previous retired marker. The notifier records the **raw pre-ack control document updateTime** as `notifierAck.claimUpdateTime`: the parents and control were changed in the same atomic claim commit. The deletion transaction reads only masked parent status/statusChangedAt/retentionClaim and raw create/update metadata, verifies exact original status and timestamp, token, createTime not after original updateTime, and current parent updateTime exactly equal to that recorded claim commit metadata. A missing, changed/reopened/restored parent, wrong token, missing/malformed acknowledgement or altered control fails closed for the whole batch. No guessed equality with rounded REQUEST_TIME; if provider metadata does not match exactly, refuse deletion. See [Firestore write results](https://firebase.google.com/docs/firestore/reference/rest/v1/WriteResult) and [server timestamp semantics](https://firebase.google.com/docs/firestore/reference/rest/v1/Write). Each delete has exact currentDocument.updateTime precondition, not an unconditional path deletion.

Per existing daily invocation at most ten validated parents and 100 child message documents are considered for removal; only the names and raw metadata of messages are queried. The message and query budget is shared across transaction retries; parent/control reads may repeat on a provider retry. A nonempty page is atomically removed but its parent remains claimed. Even a short page is not an empty observation. Resume on the next daily invocation; the whole batch remains claimed until one transaction observes ALL original child collections empty. Then atomically delete all original parents (≤10), preserve the original token, entries, cutoff, acknowledgement and cursor, set distinct complete `deletedIds`, `state=idle`, server-time `retiredAt`, and patch `bookingSettings/current.requestRetentionRetiredVersion` to that exact version. Child deletion is resumable by querying remaining child documents, not by guessing a cursor. No partial parent deletion, orphan creation path, unrelated request, account, flight, event journal or quota record is removed. Existing claimed-parent rules and guarded IAM message paths must be deployed before activation. Retention is a minimum 30-day terminal-age threshold, not a guarantee of deletion exactly on day 30; bounded backlogs and failures may delay it.

A new claim can advance only after an exact matching retired marker and complete immutable receipt. The notifier reuses the already-read settings record: a new retired marker triggers one masked read of the exact idle receipt, including original token/entries, complete unique deletedIds, acknowledgement and retiredAt. Under the durable lock, remaining matching queue rows are bounded-purged and checked empty, then local state 3 persistently confirms retirement before any subsequent strong source query. Only then clear active suppression IDs in memory (retain the original receipt IDs/token in D1). An unchanged verified retired marker adds no Firestore query; a new contiguous active marker replaces it. If an earlier settings snapshot still suppresses an ID but the source lacks a raw claim marker, the direct owner cursor pauses before that ambiguous row rather than losing a newly recreated request. Browser rotation skips it without creating state; subsequent strong source queries after exact retirement can see legitimate same-ID recreation. Wrong/incomplete retired receipt, stale/malformed marker or unknown queue state never clears suppression.

### Rollout checklist (separate operator authorization required)

1. Deploy compatible rules and both new Workers with retention flags OFF; verify exact versions, indexed query readiness, existing permissions without broadening IAM, and explicit optional Functions FCM quiescence. Verify no old unguarded notifier invocation remains. Install the already-specified Firestore index and activate the timestamp capability `requestService/config.requestStatusTimestamps` only after compatible rules; old missing timestamps remain excluded.
2. On Booking only enable `REQUEST_RETENTION_PREVIEW=true`, perform the owner monitoring manual dry-run. It is a bounded count/sample, not authorization to delete. Confirm exact expected criteria and owner approval; never infer historical timestamps or use preview candidates as deletion inputs.
3. After independently verifying the named service binding and old generations drained, enable the Booking `REQUEST_RETENTION_ACK=true` capability and notifier `REQUEST_RETENTION_NOTIFIER=true` only under explicit separate approval; verify guarded monitoring without blocked/unknown status. With deletion still OFF and explicit operator approval, activate Booking `REQUEST_RETENTION_CLAIM=true` only after all guards including optional functions are verified. Check an exact acknowledged batch (not provider delivery). No actual claim/deletion is authorized by this source PR.
4. Only after separately verified FCM quiescence and explicit approval enable Booking `REQUEST_RETENTION_FCM_QUIESCED=true` and `REQUEST_RETENTION_DELETE=true`. Inspect the next normal daily result and sanitized diagnostics. Failed/missing receipt: stop, do not bypass or manually delete broader data. The notifier remains guarded until all active batches retire. Rollback: turn deletion OFF first, claim OFF, keep notifier and ACK capability guarded/available; verify no active claim before disabling the notifier guard or ACK capability. Never automatically discard an active batch or force-unclaim.

## Shadow request event reader (phase 2A, issue #669)

The independent scheduled Worker lane is disabled unless `REQUEST_EVENT_SCAN_SHADOW`
is exactly true (the string), with an explicitly chosen UTC RFC 3339 epoch in
`REQUEST_EVENT_SCAN_FROM`. Neither setting is configured by this change. The existing
owner Telegram lane, browser scan, subscriber handling, queue dispatch and flight purchase
summary are untouched. No delivery waits for the observer.

An enabled observer selects at most 20 journal documents per run in
`(occurredAt, __name__)` ascending order. The first query starts inclusively at its
epoch; subsequent queries start strictly after the last exact pair. It preserves the
raw Firestore timestamp, including fractional seconds, and the complete document name.
The D1 cursor cannot silently reset to a different configured epoch. A private D1
outbox stores only the event document name, original timestamp and kind; it is also
the deduplication receipt. It is not a delivery queue. Each valid page prefix and its
cursor are written in one D1 batch, conditionally on the previous cursor and unexpired
lease. An exact replay adds no row; conflicting immutable receipts fail the batch.
A malformed returned record blocks progress at that record, not beyond it. Errors
leave already committed prefixes intact and release only the worker's own lease.

The observer reads neither request owners nor message bodies, and logs only aggregate
counts in the `request_event_shadow` / `request_events` metrics lane. Issue #672 adds one optional
`shadow` object to that existing per-run metrics entry, only while the observer runs.
`queried` counts all documents returned by an acknowledged query; `validated` counts
the ordered valid prefix. `committed` counts receipts covered by an acknowledged
atomic batch and cursor update, including exact replays (not delivered notifications).
`inserted` and `replayed` count D1 receipt statements with confirmed change counts of
one and zero; `receiptMetadataUnknown` counts those without usable statement metadata.
`cursorAdvanced` is true only after a confirmed cursor update. If a batch throws
or its cursor acknowledgement is absent, the commit outcome is unconfirmed: the
commit/receipt/cursor fields are null, not zero and not proof of rollback. A known
guard rejection reports zero committed and no cursor advance. Fixed outcome values
distinguish empty/committed runs, malformed first/prefix, contention, lease loss,
invalid configuration/cursor, query/authorization/schema/state errors and ambiguous
batch failures. `releaseFailed` independently reports a failed lease-release request
even if the receipt commit succeeded. No raw identifiers, epochs/timestamps, bodies,
owner data or error messages are logged; no additional reads or SQL are executed. Its off path
does no additional OAuth, D1, Firestore or metrics work. When explicitly enabled it
adds one bounded query per eligible run, and D1 storage/writes; this phase does not
reduce existing read usage. Missing ordered fields cannot be observed by an ordered
Firestore query. Events which were not written or which become visible behind a
cursor are not proved absent by a quiet scan. A future complete delivery mode needs
an approved strict cutover, a settled watermark/overlap and reconciliation strategy,
late-subscriber bootstrap, shared delivery deduplication and retention. No replay to
the real queues, cleanup, cutover or notification behaviour change is included.

## Owner monitoring (#700)

The notifier exposes an on-demand owner-only GET `/admin/monitoring/health`, authenticated with the verified Google owner identity. It makes no Firestore calls, writes, sends, or schema initialization. Each of the three existing D1 delivery queues is counted with a limit of 101 rows (100+ indicates more); missing table/binding is not zero. Transport configuration flags are not evidence of delivery. The admin monitoring page links existing Worker logs for delivery/refund errors rather than fabricating counts; the existing scheduled scans and channel semantics are unchanged.

### Observed delivery queue statistics (#715)

The owner health endpoint adds per-channel observed accepted/failed attempts for the current UTC day, time of the first observation and last sanitized queue failure, plus sampled source-scan status. Counts are approximate: provider acceptance plus confirmation of deletion of one queued row, not confirmed delivery/read; failure counts include retries and permanently refused messages. Direct owner request sends, webhook replies, service email and test messages are not included. Empty or capped pending queue counts do not prove all source events have been discovered. Missing/old aggregate values remain unavailable, not zero. The first observed batch after UTC midnight begins a new count; delayed older batch writes cannot overwrite newer daily counts. Crashes or failed diagnostic writes may lose observations without changing the existing delivery behavior.

The notifier uses at most four fixed D1 rows in `notification_stats` (PWA/Telegram/email and source scan). Each nonempty observed send batch adds one best-effort atomic aggregate write, with one-time lazy initialization only if needed. No per-message log, identities, payload, additional scheduled source queries, Firestore operations or provider calls. Source scan observation uses the existing scan run, sampled on the first five-minute cron slot in each fifteen-minute window; partial/error runs are observed immediately, never imply that the entire source backlog was processed, and do not conflate sending failures with source failure. The manually requested owner health page reads at most four diagnostic rows and treats a scan older than twenty minutes as stale. No production deployment by this PR.

## Optional daily reward reminder

The notifier flag `SKYCLUB_DAILY_REWARD_REMINDER=true` is absent by default. Enable only after the daily reward is available in Booking and the collection-group single-field index on `wallet.lastDailySpin.day` (ascending) is deployed and READY. Deploying the index or enabling the flag requires separate operator approval. Existing TTL settings stay unchanged.

Only existing opted-in Telegram and non-admin PWA devices of a passenger who claimed yesterday's free UTC reward are eligible. No email, owner wildcard, missed-day catch-up, or personalized award amounts. After ordinary notice work, scan one projected page (at most 20 documents) with an exact full-name cursor, a UTC-day lease, and atomic D1 receipt/queue creation. A completed scan, no enabled opt-in channels, or the absent flag adds no candidate Firestore queries. Up to two pending reminders per channel run only when no linked ordinary notice is pending. Immediately before a grouped send, recheck the account removal marker and wallet's last claim day with a two-document masked read, then atomically consume each queue row only if the channel link and lease still match. No Firestore writes. Telegram is quiet text-only; PWA is silent, low urgency, without a picture, and expires at UTC midnight. A definite 429 may retry once, subject to the same checks; ambiguous results are not retried. A concurrent spin after the final check or provider/device delivery delay cannot be undone. The service worker rejects expired-day reminders. Receipt keys contain the UTC day and a digest; no reward amount, name, or email is copied into D1.
