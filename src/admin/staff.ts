import { language, pick, type Words } from '../data/language.ts';
import { RIGHTS, ROLES, completeRights, roleOf } from '../data/rights.js';
import { codeOf, h, type Api } from './dom.ts';

// «Сотрудники»: the owner invites people and gives them rights (DA-UC-81).
type Person = { id: string; name: string; rights: string[]; since: number };
type Invitation = { id: string; name: string; rights: string[]; expiresAt: number };
type Staff = { people: Person[]; invitations: Invitation[]; token?: string };

export const RIGHT_NAMES: Record<string, [name: Words, about: Words]> = {
  checklist: [
    ['Чеклист', 'Checklist', 'Lista di controllo'],
    [
      'Заполняет документ перед вылетом',
      'Fills in the document before a flight',
      'Compila il documento prima del volo',
    ],
  ],
  release: [
    ['Отметка «Допущен»', 'Release of a flight', 'Autorizzazione al volo'],
    [
      'Ставит и снимает допуск рейса',
      'Releases a flight and withdraws it',
      'Autorizza un volo e ritira l’autorizzazione',
    ],
  ],
  passengers: [
    ['Пассажиры', 'Passengers', 'Passeggeri'],
    [
      'Видит имена и места, билеты не отменяет',
      'Sees names and seats, cannot cancel tickets',
      'Vede nomi e posti, non annulla biglietti',
    ],
  ],
  requests: [
    ['Заявки', 'Requests', 'Richieste'],
    [
      'Берёт в рассмотрение или отклоняет',
      'Takes into review or declines',
      'Prende in esame o rifiuta',
    ],
  ],
  economy: [
    ['Экономика', 'Economy', 'Economia'],
    ['Видит доходы и расходы', 'Sees revenue and costs', 'Vede ricavi e costi'],
  ],
  rates: [
    ['Ставки', 'Rates', 'Tariffe'],
    [
      'Меняет ставки экономики',
      'Changes the rates of the economy',
      'Modifica le tariffe dell’economia',
    ],
  ],
  schedule: [
    ['Расписание', 'Schedule', 'Programma'],
    [
      'Добавляет, меняет и отменяет рейсы',
      'Adds, changes and cancels flights',
      'Aggiunge, modifica e annulla voli',
    ],
  ],
  fleet: [
    ['Авиапарк', 'Fleet', 'Flotta'],
    [
      'Меняет самолёты и их данные',
      'Changes aircraft and their data',
      'Modifica gli aerei e i loro dati',
    ],
  ],
};
const ROLE_NAMES: Record<string, Words> = {
  supervisor: ['Супервайзер', 'Supervisor', 'Supervisore'],
  dispatcher: ['Диспетчер', 'Dispatcher', 'Dispatcher'],
  observer: ['Наблюдатель', 'Observer', 'Osservatore'],
  '': ['Свой набор прав', 'Own set of rights', 'Permessi personalizzati'],
};
const NOTES: Record<string, Words> = {
  loading: ['Загружаем…', 'Loading…', 'Caricamento…'],
  down: [
    'Не удалось загрузить список.',
    'Could not load the list.',
    'Impossibile caricare l’elenco.',
  ],
  saved: [
    'Права сохранены. Они действуют сразу.',
    'Rights saved. They apply at once.',
    'Permessi salvati. Valgono subito.',
  ],
  removed: ['Доступ закрыт.', 'Access is closed.', 'Accesso chiuso.'],
  withdrawn: [
    'Приглашение отозвано, ссылка больше не работает.',
    'The invitation is withdrawn, the link no longer works.',
    'Invito ritirato, il link non funziona più.',
  ],
  copied: ['Ссылка скопирована.', 'Link copied.', 'Link copiato.'],
  failed: [
    'Не удалось сохранить. Попробуйте ещё раз.',
    'Could not save. Try again.',
    'Impossibile salvare. Riprova.',
  ],
  staffName: [
    'Напишите имя, до 60 знаков.',
    'Write a name, up to 60 characters.',
    'Scrivi un nome, fino a 60 caratteri.',
  ],
  staffRights: [
    'Нужно хотя бы одно право. Чтобы закрыть доступ, нажмите «Закрыть доступ».',
    'At least one right is needed. To end the access press “Close access”.',
    'Serve almeno un permesso. Per chiudere l’accesso premi «Chiudi accesso».',
  ],
  staffFull: [
    'Можно не больше 30 сотрудников и приглашений.',
    'No more than 30 people and invitations.',
    'Non più di 30 persone e inviti.',
  ],
  staffGone: [
    'Список уже изменился. Обновите страницу.',
    'The list has changed. Reload the page.',
    'L’elenco è cambiato. Ricarica la pagina.',
  ],
};
const say = (...words: Words) => pick(words, language());
export const roleName = (rights: string[]) => pick(ROLE_NAMES[roleOf(rights)]!, language());
const rightName = (right: string) => pick(RIGHT_NAMES[right]![0], language());
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

export const rightsList = (rights: string[]) =>
  h(
    'ul',
    { class: 'staff-list' },
    ...rights.map((right) =>
      h(
        'li',
        {},
        h('strong', {}, rightName(right)),
        h('small', {}, pick(RIGHT_NAMES[right]![1], language())),
      ),
    ),
  );

type Question = {
  title: string;
  lead: string;
  facts: [string, string][];
  end: string;
  sure: string;
  back: string;
};

export function createStaff(
  card: HTMLElement,
  api: Api,
  confirm: (question: Question) => Promise<boolean>,
) {
  const [message, people, side] = ['status', 'people', 'side'].map((name) =>
    card.querySelector<HTMLElement>(`[data-staff-${name}]`)!,
  ) as [HTMLElement, HTMLElement, HTMLElement];
  let staff: Staff = { people: [], invitations: [] };
  let chosen = ''; // a person; empty means a new invitation
  let draft = { name: '', rights: [...ROLES.supervisor] };
  let link = '';
  let code = '';
  let session = 0;
  let loadedOnce = false;

  const note = (value: string) => {
    code = !value || NOTES[value] ? value : 'failed';
    message.textContent = code ? pick(NOTES[code]!, language()) : '';
    message.dataset.tone = ['', 'loading', 'saved', 'removed', 'withdrawn', 'copied'].includes(code)
      ? ''
      : 'error';
  };
  async function manage(input: object, done: string) {
    const epoch = session;
    card.inert = true;
    let ok = true;
    try {
      const result = await api<Staff>('/admin/staff', input);
      if (epoch !== session) return false;
      staff = result;
      note(done);
    } catch (error) {
      if (epoch !== session) return false;
      ok = false;
      note(codeOf(error));
    }
    card.inert = false;
    return ok;
  }
  // The focus stays on the same control after the list is drawn again.
  function redraw(focus = '') {
    draw();
    if (focus) card.querySelector<HTMLElement>(focus)?.focus();
  }

  async function setRights(rights: string[], focus: string) {
    if (chosen) await manage({ action: 'rights', id: chosen, rights }, 'saved');
    else draft = { ...draft, rights: completeRights(rights) };
    redraw(focus);
  }
  function editor(rights: string[]) {
    const roles = Object.keys(ROLES).map((role) => {
      const button = h(
        'button',
        { type: 'button', 'data-role': role, 'aria-pressed': String(roleOf(rights) === role) },
        h('strong', {}, pick(ROLE_NAMES[role]!, language())),
        h('small', {}, ROLES[role as keyof typeof ROLES].map(rightName).join(', ')),
      );
      button.addEventListener('click', () =>
        setRights(ROLES[role as keyof typeof ROLES], `[data-role=${role}]`),
      );
      return button;
    });
    const switches = RIGHTS.map((right) => {
      const [name, about] = RIGHT_NAMES[right]!;
      const on = rights.includes(right);
      const toggle = h('button', {
        ...{ type: 'button', role: 'switch', class: 'switch', 'data-right': right },
        ...{ 'aria-checked': String(on), 'aria-labelledby': `right-${right}` },
      });
      toggle.addEventListener('click', () => {
        // Without the first right the one that needs it goes too.
        const needs: Record<string, string> = { checklist: 'release', economy: 'rates' };
        const next = on
          ? rights.filter((other) => other !== right && other !== needs[right])
          : [...rights, right];
        setRights(next, `[data-right=${right}]`);
      });
      return h(
        'li',
        {},
        h(
          'div',
          { id: `right-${right}` },
          h('strong', {}, pick(name, language())),
          h('small', {}, pick(about, language())),
        ),
        toggle,
      );
    });
    return [
      h(
        'div',
        { class: 'staff-roles', role: 'group', 'aria-label': say('Роль', 'Role', 'Ruolo') },
        ...roles,
      ),
      h('ul', { class: 'staff-rights' }, ...switches),
    ];
  }

  async function invite() {
    if (!(await manage({ action: 'invite', ...draft }, ''))) {
      redraw(code === 'staffName' ? '[data-staff-name]' : '');
      return;
    }
    // The page alone knows the link: the service keeps only its hash.
    link = `${location.origin}${location.pathname}#invite=${staff.token}`;
    delete staff.token;
    redraw('[data-staff-copy]');
  }

  function invitationSide() {
    if (link) {
      const field = h('input', {
        type: 'text',
        readonly: true,
        'aria-label': say('Ссылка', 'Link', 'Link'),
      });
      field.value = link;
      field.addEventListener('focus', () => field.select());
      const copy = h(
        'button',
        { type: 'button', class: 'button primary', 'data-staff-copy': true },
        say('Скопировать ссылку', 'Copy the link', 'Copia il link'),
      );
      copy.addEventListener('click', async () => {
        await navigator.clipboard.writeText(link).then(
          () => note('copied'),
          () => field.focus(),
        );
      });
      const again = h(
        'button',
        { type: 'button', class: 'button' },
        say('Готово', 'Done', 'Fatto'),
      );
      again.addEventListener('click', () => {
        link = '';
        draft = { name: '', rights: [...ROLES.supervisor] };
        note('');
        redraw('[data-staff-name]');
      });
      return [
        h('h3', {}, `${say('Ссылка для', 'Link for', 'Link per')}: ${draft.name}`),
        h(
          'p',
          {},
          say(
            'Отправьте её лично. Она сработает один раз в течение 7 дней, после входа через Google. Больше эту ссылку увидеть нельзя.',
            'Send it in person. It works once within 7 days, after signing in with Google. The link cannot be shown again.',
            'Inviala di persona. Funziona una volta entro 7 giorni, dopo l’accesso con Google. Non potrà più essere mostrata.',
          ),
        ),
        field,
        h('div', { class: 'admin-buttons' }, copy, again),
      ];
    }
    const name = h('input', {
      type: 'text',
      maxlength: '60',
      autocomplete: 'off',
      'data-staff-name': true,
    });
    name.value = draft.name;
    name.addEventListener('input', () => (draft = { ...draft, name: name.value }));
    const send = h(
      'button',
      { type: 'submit', class: 'button primary' },
      say('Создать ссылку', 'Create the link', 'Crea il link'),
    );
    const form = h(
      'form',
      { class: 'staff-form', novalidate: true },
      h(
        'label',
        {},
        h('span', {}, say('Имя сотрудника', 'Name of the person', 'Nome della persona')),
        name,
      ),
      ...editor(draft.rights),
      send,
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void invite();
    });
    return [
      h('h3', {}, say('Новый сотрудник', 'New member of the staff', 'Nuovo membro dello staff')),
      form,
    ];
  }
  function personSide(person: Person) {
    const close = h(
      'button',
      { type: 'button', class: 'button staff-close' },
      say('Закрыть доступ', 'Close access', 'Chiudi accesso'),
    );
    close.addEventListener('click', async () => {
      const agreed = await confirm({
        title: say('Закрытие доступа', 'Closing the access', 'Chiusura dell’accesso'),
        lead: '',
        facts: [
          [say('Сотрудник', 'Person', 'Persona'), person.name],
          [say('Роль', 'Role', 'Ruolo'), roleName(person.rights)],
        ],
        end: say(
          'Сотрудник сразу потеряет все права. Поставленные им отметки «Допущен» останутся. Вернуть доступ можно новым приглашением.',
          'The person loses all rights at once. The releases they signed stay. A new invitation can give the access back.',
          'La persona perde subito tutti i permessi. Le autorizzazioni firmate restano. Un nuovo invito può ridare l’accesso.',
        ),
        sure: say('Закрыть доступ', 'Close access', 'Chiudi accesso'),
        back: say('Вернуться', 'Go back', 'Torna indietro'),
      });
      if (!agreed) return;
      if (await manage({ action: 'remove', id: person.id }, 'removed')) chosen = '';
      redraw('[data-person]');
    });
    const since = new Intl.DateTimeFormat(language(), { dateStyle: 'long' }).format(person.since);
    return [
      h('h3', {}, person.name),
      h('p', {}, `${roleName(person.rights)}, ${say('с', 'since', 'dal')} ${since}`),
      ...editor(person.rights),
      close,
    ];
  }

  function draw() {
    const entry = (id: string, mark: string, title: string, about: string) => {
      const button = h(
        'button',
        { type: 'button', 'data-person': id, 'aria-pressed': String(id === chosen) },
        h('i', { 'aria-hidden': 'true' }, mark),
        h('span', {}, h('strong', {}, title), h('small', {}, about)),
      );
      button.addEventListener('click', () => {
        chosen = id;
        link = '';
        note('');
        redraw(`[data-person="${id}"]`);
      });
      return h('li', {}, button);
    };
    const until = new Intl.DateTimeFormat(language(), { day: 'numeric', month: 'long' });
    const waiting = staff.invitations.map((item) => {
      const cancel = h(
        'button',
        { type: 'button', class: 'button' },
        say('Отозвать', 'Withdraw', 'Ritira'),
      );
      cancel.setAttribute('aria-label', `${cancel.textContent}: ${item.name}`);
      cancel.addEventListener('click', async () => {
        if (await manage({ action: 'withdraw', id: item.id }, 'withdrawn')) link = '';
        redraw('[data-person]');
      });
      return h(
        'li',
        { class: 'staff-waiting' },
        h(
          'span',
          {},
          h('strong', {}, item.name),
          h(
            'small',
            {},
            `${roleName(item.rights)}, ${say('ссылка до', 'link until', 'link fino al')} ${until.format(item.expiresAt)}`,
          ),
        ),
        cancel,
      );
    });
    people.replaceChildren(
      ...staff.people.map(({ id, name, rights }) =>
        entry(id, initials(name), name, roleName(rights)),
      ),
      entry(
        '',
        '+',
        say('Пригласить', 'Invite', 'Invita'),
        say('по одноразовой ссылке', 'with a link that works once', 'con un link valido una volta'),
      ),
      ...waiting,
    );
    const person = staff.people.find(({ id }) => id === chosen);
    side.replaceChildren(...(person ? personSide(person) : invitationSide()));
  }

  return {
    async load(current = () => true) {
      const epoch = session;
      note('loading');
      try {
        const result = await api<Staff>('/admin/staff');
        if (epoch !== session || !current()) return false;
        staff = result;
        loadedOnce = true;
        note('');
        draw();
        return true;
      } catch {
        if (epoch === session && current()) note('down');
        return false;
      }
    },
    wait() {
      session++;
      loadedOnce = false;
      staff = { people: [], invitations: [] };
      chosen = '';
      draft = { name: '', rights: [...ROLES.supervisor] };
      link = '';
      card.inert = false;
      people.replaceChildren();
      side.replaceChildren();
      note('loading');
    },
    render() {
      note(code);
      if (loadedOnce && people.childElementCount) draw();
    },
  };
}
