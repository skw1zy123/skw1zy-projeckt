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
let language = 'ru';
try {
  const storedLanguage = localStorage.getItem('mellow-language');
  if (storedLanguage === 'en' || storedLanguage === 'ru') language = storedLanguage;
} catch (_) {}
const tr = (ru, en) => language === 'en' ? en : ru;
function setDirectText(selector, values) {
  const list = Array.isArray(values) ? values : [values];
  $$(selector).forEach((element, index) => {
    const value = list[Math.min(index, list.length - 1)];
    const textNodes = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE);
    if (textNodes.length) {
      textNodes[0].nodeValue = value;
      textNodes.slice(1).forEach((node) => { node.nodeValue = ''; });
    }
  });
}
function setTextContent(selector, values) {
  const list = Array.isArray(values) ? values : [values];
  $$(selector).forEach((element, index) => { element.textContent = list[Math.min(index, list.length - 1)]; });
}


const youtubeTracks = [
  { id: 'cEQ6-8J-P3I', title: 'Зачем', artist: '5sta Family' },
  { id: 'vSfXINp1Kzg', title: 'Lampochki', artist: 'ARTIK & ASTI' },
  { id: '04x3RshrpG8', title: 'ЭКСПОНАТ', artist: 'MIA BOYKA' },
  { id: 'csjdMjXtMaA', title: 'Шпилька-каблучок', artist: 'Лолита' },
];
const youtubeList = $('#youtube-track-list');
const youtubePlayer = $('#youtube-player');
const youtubeStatus = $('#youtube-status');
const youtubePlaylistReset = $('#youtube-playlist-reset');
const youtubePlaylistUrl = 'https://www.youtube-nocookie.com/embed/videoseries?list=PLT0uQvHllNyA&rel=0';
const trackLabel = (track) => `${track.title} — ${track.artist}`;
const favoriteTracks = new Set();
try {
  const savedFavorites = JSON.parse(localStorage.getItem('mellow-favorite-youtube') || '[]');
  if (Array.isArray(savedFavorites)) savedFavorites.forEach((id) => {
    if (youtubeTracks.some((track) => track.id === id)) favoriteTracks.add(id);
  });
} catch (_) {}
let currentYoutubeId = null;
function selectYoutubeTrack(track, row) {
  currentYoutubeId = track.id;
  youtubePlayer.src = `https://www.youtube-nocookie.com/embed/${track.id}?list=PLT0uQvHllNyA&rel=0`;
  youtubePlayer.title = `YouTube Music — ${trackLabel(track)}`;
  youtubeStatus.textContent = `${youtubeTracks.findIndex((item) => item.id === track.id) + 1} ${tr('из', 'of')} ${youtubeTracks.length} · ${trackLabel(track)}`;
  youtubePlaylistReset.hidden = false;
  $$('.youtube-track-row').forEach((item) => {
    item.classList.toggle('is-current', item === row);
    $('.youtube-track-select', item).setAttribute('aria-pressed', String(item === row));
  });
}
function showYoutubePlaylist() {
  currentYoutubeId = null;
  youtubePlayer.src = youtubePlaylistUrl;
  youtubePlayer.title = tr('YouTube Music — треки Mellow', 'YouTube Music — Mellow tracks');
  youtubeStatus.textContent = tr('Плейлист · 4 трека', 'Playlist · 4 tracks');
  youtubePlaylistReset.hidden = true;
  $$('.youtube-track-row').forEach((item) => {
    item.classList.remove('is-current');
    $('.youtube-track-select', item).setAttribute('aria-pressed', 'false');
  });
}
youtubePlaylistReset.addEventListener('click', showYoutubePlaylist);

function renderYoutubeTracks() {
  const orderedTracks = [...youtubeTracks].sort((a, b) => Number(favoriteTracks.has(b.id)) - Number(favoriteTracks.has(a.id)));
  youtubeList.replaceChildren();
  orderedTracks.forEach((track, index) => {
    const row = document.createElement('div');
    row.className = 'youtube-track-row';
    row.classList.toggle('is-current', track.id === currentYoutubeId);
    const selectButton = document.createElement('button');
    selectButton.type = 'button';
    selectButton.className = 'youtube-track-select';
    selectButton.setAttribute('aria-label', tr(`Включить ${trackLabel(track)} в плеере YouTube Music`, `Play ${trackLabel(track)} in the YouTube Music player`));
    selectButton.setAttribute('aria-pressed', String(track.id === currentYoutubeId));
    const number = document.createElement('span');
    number.className = 'apple-song-number';
    number.textContent = String(index + 1).padStart(2, '0');
    const copy = document.createElement('span');
    copy.className = 'apple-song-copy';
    const title = document.createElement('strong');
    title.textContent = track.title;
    const artist = document.createElement('small');
    artist.textContent = track.artist;
    copy.append(title, artist);
    selectButton.append(number, copy);
    selectButton.addEventListener('click', () => selectYoutubeTrack(track, row));

    const rowActions = document.createElement('div');
    rowActions.className = 'youtube-row-actions';
    const loadButton = document.createElement('button');
    loadButton.type = 'button';
    loadButton.className = 'youtube-load-button';
    loadButton.setAttribute('aria-label', tr(`Включить ${trackLabel(track)} в плеере`, `Play ${trackLabel(track)} in player`));
    const loadLabel = document.createElement('span');
    loadLabel.className = 'apple-song-action';
    loadLabel.textContent = tr('▶ Включить', '▶ Play');
    loadButton.append(loadLabel);
    loadButton.addEventListener('click', () => selectYoutubeTrack(track, row));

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
    favoriteLabel.textContent = isFavorite ? tr('В избранном', 'In favorites') : tr('В избранное', 'Add to favorites');
    favoriteButton.append(favoriteIcon, favoriteLabel);
    favoriteButton.setAttribute('aria-pressed', String(isFavorite));
    favoriteButton.setAttribute('aria-label', tr(`${isFavorite ? 'Убрать из' : 'Добавить в'} избранное: ${trackLabel(track)}`, `${isFavorite ? 'Remove from' : 'Add to'} favorites: ${trackLabel(track)}`));
    favoriteButton.addEventListener('click', () => {
      const willBeFavorite = !favoriteTracks.has(track.id);
      if (willBeFavorite) favoriteTracks.add(track.id);
      else favoriteTracks.delete(track.id);
      try { localStorage.setItem('mellow-favorite-youtube', JSON.stringify([...favoriteTracks])); } catch (_) {}
      renderYoutubeTracks();
      showToast(willBeFavorite ? tr(`«${trackLabel(track)}» добавлен в избранное`, `“${trackLabel(track)}” added to favorites`) : tr(`«${trackLabel(track)}» убран из избранного`, `“${trackLabel(track)}” removed from favorites`));
    });
    rowActions.append(loadButton, favoriteButton);
    row.append(selectButton, rowActions);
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
  themeToggle.setAttribute('aria-label', tr(`Переключить тему; сейчас ${dark ? 'тёмная' : 'светлая'}`, `Toggle theme; currently ${dark ? 'dark' : 'light'}`));
  themeToggle.title = tr(`Включить ${dark ? 'светлую' : 'тёмную'} тему`, `Switch to ${dark ? 'light' : 'dark'} theme`);
  $('#theme-icon').textContent = dark ? '☾' : '☼';
  try { localStorage.setItem('mellow-theme', activeTheme); } catch (_) {}
  if (notify) showToast(tr(`Включена ${dark ? 'тёмная' : 'светлая'} тема`, `${dark ? 'Dark' : 'Light'} theme enabled`));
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

const languageSelect = $('#language-select');
function applyLanguage() {
  const en = language === 'en';
  const directText = en ? {
    '.side-label': ['YOUR MUSIC', 'YOUR PLAYLISTS'],
    '.nav-link': ['Overview', 'Collections', 'Tracks'],
    '.playlist-link': ['Slow morning', 'In focus', 'On the way home'],
    '.profile-copy span': 'Quiet listener',
    '.side-note': 'YOUR PERSONAL RADIO',
    '.crumb-current': 'Your music',
    '.intro-row .eyebrow': 'TUNE YOUR SOUND TO YOU',
    '.featured-playlist .hero-kicker': 'WEEKLY PLAYLIST',
    '.hero-play': 'Listen to playlist',
    '.daily-topline': 'EDITOR’S PICK',
    '.daily-label': 'TODAY’S PICK',
    '.daily-info h2': 'Clear your mind',
    '.daily-subtitle': 'Soft focus, clear head',
    '.collections-section .section-eyebrow': 'MADE WITH CARE',
    '.collections-section .text-link': 'All playlists ',
    '.mood-tab': ['All moods', 'Calm', 'Energy', 'Focus'],
    '.card-copy h3': ['Slow morning', 'City pulse', 'Room to think', 'After the rain'],
    '.card-copy p': ['Warm indie folk · 36 min', 'Electronic on the go · 42 min', 'Wordless ambient · 55 min', 'Jazz and quiet soul · 31 min'],
    '.tracks-section .section-eyebrow': 'YOUR LIST',
    '.empty-state': 'Nothing found. Try another mood.',
    '.tracks-section .demo-note': 'Choose a song to load it in the official YouTube player. Playback and embedding depend on YouTube availability and video settings. The Mellow player below is a separate synthesized demo.',
    '.track-heading h2': 'Listen right here',
    '.track-heading > span': 'YouTube Music · embedded player',
    '.apple-list-heading span': ['PLAYLIST TRACKS', '♥ Favorites appear first'],
    '#youtube-playlist-reset': 'Back to playlist',
    '.page-footer span': ['© mellow radio, 2026', 'Made by hand, with good taste', 'AMSTERDAM · '],
    '.player-track-copy strong': 'Demo preview',
    '.player-track-copy span': 'Synthesized sound',
    '#brightness-panel > label': 'Interface brightness ',
    '#brightness-help span': ['Dimmer', 'Brighter'],
    '#brightness-reset': 'Reset',
  } : {
    '.side-label': ['ТВОЯ МУЗЫКА', 'ТВОИ ПЛЕЙЛИСТЫ'],
    '.nav-link': ['Обзор', 'Подборки', 'Треки'],
    '.playlist-link': ['Медленное утро', 'В фокусе', 'По дороге домой'],
    '.profile-copy span': 'Тихий меломан',
    '.side-note': 'ТВОЙ ЛИЧНЫЙ РАДИОЭФИР',
    '.crumb-current': 'Твоя музыка',
    '.intro-row .eyebrow': 'НАСТРОЙ ЗВУК ПОД СЕБЯ',
    '.featured-playlist .hero-kicker': 'ПОДБОРКА НЕДЕЛИ',
    '.hero-play': 'Слушать подборку',
    '.daily-topline': 'ВЫБОР РЕДАКЦИИ',
    '.daily-label': 'СЕГОДНЯШНИЙ ВЫБОР',
    '.daily-info h2': 'Собраться с мыслями',
    '.daily-subtitle': 'Мягкий фокус, ясная голова',
    '.collections-section .section-eyebrow': 'СОБРАНО С ЛЮБОВЬЮ',
    '.collections-section .text-link': 'Все подборки ',
    '.mood-tab': ['Все настроения', 'Спокойно', 'Энергия', 'Фокус'],
    '.card-copy h3': ['Медленное утро', 'Пульс города', 'Пространство для мыслей', 'После дождя'],
    '.card-copy p': ['Тёплый инди-фолк · 36 мин', 'Электроника на ходу · 42 мин', 'Эмбиент без слов · 55 мин', 'Джаз и тихий соул · 31 мин'],
    '.tracks-section .section-eyebrow': 'ТВОЙ СПИСОК',
    '.empty-state': 'Пока ничего не нашлось. Попробуй другое настроение.',
    '.tracks-section .demo-note': 'Выбери песню, чтобы открыть её в официальном плеере YouTube. Воспроизведение и возможность встраивания зависят от YouTube и настроек видео. Нижний плеер Mellow — отдельное синтезированное демо.',
    '.track-heading h2': 'Слушай прямо здесь',
    '.track-heading > span': 'YouTube Music · встроенный плеер',
    '.apple-list-heading span': ['ТРЕКИ ПЛЕЙЛИСТА', '♥ избранное будет сверху'],
    '#youtube-playlist-reset': 'Весь плейлист',
    '.page-footer span': ['© mellow radio, 2026', 'Собрано вручную, с хорошим чувством', 'АМСТЕРДАМ · '],
    '.player-track-copy strong': 'Демо-превью',
    '.player-track-copy span': 'Синтезированный звук',
    '#brightness-panel > label': 'Яркость интерфейса ',
    '#brightness-help span': ['Темнее', 'Светлее'],
    '#brightness-reset': 'Сбросить',
  };
  Object.entries(directText).forEach(([selector, value]) => setDirectText(selector, value));
  const kickerTextNodes = [...$('.featured-playlist .hero-kicker').childNodes].filter((node) => node.nodeType === Node.TEXT_NODE);
  if (kickerTextNodes.length > 1) kickerTextNodes[1].nodeValue = en ? ' No. 024' : ' № 024';
  setTextContent('.card-copy h3', directText['.card-copy h3']);
  setTextContent('.card-copy p', directText['.card-copy p']);
  $('#page-title').innerHTML = en ? 'Music that<br /><em>gets the moment.</em>' : 'Музыка, которая<br /><em>понимает момент.</em>';
  $('.intro-copy').innerHTML = en ? 'Not just playlists.<br />Little worlds — <span>for your today.</span>' : 'Не просто плейлисты.<br />Маленькие миры — <span>для твоего сегодня.</span>';
  const durationNodes = [...$('.hero-duration').childNodes].filter((node) => node.nodeType === Node.TEXT_NODE);
  if (durationNodes.length > 1) {
    durationNodes[0].nodeValue = en ? '12 tracks ' : '12 треков ';
    durationNodes[1].nodeValue = en ? ' 48 min' : ' 48 мин';
  }
  $('.featured-playlist h2').innerHTML = en ? 'Night<br />drive' : 'Ночной<br />маршрут';
  $('.hero-description').innerHTML = en ? 'The city has gone quiet.<br />Your thoughts haven’t.' : 'Город уже стих.<br />Твои мысли — ещё нет.';
  $('.section-heading h2').innerHTML = en ? 'Find your <span>right now.</span>' : 'Найди своё <span>сейчас.</span>';
  $('#search').placeholder = en ? 'Find a mood or a track' : 'Найти настроение или трек';
  $('#search').setAttribute('aria-label', en ? 'Find a mood or a track' : 'Найти настроение или трек');
  $('.brand').setAttribute('aria-label', en ? 'Mellow — home' : 'Mellow — на главную');
  $('#create-list').setAttribute('aria-label', en ? 'Create playlist' : 'Создать плейлист');
  $('#player-save').setAttribute('aria-label', en ? 'Save current demo' : 'Сохранить демо');
  $('.skip-link').textContent = en ? 'Skip to playlists' : 'Перейти к подборкам';
  $('.language-picker select').setAttribute('aria-label', en ? 'Language' : 'Язык');
  $('#shuffle-control').setAttribute('aria-label', en ? 'Shuffle' : 'Перемешать');
  $('#previous').setAttribute('aria-label', en ? 'Previous track' : 'Предыдущий трек');
  $('#play-pause').setAttribute('aria-label', en ? (playing ? 'Pause' : 'Play') : (playing ? 'Приостановить' : 'Воспроизвести'));
  $('#next').setAttribute('aria-label', en ? 'Next track' : 'Следующий трек');
  $('#repeat').setAttribute('aria-label', en ? (repeat ? 'Repeat on' : 'Repeat off') : (repeat ? 'Повтор включён' : 'Повтор выключен'));
  $('#progress').setAttribute('aria-label', en ? 'Playback position' : 'Позиция воспроизведения');
  $('#volume').setAttribute('aria-label', en ? 'Volume' : 'Громкость');
  $('.bell-button').setAttribute('aria-label', en ? 'Notifications' : 'Уведомления');
  $('.more-btn').setAttribute('aria-label', en ? 'Profile settings' : 'Настройки профиля');
  $('.player').setAttribute('aria-label', en ? 'Mellow synthesized demo player' : 'Синтезированное демо Mellow');
  $('#brightness-toggle').setAttribute('aria-label', en ? 'Adjust brightness' : 'Настроить яркость');
  $('#brightness-toggle').title = en ? 'Adjust brightness' : 'Настроить яркость';
  $('#theme-toggle').setAttribute('aria-label', en ? `Toggle theme; currently ${activeTheme}` : `Переключить тему; сейчас ${activeTheme === 'dark' ? 'тёмная' : 'светлая'}`);
  $('#theme-toggle').title = en ? `Switch to ${activeTheme === 'dark' ? 'light' : 'dark'} theme` : `Включить ${activeTheme === 'dark' ? 'светлую' : 'тёмную'} тему`;
  $('#theme-icon').textContent = activeTheme === 'dark' ? '☾' : '☼';
  $('#local-date').textContent = new Intl.DateTimeFormat(en ? 'en-GB' : 'ru-RU', { timeZone: 'Europe/Amsterdam', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).replace(/^./, (letter) => letter.toLocaleUpperCase(en ? 'en-GB' : 'ru-RU'));
  document.documentElement.lang = language;
  document.title = en ? 'Mellow — music for your mood' : 'Mellow — музыка под настроение';
  $('meta[name="description"]').content = en ? 'Mellow — curated music for every mood. Find your sound today.' : 'Mellow — музыкальные подборки для любого настроения. Находи свой звук сегодня.';
  languageSelect.value = language;
  const selectedYoutubeTrack = youtubeTracks.find((track) => track.id === currentYoutubeId);
  youtubeStatus.textContent = selectedYoutubeTrack
    ? `${youtubeTracks.findIndex((track) => track.id === currentYoutubeId) + 1} ${en ? 'of' : 'из'} ${youtubeTracks.length} · ${trackLabel(selectedYoutubeTrack)}`
    : tr('Плейлист · 4 трека', 'Playlist · 4 tracks');
  youtubePlayer.title = selectedYoutubeTrack
    ? `${en ? 'YouTube Music player' : 'Плеер YouTube Music'} — ${trackLabel(selectedYoutubeTrack)}`
    : tr('YouTube Music — треки Mellow', 'YouTube Music — Mellow tracks');
  $('[data-play-feature]').setAttribute('aria-label', en ? 'Listen to Night drive playlist' : 'Слушать подборку Ночной маршрут');
  $('[data-play-daily]').setAttribute('aria-label', en ? 'Listen to Clear your mind' : 'Слушать Собраться с мыслями');
  $$('[data-open-track]').forEach((button, index) => button.setAttribute('aria-label', `${en ? 'Listen to playlist' : 'Слушать подборку'} ${directText['.card-copy h3'][index]}`));
  renderYoutubeTracks();
  setTheme(activeTheme);
}
function handleLanguageChange() {
  const selectedLanguage = languageSelect.value === 'en' ? 'en' : 'ru';
  if (selectedLanguage === language) return;
  language = selectedLanguage;
  try { localStorage.setItem('mellow-language', language); } catch (_) {}
  applyLanguage();
  showToast(language === 'en' ? 'Language changed to English' : 'Язык изменён на русский');
}
languageSelect.addEventListener('input', handleLanguageChange);
languageSelect.addEventListener('change', handleLanguageChange);
applyLanguage();

function getAudio() {
  if (!audioContext) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) {
      showToast(tr('Браузер не поддерживает аудио-превью', 'This browser does not support the audio demo'));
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
  $('#player-title').textContent = tr(track.title, 'Demo preview');
  $('#player-artist').textContent = tr(track.artist, 'Synthesized sound');
  const cover = $('#player-cover');
  cover.className = `player-cover ${track.palette}`;
  cover.textContent = track.glyph;
  $('#current-time').textContent = formatTime(elapsed);
  $('#total-time').textContent = formatTime(duration);
  $('#progress').value = Math.round(elapsed / duration * 100);
  $('#progress').style.setProperty('--fill', `${elapsed / duration * 100}%`);
  $('#play-symbol').textContent = playing ? 'Ⅱ' : '▶';
  $('#play-pause').setAttribute('aria-label', tr(playing ? 'Приостановить' : 'Воспроизвести', playing ? 'Pause' : 'Play'));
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
  event.currentTarget.setAttribute('aria-label', tr(repeat ? 'Повтор включён' : 'Повтор выключен', repeat ? 'Repeat on' : 'Repeat off'));
  showToast(tr(repeat ? 'Повтор включён' : 'Повтор выключен', repeat ? 'Repeat on' : 'Repeat off'));
});
$('#shuffle-control').addEventListener('click', () => {
  const next = Math.floor(Math.random() * tracks.length);
  selectTrack(next === currentTrack ? next + 1 : next);
  showToast(tr('Случайный трек', 'Random track'));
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
  showToast(saved ? tr(`«${name}» добавлено в твою музыку`, `“${name}” added to your music`) : tr(`«${name}» удалено из сохранённого`, `“${name}” removed from saved`));
}));
$('#player-save').addEventListener('click', (event) => {
  const saved = event.currentTarget.getAttribute('aria-pressed') !== 'true';
  event.currentTarget.setAttribute('aria-pressed', String(saved));
  event.currentTarget.textContent = saved ? '♥' : '♡';
  showToast(saved ? tr('Демо добавлено в сохранённое', 'Demo added to saved') : tr('Демо удалено из сохранённого', 'Demo removed from saved'));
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

$('#create-list').addEventListener('click', () => showToast(tr('Создание плейлиста скоро появится', 'Playlist creation is coming soon')));
$$('.playlist-link').forEach((button) => button.addEventListener('click', () => {
  const title = button.dataset.mood;
  const index = title === 'В фокусе' ? 2 : title === 'По дороге домой' ? 1 : 0;
  selectTrack(index);
  const englishTitle = title === 'В фокусе' ? 'In focus' : title === 'По дороге домой' ? 'On the way home' : 'Slow morning';
  showToast(tr(`Включаем «${title}»`, `Playing “${englishTitle}”`));
}));
$('.bell-button').addEventListener('click', () => showToast(tr('Ты ничего не пропустил — пока тихо', 'You haven’t missed anything — all quiet')));
$('.more-btn').addEventListener('click', () => showToast(tr('Настройки профиля скоро появятся', 'Profile settings are coming soon')));
$$('.nav-link').forEach((link) => link.addEventListener('click', () => {
  $$('.nav-link').forEach((item) => item.classList.toggle('active', item === link));
}));
renderPlayer();
