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

const appleTracks = [
  { title: 'Рюмка водки на столе', artist: 'Григорий Лепс' },
  { title: 'Самый лучший день', artist: 'Григорий Лепс' },
  { title: 'Я поднимаю руки', artist: '' },
  { title: 'Натали', artist: 'Григорий Лепс' },
  { title: 'Она не твоя', artist: 'Григорий Лепс, Стас Пьеха' },
  { title: 'Зеркала', artist: 'Григорий Лепс, Ани Лорак', url: 'https://music.apple.com/ru/song/%D0%B7%D0%B5%D1%80%D0%BA%D0%B0%D0%BB%D0%B0-feat-%D0%B0%D0%BD%D0%B8-%D0%BB%D0%BE%D1%80%D0%B0%D0%BA/828405739' },
  { title: 'Я тебе не верю', artist: 'Григорий Лепс, Ирина Аллегрова' },
  { title: 'Орлы или Вороны', artist: 'Григорий Лепс, Максим Фадеев', url: 'https://music.apple.com/ru/song/%D0%BE%D1%80%D0%BB%D1%8B-%D0%B8%D0%BB%D0%B8-%D0%B2%D0%BE%D1%80%D0%BE%D0%BD%D1%8B-feat-%D0%BC%D0%B0%D0%BA%D1%81%D0%B8%D0%BC-%D1%84%D0%B0%D0%B4%D0%B5%D0%B5%D0%B2/1309636184' },
  { title: 'Что ж ты натворила', artist: 'Григорий Лепс' },
  { title: 'Вечерняя застольная', artist: 'Григорий Лепс, Александр Розенбаум, Иосиф Кобзон' },
  { title: 'Обернитесь', artist: 'Григорий Лепс, Валерий Меладзе' },
  { title: 'Я счастливый', artist: 'Григорий Лепс' },
  { title: 'Парус', artist: 'Григорий Лепс' },
  { title: 'Кольщик', artist: '' },
  { title: 'Уходи по-английски', artist: 'Григорий Лепс, Ани Лорак' },
  { title: 'Лондон', artist: 'Григорий Лепс, Тимати' },
  { title: 'Терминатор', artist: 'Григорий Лепс' },
  { title: 'Старый чёрт', artist: 'Григорий Лепс' },
  { title: 'Крыса-ревность', artist: 'Григорий Лепс' },
  { title: 'Я слушал дождь', artist: 'Григорий Лепс' },
  { title: 'Царица', artist: 'ANNA ASTI', url: 'https://music.apple.com/ru/album/%D1%86%D0%B0%D1%80%D0%B8%D1%86%D0%B0/1695852449?i=1695852450' },
];

const appleTrackList = $('#apple-track-list');
appleTracks.forEach((track, index) => {
  const link = document.createElement('a');
  const query = `${track.title} ${track.artist}`.trim();
  link.className = 'apple-song-row';
  link.href = track.url || `https://music.apple.com/search?term=${encodeURIComponent(query)}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const number = document.createElement('span');
  number.className = 'apple-song-number';
  number.textContent = String(index + 1).padStart(2, '0');
  const copy = document.createElement('span');
  copy.className = 'apple-song-copy';
  const title = document.createElement('strong');
  title.textContent = track.title;
  const artist = document.createElement('small');
  artist.textContent = track.artist || 'Открыть поиск Apple Music';
  const action = document.createElement('span');
  action.className = 'apple-song-action';
  action.textContent = 'Apple Music ↗';
  copy.append(title, artist);
  link.append(number, copy, action);
  appleTrackList.append(link);
});

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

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
