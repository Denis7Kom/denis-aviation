import { language, pick, type Words } from '../data/language.ts';
import { codeOf, h, type Api } from './dom.ts';

// The requests for a member of the staff: take into review or decline, nothing else (DA-FR-283).
type Request = Record<
  | 'id'
  | 'type'
  | 'network'
  | 'date'
  | 'time'
  | 'timezone'
  | 'callsign'
  | 'route'
  | 'contact'
  | 'notes',
  string
> & { status: 'new' | 'review' };

const STATES: Record<Request['status'], Words> = {
  new: ['Новая', 'New', 'Nuova'],
  review: ['Рассматривается', 'In review', 'In esame'],
};
const NOTES: Record<string, Words> = {
  loading: ['Загружаем…', 'Loading…', 'Caricamento…'],
  none: [
    'Все заявки разобраны.',
    'No request waits for an answer.',
    'Nessuna richiesta in attesa.',
  ],
  down: [
    'Не удалось загрузить заявки.',
    'Could not load the requests.',
    'Impossibile caricare le richieste.',
  ],
  failed: [
    'Не удалось сохранить. Попробуйте ещё раз.',
    'Could not save. Try again.',
    'Impossibile salvare. Riprova.',
  ],
  requestClosed: [
    'Эту заявку уже рассмотрели.',
    'This request has already been answered.',
    'Questa richiesta è già stata esaminata.',
  ],
  denied: [
    'Это право у вас уже снято.',
    'You no longer have this right.',
    'Non hai più questo permesso.',
  ],
  review: [
    'Заявка взята в рассмотрение. Заявитель увидит новый статус.',
    'The request is in review. Its author will see the new status.',
    'Richiesta in esame. L’autore vedrà il nuovo stato.',
  ],
  declined: ['Заявка отклонена.', 'The request is declined.', 'Richiesta rifiutata.'],
};

export function createStaffRequests(
  part: HTMLElement,
  api: Api,
  sure: (request: Request, route: string) => Promise<boolean>,
  changed: (count: number) => void,
) {
  const [list, message] = ['list', 'status'].map((name) =>
    part.querySelector<HTMLElement>(`[data-staff-requests-${name}]`)!,
  ) as [HTMLElement, HTMLElement];
  let requests: Request[] = [];
  let code = '';
  let session = 0;
  let loadedOnce = false;
  const say = (...words: Words) => pick(words, language());
  const note = (value: string) => {
    code = NOTES[value] || !value ? value : 'failed';
    message.textContent = code ? pick(NOTES[code]!, language()) : '';
    message.dataset.tone = ['down', 'failed', 'denied', 'requestClosed'].includes(code)
      ? 'error'
      : '';
  };

  async function decide(request: Request, status: 'review' | 'declined') {
    const epoch = session;
    if (status === 'declined' && !(await sure(request, request.route))) return;
    if (epoch !== session) return;
    part.inert = true;
    try {
      const { id } = request;
      const result = await api<{ requests: Request[] }>('/admin/requests', { id, status });
      if (epoch !== session) return;
      requests = result.requests;
      note(status);
    } catch (error) {
      if (epoch !== session) return;
      note(codeOf(error));
    }
    part.inert = false;
    draw();
    message.focus();
  }

  function draw() {
    changed(requests.filter(({ status }) => status === 'new').length);
    list.replaceChildren(
      ...requests.map((request) => {
        const button = (name: string, words: string, status: 'review' | 'declined') => {
          const node = h('button', { type: 'button', class: name }, words);
          node.setAttribute('aria-label', `${words}: ${request.callsign}, ${request.route}`);
          node.addEventListener('click', () => decide(request, status));
          return node;
        };
        const kind =
          request.type === 'atc'
            ? say('Диспетчерский контроль', 'ATC control', 'Controllo ATC')
            : say('Совместный полёт', 'Fly together', 'Volo insieme');
        const facts = [
          `${kind}, ${request.network}`,
          `${request.date.split('-').reverse().join('.')}, ${request.time} (${request.timezone})`,
          request.contact && `${say('Контакт', 'Contact', 'Contatto')}: ${request.contact}`,
        ].filter(Boolean);
        return h(
          'li',
          { 'data-state': request.status },
          h(
            'div',
            {},
            h('small', {}, pick(STATES[request.status], language())),
            h('strong', {}, `${request.callsign} · ${request.route}`),
            ...facts.map((fact) => h('span', {}, fact)),
            ...(request.notes ? [h('p', {}, request.notes)] : []),
          ),
          h(
            'div',
            { class: 'admin-buttons' },
            ...(request.status === 'new'
              ? [
                  button(
                    'button primary',
                    say('Взять в рассмотрение', 'Take into review', 'Prendi in esame'),
                    'review',
                  ),
                ]
              : []),
            button('button', say('Отклонить', 'Decline', 'Rifiuta'), 'declined'),
          ),
        );
      }),
    );
  }

  return {
    async load(current = () => true) {
      const epoch = session;
      note('loading');
      try {
        const result = await api<{ requests: Request[] }>('/admin/requests');
        if (epoch !== session || !current()) return false;
        requests = result.requests;
        loadedOnce = true;
        note(requests.length ? '' : 'none');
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
      requests = [];
      part.inert = false;
      list.replaceChildren();
      note('loading');
    },
    render() {
      note(code);
      if (loadedOnce) draw();
    },
  };
}
