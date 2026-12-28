// A made-up answer of SimBrief with the documented fields: every value is a text, an empty one is
// an empty object, and long texts may hold quotes, braces and the names of other sections.
exports.simbriefPlan = ({ now, departsAt, route = ['LIRN', 'EGLL'], ...changes }) => {
  const second = (time) => String(Math.floor(time / 1000));
  const text = (value) => `<div>{"general":{"route":"FALSE"}} \\ " ${value}</div>`;
  const plan = {
    fetch: { userid: '123456', static_id: {}, status: 'Success', time: '0.01' },
    params: { request_id: '1', time_generated: second(now), units: 'kgs' },
    general: {
      flight_number: {},
      costindex: '20',
      initial_altitude: '36000',
      route: 'TEKLA5A TEKLA M728 ELB UM728 BIG',
      route_distance: '948',
    },
    origin: { icao_code: route[0], plan_rwy: '24', notam: [{ notam_text: text('origin') }] },
    destination: { icao_code: route[1], plan_rwy: '27L', atis: {} },
    alternate: { icao_code: 'EGKK', plan_rwy: '26L' },
    navlog: { fix: [{ ident: 'TEKLA', times: '1', fuel: '2' }] },
    atc: { flightplan_text: '(FPL-DKO321-IS\n-A321/M', callsign: 'DKO321' },
    aircraft: { icaocode: 'A321', name: 'A321-200', reg: 'EI-DKO' },
    fuel: { plan_ramp: '9120', enroute_burn: '6240' },
    times: { sched_out: second(departsAt), sched_block: '10200', est_block: '9900' },
    weights: {
      pax_count: '150',
      est_zfw: '66100',
      max_zfw: '73800',
      est_tow: '74900',
      max_tow: '93500',
      est_ldw: '68700',
      max_ldw: '77800',
    },
    text: { plan_html: text('plan') },
    files: {
      directory: 'https://www.simbrief.com/ofp/flightplans/',
      pdf: { name: 'PDF Document', link: 'LIRNEGLL_PDF_1799402700.pdf' },
    },
  };
  for (const [name, value] of Object.entries(changes)) plan[name] = { ...plan[name], ...value };
  return JSON.stringify(plan);
};
