# Mellow AI Chat Worker

Этот Worker хранит Gemini API key на сервере и предоставляет странице Mellow endpoint `POST /api/chat`. Сайт передаёт выбранный язык интерфейса (`ru`/`en`), а Worker задаёт Gemini язык ответа. Worker не сохраняет историю в базе или собственных логах; сообщения отправляются Gemini для генерации ответа и остаются в памяти открытой вкладки. Обработка на стороне Gemini определяется условиями Google. Worker ограничивает запрос до 15 сообщений в минуту с одного IP, а также ограничивает размер запроса и длину каждого сообщения.

## Развёртывание вручную

1. Создай Gemini API key в Google AI Studio и включи необходимые лимиты/бюджет для API.
2. Установи Node.js и выполни из этой папки:

   ```sh
   npx wrangler login
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler deploy
   ```

   Вставляй ключ только в защищённый запрос Wrangler/Cloudflare. Не добавляй его в `chat-config.js`, `app.js`, Git или сообщения чата.
3. Wrangler выведет URL Worker вида `https://mellow-ai-chat.<твой-аккаунт>.workers.dev`. В `../chat-config.js` укажи endpoint:

   ```js
   window.MELLOW_CHAT_ENDPOINT = 'https://mellow-ai-chat.<твой-аккаунт>.workers.dev/api/chat';
   ```

4. Запушь изменение `chat-config.js` в ветку сайта, чтобы обновился GitHub Pages.

В `wrangler.toml` уже заданы модель Gemini Flash и разрешённый origin GitHub Pages сайта. Перед первой публикацией проверь, что домен в `ALLOWED_ORIGINS` совпадает с адресом сайта. Локальный preview и другие домены по умолчанию не разрешены. Для защиты от расходов настрой квоты/бюджет у Gemini и не публикуй URL endpoint как секрет — он публичный, безопасность обеспечивают секретный ключ на Worker, CORS и rate limiter.
