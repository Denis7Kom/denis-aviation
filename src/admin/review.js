// The owner removes or corrects the hours of a flown ticket (DA-FR-114). `send` posts the review,
// `say` shows a code under the form.
export function createReview(form, send, say) {
  const times = form.querySelector('[data-review-times]');
  const button = form.querySelector('button');
  const fields = form.elements;

  function syncTimes() {
    times.hidden = fields.action.value !== 'correct';
    for (const name of ['blockOffAt', 'blockOnAt']) fields[name].required = !times.hidden;
  }
  fields.action.addEventListener('change', syncTimes);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const input = {
      reference: fields.reference.value.trim(),
      action: fields.action.value,
      reason: fields.reason.value,
    };
    if (input.action === 'correct') {
      input.blockOffAt = new Date(fields.blockOffAt.value).getTime();
      input.blockOnAt = new Date(fields.blockOnAt.value).getTime();
    }
    button.disabled = true;
    try {
      await send(input);
      form.reset();
      syncTimes();
      say('saved');
    } catch (error) {
      say(['notFound', 'details'].includes(error.message) ? error.message : 'saveFailed');
    } finally {
      button.disabled = false;
    }
  });
}
