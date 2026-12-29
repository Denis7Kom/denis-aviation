const clock = /^([01]\d|2[0-3]):[0-5]\d$/;

// The time is checked here, before the request, so a refusal of the service has one meaning left:
// VATSIM has no current flight to attach the values to (DA-FR-131).
export const isClock = (value) => !value.trim() || clock.test(value.trim());

export const refusalNote = (code) =>
  code === 'invalid' ? 'flightNone' : code === 'denied' ? 'denied' : 'saveFailed';
