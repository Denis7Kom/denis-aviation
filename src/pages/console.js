import { fleet } from '../data/aircraft.js';
import { flights } from '../data/flights.js';
import { fleetLink, savedAircraft } from './fleet-links.js';

(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const { read, setMotion } = window.DKAviation;
  const commandInput = $('#console-input'),
    commandOutput = $('#console-output');
  const commandHistory = [];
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
    'a330-300': 2,
    a333: 2,
    'a350-1000': 3,
    a35k: 3,
    b737: 4,
    'b737-700': 4,
    'b737-7': 4,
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
      $('#console-status').textContent = say('Консоль очищена.', 'Console cleared.');
      return;
    }
    if (cmd === 'help' && !parts.length)
      reply = say(
        'help — команды\npilot — профиль\nflights — рейсы\nhangar [b777 | a330-900 | a330-300 | a350-1000 | b737-700 | a321-200]\nfly RJFF BIKF — показать рейс\nwireframe — объём / каркас\nmotion on | off — анимации\nhud — управление самолётом\nclear — очистить консоль',
        'help — commands\npilot — profile\nflights — flight log\nhangar [b777 | a330-900 | a330-300 | a350-1000 | b737-700 | a321-200]\nfly RJFF BIKF — explore a flight\nwireframe — solid / wireframe\nmotion on | off — animations\nhud — control your aircraft\nclear — clear console',
      );
    else if (cmd === 'pilot' && !parts.length)
      reply = 'Denis Komarov / VATSIM 250+ h / Infinite Flight 600+ h / VATRUS';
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
        location.assign('../flights/?route=' + i + '#logbook');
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
      location.assign('../flights/#atc');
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
  $('#console-form').addEventListener('submit', (e) => {
    e.preventDefault();
    runCommand(commandInput.value);
  });
  $$('[data-command]').forEach((b) =>
    b.addEventListener('click', () => runCommand(b.dataset.command)),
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
      const options = value.startsWith('hangar ')
        ? Object.keys(planeAliases).map((n) => 'hangar ' + n)
        : value.startsWith('motion ')
          ? ['motion on', 'motion off']
          : value.startsWith('fly ')
            ? flights.map((f) => 'fly ' + f.from.toLowerCase() + ' ' + f.to.toLowerCase())
            : commandNames;
      const matches = options.filter((n) => n.startsWith(value));
      if (!matches.length) return;
      if (matches.length === 1) {
        e.preventDefault();
        commandInput.value = matches[0];
      } else {
        let prefix = matches[0];
        while (!matches.every((n) => n.startsWith(prefix))) prefix = prefix.slice(0, -1);
        if (prefix.length > value.length) {
          e.preventDefault();
          commandInput.value = prefix;
        }
        consoleLine(matches.join('   '), 'suggestion');
      }
    }
  });
})();
