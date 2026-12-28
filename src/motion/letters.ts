// The title of the home page is set letter by letter: each comes up and gains its weight, which
// the variable font gives without a jump (DA-FR-234). A screen reader gets the whole title.
export function setTitle(title: HTMLElement): void {
  const lines = [...title.children] as HTMLElement[];
  let index = 0;
  const words = lines.map((line) => line.textContent?.trim() ?? '');
  title.setAttribute('aria-label', words.join(' '));
  lines.forEach((line, at) => {
    line.setAttribute('aria-hidden', 'true');
    // Words stay whole when the line is too long for the screen.
    line.replaceChildren(
      ...(words[at] ?? '').split(' ').flatMap((word, place) => {
        const whole = document.createElement('span');
        whole.className = 'title-word';
        whole.append(
          ...[...word].map((sign) => {
            const letter = document.createElement('i');
            letter.textContent = sign;
            letter.style.setProperty('--letter', String(index++));
            return letter;
          }),
        );
        return place ? [' ', whole] : [whole];
      }),
    );
  });
}
