import { language, pick, type Words } from '../data/language.ts';
import { codeOf, h, type Api } from './dom.ts';
import { rightsList, roleName } from './staff.ts';

// The page of the invited person: the rights first, then the consent (DA-FR-281).
type Invitation = { name: string; rights: string[] };

// The secret of the link stands after «#», so it goes to no server with the page. It leaves the
// address at once and does not stay in the history.
export function invitationOf({ hash }: Location): string {
  const token = /^#invite=([\w-]{43})$/.exec(hash)?.[1] ?? '';
  if (hash.startsWith('#invite=')) history.replaceState(null, '', location.pathname);
  return token;
}

const PROBLEMS: Record<string, Words> = {
  invitation: [
    'Приглашение не действует: ссылку уже использовали, отозвали или прошло 7 дней. Попросите новую.',
    'The invitation is not valid: the link was used, withdrawn or is older than 7 days. Ask for a new one.',
    'L’invito non è valido: il link è stato usato, ritirato o ha più di 7 giorni. Chiedine uno nuovo.',
  ],
  staffGoogle: [
    'Принять приглашение можно только с аккаунтом Google.',
    'Only a Google account can accept the invitation.',
    'Solo un account Google può accettare l’invito.',
  ],
  down: [
    'Сервис сейчас не отвечает. Обновите страницу по той же ссылке.',
    'The service does not answer now. Open the same link again.',
    'Il servizio non risponde. Apri di nuovo lo stesso link.',
  ],
};
const say = (...words: Words) => pick(words, language());

export function createInvited(box: HTMLElement, api: Api, accepted: () => void) {
  let found: Invitation | null = null;
  let problem = '';
  let secret = '';

  function draw() {
    if (problem)
      return box.replaceChildren(
        h('p', { 'data-tone': 'error' }, pick(PROBLEMS[problem]!, language())),
      );
    if (!found) return box.replaceChildren();
    const accept = h(
      'button',
      { type: 'button', class: 'button primary' },
      say('Принять приглашение', 'Accept the invitation', 'Accetta l’invito'),
    );
    accept.addEventListener('click', async () => {
      accept.disabled = true;
      if (await ask(true)) accepted();
    });
    const policy = h(
      'a',
      { href: '../privacy/' },
      say('политикой конфиденциальности', 'privacy policy', 'informativa sulla privacy'),
    );
    box.replaceChildren(
      h('small', {}, say('Приглашение в команду', 'Invitation to the team', 'Invito nel team')),
      h(
        'h3',
        {},
        `${found.name}, ${say('ваша роль', 'your role', 'il tuo ruolo')}: ${roleName(found.rights)}`,
      ),
      rightsList(found.rights),
      h(
        'p',
        {},
        say(
          'Имена пассажиров и заявки нельзя передавать другим. Ваши действия записываются в закрытый журнал. Если вы допустите рейс, ваше имя увидят его пассажиры. Принимая приглашение, вы соглашаетесь с ',
          'Names of passengers and requests must not be passed on. Your actions are written to a closed log. If you release a flight, its passengers see your name. By accepting you agree to the ',
          'I nomi dei passeggeri e le richieste non vanno condivisi. Le tue azioni finiscono in un registro chiuso. Se autorizzi un volo, i suoi passeggeri vedono il tuo nome. Accettando approvi l’',
        ),
        policy,
        '.',
      ),
      accept,
    );
  }
  async function ask(accept: boolean) {
    try {
      found = await api<Invitation>('/staff/invitation', { token: secret, accept });
      problem = '';
    } catch (error) {
      problem = Object.hasOwn(PROBLEMS, codeOf(error)) ? codeOf(error) : 'down';
    }
    draw();
    return !problem;
  }

  return {
    open(token: string) {
      secret = token;
      box.hidden = false;
      return ask(false);
    },
    close() {
      found = null;
      problem = '';
      box.hidden = true;
    },
    render: draw,
  };
}
