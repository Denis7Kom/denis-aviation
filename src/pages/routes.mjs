export const routes = {
  home: {
    path: './',
    label: ['Главная', 'Home', 'Home'],
    description: 'Denis Komarov’s virtual aviation portfolio and flight experience.',
    scripts: [
      'photo-slideshow.js?v=67',
      'home-sky.js?v=67',
      'live-flight.js?v=143',
      'booking-page.js?v=75',
    ],
  },
  booking: {
    path: 'booking/',
    label: ['Бронирование', 'Booking', 'Prenotazione'],
    description: 'Reserve a simulator flight seat and view your private ticket.',
    scripts: ['booking-page.js?v=75'],
  },
  skyclub: {
    path: 'skyclub/',
    label: ['SkyClub', 'SkyClub', 'SkyClub'],
    description: 'SkyClub tiers and verified simulator journey progression.',
  },
  account: {
    path: 'account/',
    label: ['Аккаунт', 'Account', 'Account'],
    description: 'Private simulator tickets, completed journeys and SkyClub progress.',
    scripts: ['earth-data.js?v=67', 'account-page.js?v=71'],
  },
  admin: {
    path: 'admin/',
    label: ['Админ-панель', 'Admin panel', 'Pannello admin'],
    description: 'Owner-only administrator panel: tickets and manifest of the current flight.',
    scripts: ['admin-page.js?v=3'],
  },
  privacy: {
    path: 'privacy/',
    label: ['Политика', 'Privacy', 'Privacy'],
    description: 'Privacy and notification policy of the Denis Aviation site.',
  },
  flights: {
    path: 'flights/',
    label: ['Полёты', 'Flights', 'Voli'],
    description: 'Flight logbook, route replay, flight challenge and simulated ATC radar.',
    scripts: ['earth-data.js?v=67', 'app.js?v=multipage-67'],
  },
  fleet: {
    path: 'fleet/',
    label: ['Ангар', 'Fleet', 'Flotta'],
    description: 'Explore the aircraft and their controls in the interactive virtual hangar.',
    scripts: ['aircraft-renderer.js?v=bank-59', 'app.js?v=multipage-67'],
  },
  destinations: {
    path: 'destinations/',
    label: ['География', 'Destinations', 'Destinazioni'],
    description: 'Explore flight bases and destinations on the interactive airport map.',
    scripts: ['earth-data.js?v=67', 'app.js?v=multipage-67'],
  },
  gallery: {
    path: 'gallery/',
    label: ['Галерея', 'Gallery', 'Galleria'],
    description: 'Browse photographs and images from the flight simulator.',
    scripts: ['gallery-data.js?v=photos-43', 'gallery-page.js?v=67'],
  },
  about: {
    path: 'about/',
    label: ['О пилоте', 'About', 'Chi sono'],
    description: 'Denis Komarov’s virtual pilot training, simulators and aviation projects.',
    scripts: ['console-page.js?v=67'],
  },
  resources: {
    path: 'resources/',
    label: ['Ресурсы', 'Resources', 'Risorse'],
    description: 'Aviation references, simulation resources and links to online networks.',
  },
  contact: {
    path: 'contact/',
    label: ['Контакты', 'Contact', 'Contatti'],
    description: 'Contact Denis Komarov and find the existing flight and ATC request service.',
    scripts: ['photo-slideshow.js?v=67', 'contact-page.js?v=67'],
  },
};

export const requestPath = 'requests.html';
export const pageFiles = Object.values(routes).map(({ path }) =>
  path === './' ? 'index.html' : path + 'index.html',
);
