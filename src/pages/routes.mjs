export const routes = {
  home: {
    path: './',
    label: ['Главная', 'Home', 'Home'],
    description: 'Denis Komarov’s virtual aviation portfolio and flight experience.',
    parts: ['pilot', 'contact'],
    scripts: [
      'photo-slideshow.js?v=67',
      'home-sky.js?v=505',
      'live-flight.js?v=519',
      'booking-page.js?v=skyclub-2',
      'home-radar.js?v=269',
      'home-board.js?v=506',
      'home-motion.js?v=505',
    ],
  },
  booking: {
    path: 'booking/',
    redirect: 'flights/#sim-reservations',
    label: ['Бронирование', 'Booking', 'Prenotazione'],
    description: 'Reserve a simulator flight seat and view your private ticket.',
    scripts: ['booking-page.js?v=skyclub-2'],
  },
  // The address of messages sent before the four sections (DA-FR-254).
  tickets: {
    path: 'tickets/',
    redirect: 'flights/#sim-reservations',
    label: ['Билеты', 'Tickets', 'Biglietti'],
    description: 'Book a seat on a simulator flight and open your private ticket.',
  },
  skyclub: {
    path: 'skyclub/',
    redirect: 'account/#club',
    label: ['SkyClub', 'SkyClub', 'SkyClub'],
    description: 'SkyClub tiers and progress, shown in the cabinet.',
  },
  account: {
    path: 'account/',
    label: ['Кабинет', 'Cabinet', 'Area personale'],
    description: 'SkyClub tiers, private simulator tickets and completed journeys.',
    scripts: ['earth-data.js?v=67', 'account-page.js?v=skyclub-2'],
  },
  admin: {
    path: 'admin/',
    label: ['Админ-панель', 'Admin panel', 'Pannello admin'],
    description: 'Owner-only administrator panel: tickets and manifest of the current flight.',
    scripts: ['earth-data.js?v=67', 'admin-page.js?v=skyclub-2'],
  },
  privacy: {
    path: 'privacy/',
    label: ['Политика конфиденциальности', 'Privacy policy', 'Informativa sulla privacy'],
    description: 'Privacy and notification policy of the Denis Aviation site.',
  },
  // Four sections of the site (DA-FR-254): flights, aircraft, routes and the simulation.
  flights: {
    path: 'flights/',
    label: ['Рейсы', 'Flights', 'Voli'],
    description:
      'Flight schedule, tickets, the vote for the next destination, VATSIM events and joint flights.',
    // One long page (#162): the parts below are joined in this order after the page itself.
    parts: ['booking', 'ticket-help', 'events', 'together'],
    scripts: ['schedule-page.js?v=506', 'vote-page.js?v=520', 'flights-motion.js?v=505'],
  },
  fleet: {
    path: 'fleet/',
    label: ['Ангар', 'Hangar', 'Hangar'],
    description: 'Explore the aircraft in the interactive virtual hangar and the photo gallery.',
    parts: ['gallery'],
    scripts: [
      'aircraft-renderer.js?v=doors-505',
      'app.js?v=505',
      'fleet-page.js?v=skyclub-2',
      'flights-motion.js?v=505',
    ],
  },
  destinations: {
    path: 'destinations/',
    label: ['Маршруты', 'Routes', 'Rotte'],
    description: 'The map of airports, the flight log with route replay and links of the airports.',
    parts: ['logbook'],
    scripts: ['earth-data.js?v=67', 'app.js?v=505'],
  },
  game: {
    path: 'game/',
    label: ['Симуляция', 'Simulation', 'Simulazione'],
    description: 'Fly the aircraft by instruments and keep the traffic apart on the radar.',
    scripts: ['app.js?v=505'],
  },
  gallery: {
    path: 'gallery/',
    redirect: 'fleet/#gallery',
    label: ['Галерея', 'Gallery', 'Galleria'],
    description: 'Browse photographs and images from the flight simulator.',
    scripts: ['gallery-data.js?v=photos-43', 'gallery-page.js?v=67'],
  },
  about: {
    path: 'about/',
    label: ['Справка', 'Help', 'Aiuto'],
    description: 'General help: tickets, the guide, contacts, useful links and the privacy policy.',
  },
  resources: {
    path: 'resources/',
    redirect: 'game/#resources',
    label: ['Ресурсы', 'Resources', 'Risorse'],
    description: 'Aviation references, simulation resources and links to online networks.',
  },
  contact: {
    path: 'contact/',
    redirect: '#contact',
    label: ['Контакты', 'Contact', 'Contatti'],
    description: 'Contact Denis Komarov.',
  },
};

// Parts without an address of their own: a fragment of src/pages and its scripts.
export const parts = {
  logbook: { scripts: ['flight-log-page.js?v=505'] },
  events: { scripts: ['events-page.js?v=246'] },
  together: { scripts: ['photo-slideshow.js?v=67', 'contact-page.js?v=67'] },
  // The pilot, the certificates and the projects at the end of the home page (DA-FR-255).
  pilot: { scripts: ['console-page.js?v=505'] },
  'ticket-help': {},
};

export const requestPath = 'requests.html';
export const pageFiles = Object.values(routes).map(({ path }) =>
  path === './' ? 'index.html' : path + 'index.html',
);
// Full pages, without the redirect pages kept at old addresses (#162).
export const publicPageFiles = Object.values(routes)
  .filter(({ redirect }) => !redirect)
  .map(({ path }) => (path === './' ? 'index.html' : path + 'index.html'));
