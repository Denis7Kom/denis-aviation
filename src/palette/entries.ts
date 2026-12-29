import { fleet } from '../data/aircraft.js';
import { airportCity, airportLabel, airportName, routeLabel } from '../data/airport-labels.js';
import { airports } from '../data/airports.js';
import { flights } from '../data/flights.js';
import { pick, type Language, type Words } from '../data/language.ts';

export type Kind = 'page' | 'flight' | 'airport' | 'aircraft' | 'setting';
export type Setting = { lang: Language } | { motion: boolean };
export type Entry = {
  id: string;
  kind: Kind;
  title: string;
  note: string;
  /** Everything the entry can be found by, in all languages of the site. */
  words: string[];
  /** Address from the root of the site; a setting has none. */
  path?: string;
  setting?: Setting;
};

type Place = { path: string; name: Words; words?: string };
const HOME: Words = ['Главная', 'Home', 'Home'];
const FLIGHTS: Words = ['Рейсы', 'Flights', 'Voli'];
const HANGAR: Words = ['Ангар', 'Hangar', 'Hangar'];
const ROUTES: Words = ['Маршруты', 'Routes', 'Rotte'];
const SIMULATION: Words = ['Симуляция', 'Simulation', 'Simulazione'];
const CABINET: Words = ['Кабинет', 'Cabinet', 'Area personale'];
const HELP: Words = ['Справка', 'Help', 'Aiuto'];

const places: Array<Place & { part?: Words }> = [
  { path: './', name: HOME, words: 'live flight текущий рейс радар' },
  { path: 'flights/', name: FLIGHTS },
  { path: 'fleet/', name: HANGAR, words: 'самолёты aircraft aerei' },
  { path: 'destinations/', name: ROUTES },
  { path: 'game/', name: SIMULATION, words: 'игра game gioco' },
  {
    path: 'flights/#schedule',
    name: ['Расписание рейсов', 'Flight schedule', 'Orario dei voli'],
    part: FLIGHTS,
    words: 'timetable табло ближайшие рейсы',
  },
  {
    path: 'fleet/#flying',
    name: ['Виртуальный ангар', 'Virtual hangar', 'Hangar virtuale'],
    part: HANGAR,
    words: 'fleet flotta флот самолёты aircraft',
  },
  {
    path: 'destinations/#logbook',
    name: ['Журнал полётов', 'Flight log', 'Diario di volo'],
    part: ROUTES,
    words: 'logbook маршруты routes',
  },
  {
    path: 'destinations/#airports',
    name: ['Аэропорты', 'Airports', 'Aeroporti'],
    part: ROUTES,
    words: 'география destinations destinazioni карта глобус map hub',
  },
  {
    path: 'flights/#events',
    name: ['События VATSIM', 'VATSIM events', 'Eventi VATSIM'],
    part: FLIGHTS,
    words: 'календарь calendar calendario',
  },
  {
    path: 'game/#simulation',
    name: ['Радар-игра', 'Radar game', 'Gioco radar'],
    part: SIMULATION,
    words: 'диспетчер симулятор simulation atc hud',
  },
  {
    path: 'fleet/#gallery',
    name: ['Галерея', 'Gallery', 'Galleria'],
    part: HANGAR,
    words: 'фото снимки photos foto',
  },
  {
    path: 'flights/#sim-reservations',
    name: ['Купить билет', 'Buy a ticket', 'Acquista un biglietto'],
    part: FLIGHTS,
    words: 'билеты tickets biglietti бронирование место buy booking seat prenotazione posto',
  },
  { path: 'account/', name: CABINET, words: 'account аккаунт вход sign in' },
  {
    path: 'requests.html',
    name: ['Полететь вместе', 'Fly together', 'Voliamo insieme'],
    part: FLIGHTS,
    words:
      'мои заявки заявка диспетчер совместный полёт my requests request atc joint flight le mie richieste richiesta volo insieme',
  },
  {
    path: 'account/#tickets',
    name: ['Мои билеты', 'My tickets', 'I miei biglietti'],
    part: CABINET,
    words: 'посадочный талон boarding pass',
  },
  {
    path: 'account/#club',
    name: ['SkyClub', 'SkyClub', 'SkyClub'],
    part: CABINET,
    words: 'баллы уровни points tiers punti livelli',
  },
  {
    path: 'account/#profile',
    name: ['Настройки', 'Settings', 'Impostazioni'],
    part: CABINET,
    words: 'уведомления notifications notifiche telegram',
  },
  { path: 'about/', name: HELP, words: 'помощь путеводитель guide guida' },
  {
    path: 'flights/#how-to-buy',
    name: ['Как купить билет', 'How to buy a ticket', 'Come acquistare un biglietto'],
    part: FLIGHTS,
    words: 'инструкция steps passi',
  },
  {
    path: './#about',
    name: ['О пилоте', 'About the pilot', 'Il pilota'],
    part: HOME,
    words: 'денис комаров denis komarov about chi sono',
  },
  {
    path: './#projects',
    name: ['Консоль', 'Console', 'Console'],
    part: HOME,
    words: 'терминал terminal код code',
  },
  {
    path: 'game/#resources',
    name: ['Полезные ссылки', 'Useful links', 'Link utili'],
    part: SIMULATION,
    words: 'ресурсы сайты resources risorse vatsim msfs infinite flight gsx faa easa правила',
  },
  {
    path: 'destinations/#resource-nav',
    name: ['Карты и слежение за рейсами', 'Charts and tracking', 'Carte e tracciamento'],
    part: ROUTES,
    words: 'navigraph chartfox flightradar24 volanta faa',
  },
  {
    path: 'flights/#planning-links',
    name: ['Планирование полёта', 'Flight planning', 'Pianificazione del volo'],
    part: FLIGHTS,
    words: 'simbrief flight helper bot топливо fuel',
  },
  {
    path: './#contact',
    name: ['Контакты', 'Contact', 'Contatti'],
    part: HOME,
    words: 'написать почта email',
  },
  {
    path: 'privacy/',
    name: ['Политика конфиденциальности', 'Privacy policy', 'Informativa sulla privacy'],
    words: 'данные data dati',
  },
];

const LANGUAGES = [
  ['ru', 'Русский', 'russian russo'],
  ['en', 'English', 'английский inglese'],
  ['it', 'Italiano', 'итальянский italian'],
] as const;
const LANGUAGE: Words = ['Язык сайта', 'Site language', 'Lingua del sito'];
const STOP: Words = ['Выключить анимацию', 'Pause animations', 'Metti in pausa le animazioni'];
const START: Words = ['Включить анимацию', 'Enable animations', 'Attiva le animazioni'];
const LOOK: Words = ['Вид сайта', 'Look of the site', 'Aspetto del sito'];

const languages: Language[] = ['ru', 'en', 'it'];

export function buildEntries(lang: Language, motion: boolean): Entry[] {
  const pages = places.map(({ path, name, part, words = '' }): Entry => ({
    id: 'page-' + path,
    kind: 'page',
    title: pick(name, lang),
    note: part ? pick(part, lang) : '',
    words: [...name, words],
    path,
  }));
  const log = flights.map((flight, index): Entry => ({
    id: 'flight-' + index,
    kind: 'flight',
    title: routeLabel(flight, lang),
    note: `${flight.from} → ${flight.to} · ${flight.aircraft}`,
    words: [
      ...languages.map((one) => routeLabel(flight, one)),
      flight.from,
      flight.to,
      flight.callsign,
      flight.aircraft ?? '',
    ],
    path: `destinations/?route=${index}#logbook`,
  }));
  const network = airports.map((airport): Entry => {
    const [icao, iata] = airport as [string, string];
    return {
      id: 'airport-' + icao,
      kind: 'airport',
      title: airportLabel(airport, lang),
      note: `${icao} / ${iata}`,
      words: [
        icao,
        iata,
        ...languages.flatMap((one) => [airportCity(airport, one), airportName(airport, one)]),
        airportLabel(airport, lang),
      ],
      path: `destinations/?airport=${icao}#airports`,
    };
  });
  const hangar = fleet.flatMap(({ code, name, next }, index): Entry[] =>
    next
      ? []
      : [
          {
            id: 'aircraft-' + code,
            kind: 'aircraft',
            title: name,
            note: code,
            words: [name, code, name.replace(/\D*(\d+)/, '$1')],
            path: `fleet/?aircraft=${index}#flying`,
          },
        ],
  );
  const settings: Entry[] = [
    ...LANGUAGES.map(([code, name, words]): Entry => ({
      id: 'lang-' + code,
      kind: 'setting',
      title: name,
      note: pick(LANGUAGE, lang),
      words: [name, words, ...LANGUAGE],
      setting: { lang: code },
    })),
    {
      id: 'motion',
      kind: 'setting',
      title: pick(motion ? STOP : START, lang),
      note: pick(LOOK, lang),
      words: [...STOP, ...START, 'motion'],
      setting: { motion: !motion },
    },
  ];
  return [...pages, ...log, ...network, ...hangar, ...settings];
}
