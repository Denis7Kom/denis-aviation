import { fleet } from '../data/aircraft.js';
import { flights } from '../data/flights.js';
import pilotHours from '../live-flight/pilot-hours.json';
import { recordedHours } from '../live-flight/summary.js';
import { fleetLink, savedAircraft } from './fleet-links.js';

(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const { siteRoot } = document.body.dataset;
  const { read, setMotion } = window.DKAviation;
  const commandInput = $('#console-input'),
    commandOutput = $('#console-output');
  const commandHistory = [];
  let terminal = null;
  let historyIndex = 0,
    commandDraft = '';
  const commandNames = [
    'help',
    'pilot',
    'flights',
    'hangar',
    'fly',
    'wireframe',
    'motion',
    'hud',
    'clear',
  ];
  const planeAliases = {
    b777: 0,
    b77w: 0,
    'b777-300er': 0,
    'a330-900': 1,
    a339: 1,
    'a330-200': 6,
    a332: 6,
    'a350-1000': 3,
    a35k: 3,
    b737: 7,
    b738: 7,
    'b737-800': 7,
    e190: 8,
    crj7: 9,
    crj700: 9,
    a321: 5,
    'a321-200': 5,
  };
  function consoleLine(text, kind = 'reply') {
    const p = document.createElement('p');
    p.className = 'console-line ' + kind;
    p.textContent = text;
    commandOutput.append(p);
    while (commandOutput.children.length > 60) commandOutput.children[0].remove();
    commandOutput.scrollTop = commandOutput.scrollHeight;
    // The terminal shows the typed command itself.
    if (kind !== 'echo') terminal?.print(text, kind);
    return text;
  }
  function runCommand(raw) {
    const lang = document.documentElement.lang;
    const text = String(raw).trim().slice(0, 120);
    if (!text) return;
    commandHistory.push(text);
    if (commandHistory.length > 50) commandHistory.shift();
    historyIndex = commandHistory.length;
    commandDraft = '';
    commandInput.value = '';
    consoleLine('> ' + text, 'echo');
    const parts = text.toLowerCase().split(/\s+/),
      cmd = parts.shift();
    let reply = '',
      error = false;
    const consoleItalian = {
      'help — commands\npilot — profile\nflights — flight log\nhangar [b777 | a330-900 | a330-200 | a350-1000 | b737-800 | a321-200 | e190 | crj700]\nfly RJFF BIKF — explore a flight\nwireframe — solid / wireframe\nmotion on | off — animations\nhud — control your aircraft\nclear — clear console':
        'help — comandi\npilot — profilo\nflights — voli\nhangar [b777 | a330-900 | a330-200 | a350-1000 | b737-800 | a321-200 | e190 | crj700]\nfly RJFF BIKF — mostra un volo\nwireframe — solido / wireframe\nmotion on | off — animazioni\nhud — controllo dell’aereo\nclear — pulisci la console',
      'Console cleared.': 'Console pulita.',
      'Aircraft not found. Type help.': 'Aeromobile non trovato. Digita help.',
      'hangar opened': 'hangar aperto',
      'Flight not in logbook. Type flights.': 'Volo non presente nel diario. Digita flights.',
      'AFL246 is linked to radar. Bank changes heading; pitch changes altitude.':
        'AFL246 è collegato al radar. Il rollio cambia la prua; il beccheggio cambia la quota.',
      'Unknown command or arguments. Type help.': 'Comando o parametri sconosciuti. Digita help.',
    };
    const say = (ru, en) => (lang === 'it' ? consoleItalian[en] || en : lang === 'en' ? en : ru);
    if (cmd === 'clear' && !parts.length) {
      commandOutput.innerHTML = '';
      terminal?.clear();
      $('#console-status').textContent = say('Консоль очищена.', 'Console cleared.');
      return;
    }
    if (cmd === 'help' && !parts.length)
      reply = say(
        'help — команды\npilot — профиль\nflights — рейсы\nhangar [b777 | a330-900 | a330-200 | a350-1000 | b737-800 | a321-200 | e190 | crj700]\nfly RJFF BIKF — показать рейс\nwireframe — объём / каркас\nmotion on | off — анимации\nhud — управление самолётом\nclear — очистить консоль',
        'help — commands\npilot — profile\nflights — flight log\nhangar [b777 | a330-900 | a330-200 | a350-1000 | b737-800 | a321-200 | e190 | crj700]\nfly RJFF BIKF — explore a flight\nwireframe — solid / wireframe\nmotion on | off — animations\nhud — control your aircraft\nclear — clear console',
      );
    else if (cmd === 'pilot' && !parts.length)
      reply =
        'Denis Komarov / VATSIM ' +
        recordedHours(pilotHours.pilotMinutes) +
        ' h / Infinite Flight 1250+ h / VATRUS';
    else if (cmd === 'flights' && !parts.length)
      reply = flights
        .map((f) => f.from + ' → ' + f.to + ' / ' + f.aircraft + ' / ' + f.duration)
        .join('\n');
    else if (cmd === 'hangar' && parts.length <= 1) {
      const index = parts.length
        ? Object.hasOwn(planeAliases, parts[0])
          ? planeAliases[parts[0]]
          : undefined
        : savedAircraft();
      if (index === undefined) {
        error = true;
        reply = say('Самолёт не найден. Введи help.', 'Aircraft not found. Type help.');
      } else {
        location.assign(fleetLink(index));
        reply = fleet[index].name + ' / ' + say('ангар открыт', 'hangar opened');
      }
    } else if (cmd === 'fly' && parts.length === 2) {
      const i = flights.findIndex(
        (f) => f.from.toLowerCase() === parts[0] && f.to.toLowerCase() === parts[1],
      );
      if (i < 0) {
        error = true;
        reply = say(
          'Такого рейса нет в журнале. Введи flights.',
          'Flight not in logbook. Type flights.',
        );
      } else {
        location.assign(siteRoot + 'destinations/?route=' + i + '#logbook');
        reply = flights[i][lang === 'it' ? 'en' : lang] + ' / ' + flights[i].duration;
      }
    } else if (cmd === 'wireframe' && !parts.length) {
      const view = read('dk-aviation-aircraft-view') === 'wire' ? 'solid' : 'wire';
      location.assign(fleetLink(savedAircraft(), view));
      reply = view === 'wire' ? 'WIREFRAME' : 'SOLID';
    } else if (cmd === 'motion' && parts.length === 1 && ['on', 'off'].includes(parts[0])) {
      setMotion(parts[0] === 'on');
      reply = 'MOTION ' + parts[0].toUpperCase();
    } else if (cmd === 'hud' && !parts.length) {
      location.assign(siteRoot + 'game/#atc');
      reply = say(
        'AFL246 связан с радаром. Крен меняет курс; тангаж — высоту.',
        'AFL246 is linked to radar. Bank changes heading; pitch changes altitude.',
      );
    } else {
      error = true;
      reply = say(
        'Неизвестная команда или параметры. Введи help.',
        'Unknown command or arguments. Type help.',
      );
    }
    consoleLine(reply, error ? 'error' : 'reply');
    $('#console-status').textContent = reply;
  }
  // The longest beginning that all fitting commands share; several of them are named.
  function complete(value) {
    const options = value.startsWith('hangar ')
      ? Object.keys(planeAliases).map((n) => 'hangar ' + n)
      : value.startsWith('motion ')
        ? ['motion on', 'motion off']
        : value.startsWith('fly ')
          ? flights.map((f) => 'fly ' + f.from.toLowerCase() + ' ' + f.to.toLowerCase())
          : commandNames;
    const matches = options.filter((n) => n.startsWith(value.toLowerCase()));
    if (!matches.length) return value;
    if (matches.length > 1) consoleLine(matches.join('   '), 'suggestion');
    let prefix = matches[0];
    while (!matches.every((n) => n.startsWith(prefix))) prefix = prefix.slice(0, -1);
    return prefix;
  }
  $('#console-form').addEventListener('submit', (e) => {
    e.preventDefault();
    runCommand(commandInput.value);
  });
  $$('[data-command]').forEach((b) =>
    b.addEventListener('click', () =>
      terminal ? terminal.outside(b.dataset.command) : runCommand(b.dataset.command),
    ),
  );
  commandInput.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (historyIndex === commandHistory.length) commandDraft = commandInput.value;
      historyIndex = Math.max(0, historyIndex - 1);
      commandInput.value = commandHistory[historyIndex] || commandDraft;
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      historyIndex = Math.min(commandHistory.length, historyIndex + 1);
      commandInput.value =
        historyIndex === commandHistory.length ? commandDraft : commandHistory[historyIndex];
    } else if (e.key === 'Escape') {
      commandInput.value = '';
      historyIndex = commandHistory.length;
    } else if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const value = commandInput.value.toLowerCase();
      if (!value) return;
      const full = complete(value);
      if (full === value) return;
      e.preventDefault();
      commandInput.value = full;
    }
  });

  // The terminal is a larger window onto the same commands; the line below stays for a phone.
  const open = $('#console-open'),
    screen = $('#console-terminal'),
    status = $('#console-status');
  const labels = {
    ru: ['Открыть терминал', 'Вернуть строку', 'Терминал сейчас недоступен, строка работает.'],
    en: ['Open the terminal', 'Back to the line', 'The terminal is not available, the line works.'],
    it: [
      'Apri il terminale',
      'Torna alla riga',
      'Il terminale non è disponibile, la riga funziona.',
    ],
  };
  const welcomes = {
    ru: 'Терминал Denis Aviation. Введи help. Tab дополняет команду, на пустой строке уводит дальше по странице.',
    en: 'Terminal of Denis Aviation. Type help. Tab completes a command and leaves the terminal on an empty line.',
    it: 'Terminale di Denis Aviation. Scrivi help. Tab completa un comando e su una riga vuota esce dal terminale.',
  };
  const speak = (texts) => texts[document.documentElement.lang] ?? texts.ru;
  const label = () => (open.textContent = speak(labels)[terminal ? 1 : 0]);
  let library;
  const readLibrary = () =>
    (library ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src =
        document.body.dataset.siteRoot +
        ('console-terminal.js?v=350' +
          (document.body.dataset.runtimeRevision
            ? '&r=' + document.body.dataset.runtimeRevision
            : ''));
      script.addEventListener('load', () => resolve(window.DKTerminal));
      script.addEventListener('error', () => {
        library = undefined;
        script.remove();
        reject(new Error('The terminal is not available.'));
      });
      document.head.append(script);
    }));
  function show(on) {
    screen.hidden = !on;
    for (const part of [commandOutput, $('#console-form'), $('#console-hint')]) part.hidden = on;
  }
  let opening = false;
  open.addEventListener('click', async () => {
    if (opening) return;
    if (terminal) {
      terminal.close();
      terminal = null;
      show(false);
      label();
      commandInput.focus();
      return;
    }
    opening = true;
    try {
      const create = await readLibrary();
      show(true);
      terminal = create(screen, {
        title: commandOutput.getAttribute('aria-label'),
        welcome: speak(welcomes),
        still: !window.DKAviation.motion || matchMedia('(prefers-reduced-motion: reduce)').matches,
        ...{ run: runCommand, complete, history: commandHistory },
      });
    } catch {
      show(false);
      consoleLine(speak(labels)[2], 'error');
      status.textContent = speak(labels)[2];
    }
    opening = false;
    label();
  });
  document.addEventListener('aviation:language', label);
  label();
  open.hidden = false;
})();
