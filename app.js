const tracks = [
  { title: 'Демо-превью', artist: 'Синтезированный звук', palette: 'mini-amber', glyph: '☼', notes: [261.63, 329.63, 392, 493.88] },
  { title: 'Демо-превью', artist: 'Синтезированный звук', palette: 'mini-pink', glyph: '◌', notes: [220, 261.63, 329.63, 392] },
  { title: 'Демо-превью', artist: 'Синтезированный звук', palette: 'mini-blue', glyph: '✳', notes: [196, 246.94, 293.66, 369.99] },
  { title: 'Демо-превью', artist: 'Синтезированный звук', palette: 'mini-amber', glyph: '☼', notes: [246.94, 293.66, 369.99, 440] },
];
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const formatTime = (value) => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
const duration = 18;
const amsterdamClock = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit' });
const amsterdamDate = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Amsterdam', weekday: 'long', day: 'numeric', month: 'long' });
$('#local-time').textContent = amsterdamClock.format(new Date());
$('#local-date').textContent = amsterdamDate.format(new Date()).replace(/^./, (letter) => letter.toLocaleUpperCase('ru-RU'));
let currentTrack = 0;
let playing = false;
let elapsed = 0;
let repeat = false;
let audioContext;
let masterGain;
let chordTimer;
let progressTimer;
let toastTimer;
let chordIndex = 0;


const youtubeTracks = [
  { id: 'R6JsNEKvfuU', title: 'Рюмка водки на столе', artist: 'Григорий Лепс' },
  { id: 'UcBfDtZN4UI', title: 'Из-за тебя', artist: 'Акмаль' },
  { id: 'FI9kclMapEk', title: 'По полюшку', artist: 'Акмаль' },
  { id: '05ilRJsb0QE', title: 'Раневская', artist: 'Акмаль' },
  { id: 'X7wC9-mM2TA', title: 'Терминатор', artist: 'Григорий Лепс' },
  { id: 'ipDp8Ishe3s', title: 'Экспанат', artist: 'Мия Бойка' },
  { id: 'mFzuYJmLYJg', title: 'prime', artist: '' },
];
const youtubeList = $('#youtube-track-list');
const youtubePlayer = $('#youtube-player');
const youtubeStatus = $('#youtube-status');
const trackLabel = (track) => track.artist ? `${track.title} — ${track.artist}` : track.title;
const favoriteTracks = new Set();
try {
  const savedFavorites = JSON.parse(localStorage.getItem('mellow-favorite-videos') || '[]');
  if (Array.isArray(savedFavorites)) savedFavorites.forEach((id) => {
    if (youtubeTracks.some((track) => track.id === id)) favoriteTracks.add(id);
  });
} catch (_) {}
let currentVideoId = youtubeTracks[0].id;
function playYoutubeTrack(track, row) {
  currentVideoId = track.id;
  youtubePlayer.src = `https://www.youtube-nocookie.com/embed/${track.id}?rel=0&playsinline=1&autoplay=1`;
  youtubePlayer.title = `YouTube — ${trackLabel(track)}`;
  youtubeStatus.textContent = `${youtubeTracks.findIndex((item) => item.id === track.id) + 1} из ${youtubeTracks.length} · ${trackLabel(track)}`;
  $$('.youtube-track-row').forEach((item) => item.classList.toggle('is-current', item === row));
}

function renderYoutubeTracks() {
  const orderedTracks = [...youtubeTracks].sort((a, b) => Number(favoriteTracks.has(b.id)) - Number(favoriteTracks.has(a.id)));
  youtubeList.replaceChildren();
  orderedTracks.forEach((track, index) => {
    const row = document.createElement('div');
    row.className = 'youtube-track-row';
    row.classList.toggle('is-current', track.id === currentVideoId);
    const playButton = document.createElement('button');
    playButton.type = 'button';
    playButton.className = 'youtube-track-select';
    playButton.setAttribute('aria-label', `Слушать ${trackLabel(track)} на сайте`);
    const number = document.createElement('span');
    number.className = 'apple-song-number';
    number.textContent = String(index + 1).padStart(2, '0');
    const copy = document.createElement('span');
    copy.className = 'apple-song-copy';
    const title = document.createElement('strong');
    title.textContent = track.title;
    const artist = document.createElement('small');
    artist.textContent = track.artist || 'YouTube';
    copy.append(title, artist);
    playButton.append(number, copy);
    playButton.addEventListener('click', () => playYoutubeTrack(track, row));

    const rowActions = document.createElement('div');
    rowActions.className = 'youtube-row-actions';
    const listenButton = document.createElement('button');
    listenButton.type = 'button';
    listenButton.className = 'youtube-listen-button';
    listenButton.setAttribute('aria-label', `Слушать ${trackLabel(track)} здесь`);
    const listenLabel = document.createElement('span');
    listenLabel.className = 'apple-song-action';
    listenLabel.textContent = '▶ Слушать здесь';
    listenButton.append(listenLabel);
    listenButton.addEventListener('click', () => playYoutubeTrack(track, row));

    const favoriteButton = document.createElement('button');
    favoriteButton.type = 'button';
    favoriteButton.className = 'youtube-favorite';
    const isFavorite = favoriteTracks.has(track.id);
    const favoriteIcon = document.createElement('span');
    favoriteIcon.className = 'youtube-favorite-icon';
    favoriteIcon.setAttribute('aria-hidden', 'true');
    favoriteIcon.textContent = isFavorite ? '♥' : '♡';
    const favoriteLabel = document.createElement('span');
    favoriteLabel.className = 'youtube-favorite-label';
    favoriteLabel.textContent = isFavorite ? 'В избранном' : 'В избранное';
    favoriteButton.append(favoriteIcon, favoriteLabel);
    favoriteButton.setAttribute('aria-pressed', String(isFavorite));
    favoriteButton.setAttribute('aria-label', `${isFavorite ? 'Убрать из' : 'Добавить в'} избранное: ${trackLabel(track)}`);
    favoriteButton.addEventListener('click', () => {
      const willBeFavorite = !favoriteTracks.has(track.id);
      if (willBeFavorite) favoriteTracks.add(track.id);
      else favoriteTracks.delete(track.id);
      try { localStorage.setItem('mellow-favorite-videos', JSON.stringify([...favoriteTracks])); } catch (_) {}
      renderYoutubeTracks();
      showToast(willBeFavorite ? `«${trackLabel(track)}» добавлен в избранное` : `«${trackLabel(track)}» убран из избранного`);
    });
    rowActions.append(listenButton, favoriteButton);
    row.append(playButton, rowActions);
    youtubeList.append(row);
  });
}
renderYoutubeTracks();

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

const themeToggle = $('#theme-toggle');
let activeTheme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
function setTheme(theme, notify = false) {
  activeTheme = theme === 'dark' ? 'dark' : 'light';
  const dark = activeTheme === 'dark';
  document.documentElement.dataset.theme = activeTheme;
  themeToggle.setAttribute('aria-pressed', String(dark));
  themeToggle.setAttribute('aria-label', `Переключить тему; сейчас ${dark ? 'тёмная' : 'светлая'}`);
  themeToggle.title = `Включить ${dark ? 'светлую' : 'тёмную'} тему`;
  $('#theme-icon').textContent = dark ? '☾' : '☼';
  try { localStorage.setItem('mellow-theme', activeTheme); } catch (_) {}
  if (notify) showToast(`Включена ${dark ? 'тёмная' : 'светлая'} тема`);
}
setTheme(activeTheme);
themeToggle.addEventListener('click', () => setTheme(activeTheme === 'dark' ? 'light' : 'dark', true));

const brightnessToggle = $('#brightness-toggle');
const brightnessPanel = $('#brightness-panel');
const brightnessSlider = $('#brightness-slider');
const brightnessValue = $('#brightness-value');
function setBrightness(value) {
  const brightness = Math.min(125, Math.max(65, Number(value) || 100));
  brightnessSlider.value = String(brightness);
  brightnessValue.value = `${brightness}%`;
  brightnessValue.textContent = `${brightness}%`;
  document.documentElement.style.setProperty('--site-brightness', String(brightness / 100));
  try { localStorage.setItem('mellow-brightness', String(brightness)); } catch (_) {}
}
let savedBrightness = 100;
try { savedBrightness = Number(localStorage.getItem('mellow-brightness')) || 100; } catch (_) {}
setBrightness(savedBrightness);
function setBrightnessPanel(open) {
  brightnessPanel.hidden = !open;
  brightnessToggle.setAttribute('aria-expanded', String(open));
  if (open) brightnessSlider.focus();
}
brightnessToggle.addEventListener('click', () => setBrightnessPanel(brightnessPanel.hidden));
brightnessSlider.addEventListener('input', (event) => setBrightness(event.currentTarget.value));
$('#brightness-reset').addEventListener('click', () => setBrightness(100));
document.addEventListener('click', (event) => {
  if (!event.target.closest('.brightness-control') && !brightnessPanel.hidden) setBrightnessPanel(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !brightnessPanel.hidden) {
    setBrightnessPanel(false);
    brightnessToggle.focus();
  }
});

const chatPanel = $('#ai-chat-panel');
const chatToggle = $('#ai-chat-toggle');
const chatClose = $('#ai-chat-close');
const chatForm = $('#ai-chat-form');
const chatInput = $('#ai-chat-input');
const chatMessages = $('#ai-chat-messages');
const chatSend = $('#ai-chat-send');
const chatSuggestions = $('#ai-chat-suggestions');
const chatEndpoint = typeof window.MELLOW_CHAT_ENDPOINT === 'string' ? window.MELLOW_CHAT_ENDPOINT.trim() : '';
const chatHistory = [];
let chatBusy = false;
if (!chatEndpoint) $('#ai-chat-footnote').textContent = 'Чат подготовлен; для ответов ИИ ещё нужен Worker и ключ Gemini. Не отправляй личные данные.';

function setChatOpen(open) {
  chatPanel.hidden = !open;
  chatToggle.setAttribute('aria-expanded', String(open));
  if (open) chatInput.focus();
  else chatToggle.focus();
}
function addChatMessage(kind, text) {
  const message = document.createElement('div');
  message.className = `ai-chat-message ${kind === 'user' ? 'user-message' : 'assistant-message'}`;
  message.textContent = text;
  chatMessages.append(message);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return message;
}
async function sendChatMessage(value) {
  const text = value.trim();
  if (!text || chatBusy) return;
  chatInput.value = '';
  addChatMessage('user', text);
  if (!chatEndpoint) {
    addChatMessage('assistant', 'Чат пока не подключён к серверу ИИ. Нужны URL Cloudflare Worker и секретный ключ Gemini в настройках Cloudflare.');
    return;
  }

  const nextHistory = [...chatHistory, { role: 'user', content: text }];
  chatBusy = true;
  chatInput.disabled = true;
  chatSend.disabled = true;
  chatSuggestions.hidden = true;
  const loadingMessage = addChatMessage('assistant', 'Подбираю ответ…');
  chatMessages.setAttribute('aria-busy', 'true');
  try {
    const response = await fetch(chatEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: nextHistory.slice(-12) }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || typeof data.reply !== 'string') throw new Error(data.error || 'Не удалось получить ответ.');
    loadingMessage.textContent = data.reply;
    chatHistory.push({ role: 'user', content: text }, { role: 'assistant', content: data.reply });
    if (chatHistory.length > 20) chatHistory.splice(0, chatHistory.length - 20);
  } catch (_) {
    loadingMessage.textContent = 'Не получилось связаться с ИИ. Проверь подключение и попробуй ещё раз.';
  } finally {
    chatBusy = false;
    chatInput.disabled = false;
    chatSend.disabled = false;
    chatMessages.setAttribute('aria-busy', 'false');
    chatInput.focus();
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
}
chatToggle.addEventListener('click', () => setChatOpen(chatPanel.hidden));
chatClose.addEventListener('click', () => setChatOpen(false));
chatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  sendChatMessage(chatInput.value);
});
chatSuggestions.addEventListener('click', (event) => {
  const suggestion = event.target.closest('button');
  if (suggestion) sendChatMessage(suggestion.textContent);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !chatPanel.hidden) setChatOpen(false);
});

function getAudio() {
  if (!audioContext) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) {
      showToast('Браузер не поддерживает аудио-превью');
      return false;
    }
    audioContext = new Context();
    masterGain = audioContext.createGain();
    masterGain.gain.value = Number($('#volume').value) / 100 * 0.09;
    masterGain.connect(audioContext.destination);
  }
  if (audioContext.state === 'suspended') audioContext.resume();
  return true;
}

function playChord() {
  if (!playing || !audioContext) return;
  const notes = tracks[currentTrack].notes;
  const root = notes[chordIndex % notes.length];
  chordIndex += 1;
  const now = audioContext.currentTime;
  [root, root * 1.25, root * 1.5].forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    oscillator.type = index === 0 ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(frequency, now);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(index === 0 ? 0.23 : 0.11, now + 0.12);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 2.25);
    oscillator.connect(envelope);
    envelope.connect(masterGain);
    oscillator.start(now);
    oscillator.stop(now + 2.3);
  });
}

function renderPlayer() {
  const track = tracks[currentTrack];
  $('#player-title').textContent = track.title;
  $('#player-artist').textContent = track.artist;
  const cover = $('#player-cover');
  cover.className = `player-cover ${track.palette}`;
  cover.textContent = track.glyph;
  $('#current-time').textContent = formatTime(elapsed);
  $('#total-time').textContent = formatTime(duration);
  $('#progress').value = Math.round(elapsed / duration * 100);
  $('#progress').style.setProperty('--fill', `${elapsed / duration * 100}%`);
  $('#play-symbol').textContent = playing ? 'Ⅱ' : '▶';
  $('#play-pause').setAttribute('aria-label', playing ? 'Приостановить' : 'Воспроизвести');
  $$('.track-row').forEach((row, index) => {
    const isCurrent = index === currentTrack;
    row.classList.toggle('playing', isCurrent && playing);
    $('.track-row-play', row).textContent = isCurrent && playing ? 'Ⅱ' : '▶';
  });
  $('.sound-wave').classList.toggle('is-playing', playing);
}

function startPlayback() {
  if (!getAudio()) return;
  playing = true;
  playChord();
  clearInterval(chordTimer);
  chordTimer = setInterval(playChord, 2450);
  clearInterval(progressTimer);
  progressTimer = setInterval(() => {
    if (!playing) return;
    elapsed += 1;
    if (elapsed >= duration) {
      if (repeat) elapsed = 0;
      else {
        elapsed = duration;
        pausePlayback();
      }
    }
    renderPlayer();
  }, 1000);
  renderPlayer();
}

function pausePlayback() {
  playing = false;
  clearInterval(chordTimer);
  clearInterval(progressTimer);
  renderPlayer();
}

function selectTrack(index, shouldPlay = true) {
  currentTrack = (index + tracks.length) % tracks.length;
  elapsed = 0;
  chordIndex = 0;
  renderPlayer();
  if (shouldPlay) startPlayback();
}

$('#play-pause').addEventListener('click', () => playing ? pausePlayback() : startPlayback());
$('#next').addEventListener('click', () => selectTrack(currentTrack + 1));
$('#previous').addEventListener('click', () => selectTrack(currentTrack - 1));
$('#repeat').addEventListener('click', (event) => {
  repeat = !repeat;
  event.currentTarget.setAttribute('aria-pressed', String(repeat));
  event.currentTarget.setAttribute('aria-label', repeat ? 'Повтор включён' : 'Повтор выключен');
  showToast(repeat ? 'Повтор включён' : 'Повтор выключен');
});
$('#shuffle-control').addEventListener('click', () => {
  const next = Math.floor(Math.random() * tracks.length);
  selectTrack(next === currentTrack ? next + 1 : next);
  showToast('Случайный трек');
});
$('#progress').addEventListener('input', (event) => {
  elapsed = Number(event.target.value) / 100 * duration;
  renderPlayer();
});
$('#volume').addEventListener('input', (event) => {
  const value = Number(event.target.value);
  event.target.style.setProperty('--fill', `${value}%`);
  if (masterGain && audioContext) masterGain.gain.setTargetAtTime(value / 100 * 0.09, audioContext.currentTime, 0.04);
});

$$('.track-row').forEach((row) => row.addEventListener('click', () => {
  const index = Number(row.dataset.track);
  if (currentTrack === index && playing) pausePlayback();
  else selectTrack(index);
}));
$$('[data-open-track]').forEach((button) => button.addEventListener('click', () => selectTrack(Number(button.dataset.openTrack))));
$('[data-play-feature]').addEventListener('click', () => selectTrack(1));
$('[data-play-daily]').addEventListener('click', () => selectTrack(2));

$$('.save-button').forEach((button) => button.addEventListener('click', (event) => {
  event.stopPropagation();
  const saved = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', String(saved));
  button.textContent = saved ? '♥' : '♡';
  const name = $('.card-title-row h3', button.closest('.card-copy')).textContent;
  showToast(saved ? `«${name}» добавлено в твою музыку` : `«${name}» удалено из сохранённого`);
}));
$('#player-save').addEventListener('click', (event) => {
  const saved = event.currentTarget.getAttribute('aria-pressed') !== 'true';
  event.currentTarget.setAttribute('aria-pressed', String(saved));
  event.currentTarget.textContent = saved ? '♥' : '♡';
  showToast(saved ? 'Трек добавлен в сохранённое' : 'Трек удалён из сохранённого');
});

let activeFilter = 'all';
function filterCards() {
  const query = $('#search').value.trim().toLocaleLowerCase('ru');
  let count = 0;
  $$('.collection-card').forEach((card) => {
    const categoryMatches = activeFilter === 'all' || card.dataset.category === activeFilter;
    const searchMatches = !query || `${card.dataset.search} ${$('.card-copy h3', card).textContent}`.toLocaleLowerCase('ru').includes(query);
    const visible = categoryMatches && searchMatches;
    card.hidden = !visible;
    if (visible) count += 1;
  });
  $('#empty-state').hidden = count !== 0;
}
$$('.mood-tab').forEach((tab) => tab.addEventListener('click', () => {
  activeFilter = tab.dataset.filter;
  $$('.mood-tab').forEach((button) => button.classList.toggle('selected', button === tab));
  filterCards();
}));
$('#search').addEventListener('input', filterCards);
$('#search').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.currentTarget.value = '';
    filterCards();
    event.currentTarget.blur();
  }
});

const searchBox = $('.search-box');
$('.search-icon').addEventListener('click', () => {
  if (window.matchMedia('(max-width: 720px)').matches) {
    searchBox.classList.toggle('search-open');
    if (searchBox.classList.contains('search-open')) $('#search').focus();
  } else $('#search').focus();
});
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    searchBox.classList.add('search-open');
    $('#search').focus();
  }
});

$('#create-list').addEventListener('click', () => showToast('Создание плейлиста скоро появится'));
$$('.playlist-link').forEach((button) => button.addEventListener('click', () => {
  const title = button.dataset.mood;
  const index = title === 'В фокусе' ? 2 : title === 'По дороге домой' ? 1 : 0;
  selectTrack(index);
  showToast(`Включаем «${title}»`);
}));
$('.bell-button').addEventListener('click', () => showToast('Ты ничего не пропустил — пока тихо'));
$('.more-btn').addEventListener('click', () => showToast('Настройки профиля скоро появятся'));
$$('.nav-link').forEach((link) => link.addEventListener('click', () => {
  $$('.nav-link').forEach((item) => item.classList.toggle('active', item === link));
}));
renderPlayer();
