export const routes = {
  home: {
    path: './',
    label: ['Главная', 'Home', 'Home'],
    description: 'Denis Komarov’s virtual aviation portfolio and flight experience.',
    scripts: [
      'photo-slideshow.js?v=67',
      'home-sky.js?v=67',
      'live-flight.js?v=351',
      'booking-page.js?v=351',
      'home-radar.js?v=269',
      'home-motion.js?v=351',
    ],
  },
  booking: {
    path: 'booking/',
    redirect: 'tickets/#sim-reservations',
    label: ['Бронирование', 'Booking', 'Prenotazione'],
    description: 'Reserve a simulator flight seat and view your private ticket.',
    scripts: ['booking-page.js?v=351'],
  },
  tickets: {
    path: 'tickets/',
    label: ['Билеты', 'Tickets', 'Biglietti'],
    description: 'Book a seat on the current simulator flight and open your private ticket.',
    parts: ['booking'],
    scripts: ['booking-page.js?v=351'],
  },
  skyclub: {
    path: 'skyclub/',
    redirect: 'account/#club',
    label: ['SkyClub', 'SkyClub', 'SkyClub'],
    description: 'SkyClub tiers and progress, shown in the cabinet.',
  },
  account: {
    path: 'account/',
    label: ['Аккаунт', 'Account', 'Account'],
    description: 'SkyClub tiers, private simulator tickets and completed journeys.',
    scripts: ['earth-data.js?v=67', 'account-page.js?v=351'],
  },
  admin: {
    path: 'admin/',
    label: ['Админ-панель', 'Admin panel', 'Pannello admin'],
    description: 'Owner-only administrator panel: tickets and manifest of the current flight.',
    scripts: ['earth-data.js?v=67', 'admin-page.js?v=351'],
  },
  privacy: {
    path: 'privacy/',
    label: ['Политика конфиденциальности', 'Privacy policy', 'Informativa sulla privacy'],
    description: 'Privacy and notification policy of the Denis Aviation site.',
  },
  flights: {
    path: 'flights/',
    label: ['Полёты', 'Flights', 'Voli'],
    description:
      'Radar game, flight logbook, route replay, virtual hangar, destinations and gallery on one page.',
    // One long page (#162): the parts below are joined in this order after the page itself.
    parts: ['fleet', 'destinations', 'gallery'],
    scripts: [
      'earth-data.js?v=67',
      'aircraft-renderer.js?v=bank-59',
      'app.js?v=351',
      'schedule-page.js?v=351',
      'vote-page.js?v=351',
      'fleet-page.js?v=351',
      'flight-log-page.js?v=351',
      'events-page.js?v=246',
      'flights-motion.js?v=351',
    ],
  },
  fleet: {
    path: 'fleet/',
    redirect: 'flights/#flying',
    label: ['Ангар', 'Fleet', 'Flotta'],
    description: 'Explore the aircraft and their controls in the interactive virtual hangar.',
    scripts: ['aircraft-renderer.js?v=bank-59', 'app.js?v=351'],
  },
  destinations: {
    path: 'destinations/',
    redirect: 'flights/#airports',
    label: ['География', 'Destinations', 'Destinazioni'],
    description: 'Explore flight bases and destinations on the interactive airport map.',
    scripts: ['earth-data.js?v=67', 'app.js?v=351'],
  },
  gallery: {
    path: 'gallery/',
    redirect: 'flights/#gallery',
    label: ['Галерея', 'Gallery', 'Galleria'],
    description: 'Browse photographs and images from the flight simulator.',
    scripts: ['gallery-data.js?v=photos-43', 'gallery-page.js?v=67'],
  },
  about: {
    path: 'about/',
    label: ['О пилоте', 'About', 'Chi sono'],
    description: 'Denis Komarov’s virtual pilot training, simulators and aviation projects.',
    parts: ['resources', 'contact'],
    scripts: ['console-page.js?v=351'],
  },
  resources: {
    path: 'resources/',
    redirect: 'about/#resources',
    label: ['Ресурсы', 'Resources', 'Risorse'],
    description: 'Aviation references, simulation resources and links to online networks.',
  },
  contact: {
    path: 'contact/',
    redirect: 'about/#contact',
    label: ['Контакты', 'Contact', 'Contatti'],
    description: 'Contact Denis Komarov and find the existing flight and ATC request service.',
    scripts: ['photo-slideshow.js?v=67', 'contact-page.js?v=67'],
  },
};

export const requestPath = 'requests.html';
export const pageFiles = Object.values(routes).map(({ path }) =>
  path === './' ? 'index.html' : path + 'index.html',
);
// Full pages, without the redirect pages kept at old addresses (#162).
export const publicPageFiles = Object.values(routes)
  .filter(({ redirect }) => !redirect)
  .map(({ path }) => (path === './' ? 'index.html' : path + 'index.html'));
