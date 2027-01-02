// Isolated real-browser fixture. No Firebase, production network, user data or external dependency.
import { createServer } from 'node:http';
import { once } from 'node:events';
import { json } from 'node:stream/consumers';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import assert from 'node:assert/strict';

const { outputFiles } = await build({
  stdin: {
    contents: `import { drop } from './src/glass/drop.ts';
import { createAboard } from './src/admin/aboard.js';
import { createSchedule } from './src/admin/schedule.js';
import { confirm } from './src/admin/confirm.js';
import { manualArrivalWindow } from './src/flight-lifecycle/manual-arrival.js';
import { createSeatMap } from './src/booking/seat-map.js';
import { renderHomeTicketAction } from './src/booking/home-action.js';
import { choosingFlight, passengerRoute, renderFlightPicker } from './src/booking/flight-picker.js';
import { passFacts, passElement, downloadPass } from './src/booking/boarding-pass.js';
import { printPass } from './src/booking/ticket-motion.js';
import { ticketView } from './src/booking/ticket-view.js';
import { ownerPurchaseNotices } from './src/account/owner-notices.js';
import { resolveCabinLayout } from './src/data/cabin-layouts.js';
import { createRankingView } from './src/booking/ranking-view.js';
import { draftSkyMiles } from './src/booking/display-price.js';
window.DKAviation = { motion: true };
const bar = document.querySelector('.nav-links'), a = document.querySelector('#a'), b = document.querySelector('#b');
const marker = bar.querySelector('.glass-drop');
const refresh = drop(bar, {items:'a',chosen:()=>a,hover:true});
refresh();
const check = (v, message) => { if (!v) throw new Error(message); };
const color = node => getComputedStyle(node).backgroundColor;
const report = (result) => fetch('/result', { method:'POST', body:JSON.stringify(result) });
window.addEventListener('error', event => { void report({error:event.message}); });
requestAnimationFrame(async () => {
  try {
    // Real CSS layout for the two possible network response orderings.
    const schedule = document.createElement('section');
    schedule.id = 'schedule';
    schedule.innerHTML = '<ul data-schedule-list></ul><div class="vote" hidden>Available vote</div>';
    document.body.append(schedule);
    const poll = schedule.querySelector('.vote'), rows = schedule.querySelector('ul');
    const resetSchedule = () => {
      schedule.setAttribute('data-await-flights', '');
      schedule.setAttribute('data-await-vote', '');
      poll.hidden = true;
      rows.replaceChildren();
    };
    resetSchedule();
    poll.hidden = false;
    schedule.removeAttribute('data-await-vote');
    check(getComputedStyle(poll).display === 'none', 'fast vote stays hidden while schedule pending');
    check(poll.getBoundingClientRect().height === 0, 'fast vote cannot occupy unstable space');
    for(let i=0;i<10;i++) { const item = document.createElement('li'); item.textContent = 'Test flight'; rows.append(item); }
    schedule.removeAttribute('data-await-flights');
    check(getComputedStyle(poll).display !== 'none' && poll.getBoundingClientRect().top >= rows.getBoundingClientRect().bottom, 'vote revealed below settled schedule');
    resetSchedule();
    schedule.removeAttribute('data-await-flights');
    check(getComputedStyle(poll).display === 'none', 'schedule first waits for vote response');
    poll.hidden = false;
    schedule.removeAttribute('data-await-vote');
    check(getComputedStyle(poll).display !== 'none', 'empty or failed schedule does not block a ready vote');
    resetSchedule();
    schedule.removeAttribute('data-await-flights');
    schedule.removeAttribute('data-await-vote');
    check(getComputedStyle(poll).display === 'none' && schedule.getBoundingClientRect().height < innerHeight, 'no vote or failed services release the initial reservation');
    schedule.remove();
    // Real planner markup and controller in both desktop/mobile Chromium fixtures.
    const plannerCard=document.querySelector('#admin-schedule');
    const templateFixture={id:'fixture-template',name:'Rome test',departure:'LIRF',arrival:'EGLL',aircraft:'A321',callsign:'TEST1',note:'Private note',time:'14:30'};
    let plannerOwner=true, templateCalls=0, previewCalls=0, plannerSaves=0, finishPreview;
    const planner=createSchedule(plannerCard,async()=>{plannerSaves++;return {flights:[]};},{
      changed:()=>{},showAboard:()=>{},canSeeAboard:()=>false,prepare:()=>{},
      canUsePlanner:()=>plannerOwner,
      templatesApi:async()=>{templateCalls++;return {templates:[templateFixture]};},
      previewApi:()=>{previewCalls++;return new Promise(resolve=>{finishPreview=resolve;});},
    });
    const plannerFind=(name)=>plannerCard.querySelector('[data-planner-'+name+']');
    const plannerForm=plannerCard.querySelector('[data-schedule-form]');
    const flush=()=>new Promise(resolve=>setTimeout(resolve,0));
    planner.wait();planner.show([]);
    check(templateCalls===0 && previewCalls===0,'planner tools do not fetch automatically');
    plannerFind('toggle').click();await flush();
    check(templateCalls===1 && !plannerFind('panel').hidden,'template panel explicit read');
    const applyTemplate=plannerFind('list').querySelector('button');
    applyTemplate.click();
    check(!plannerForm.hidden && plannerForm.elements.departure.value==='LIRF' && plannerForm.elements.arrival.value==='EGLL','template fills new draft');
    check(plannerForm.elements.date.value==='' && plannerForm.elements.status.value==='draft' && plannerForm.elements.airframe.value==='','template never supplies date, publication or aircraft identity');
    check(plannerForm.elements.time.value==='14:30' && plannerForm.elements.note.value===templateFixture.note,'template copies permitted fields');
    check(templateCalls===1 && plannerSaves===0,'applying template makes no request or save');
    plannerForm.elements.date.value='2027-01-10';
    plannerFind('preview').click();
    check(previewCalls===1,'preview only on explicit click');
    plannerForm.elements.time.value='15:00';
    plannerForm.elements.time.dispatchEvent(new Event('input',{bubbles:true}));
    const fixturePreview={departsAt:Date.UTC(2027,0,10,15),arrivesAt:Date.UTC(2027,0,10,17),minutes:120,durationSource:'estimate',legacyMinutes:120,discountPercent:25,skyclubDiscountPercent:20,skyclubMinutes:120,classes:[{cabin:'economy',seats:150,fareCents:10000,totalCents:7500,baseSm:0,sm:0}],hasAirframe:false,overlap:false,away:'',past:false};
    finishPreview(fixturePreview);await flush();
    check(plannerFind('output').hidden,'stale form response ignored');
    check(previewCalls===1,'typing makes no preview request');
    plannerFind('preview').click();finishPreview(fixturePreview);await flush();
    const plannerOutput=plannerFind('output');
    check(!plannerOutput.hidden && plannerOutput.textContent.includes('Europe/Rome') && plannerOutput.textContent.includes('UTC') && plannerOutput.textContent.includes('Эконом'),'preview renders local/UTC and class data');
    check(plannerOutput.scrollWidth<=plannerOutput.clientWidth+1,'preview fits desktop/mobile card including scrollable table');
    document.documentElement.lang='en';planner.render();
    check(plannerOutput.textContent.includes('Economy') && plannerOutput.textContent.includes('Departure'),'English preview');
    document.documentElement.lang='it';planner.render();
    check(plannerOutput.textContent.includes('Partenza') && plannerOutput.textContent.includes('Sconto globale'),'Italian preview');
    document.documentElement.lang='ru';planner.render();
    plannerFind('preview').click();
    plannerOwner=false;planner.resetPlanner();
    finishPreview(fixturePreview);await flush();
    check(plannerFind('toggle').hidden && plannerOutput.hidden && plannerSaves===0,'owner change clears and rejects late result');
    plannerCard.remove();

    const hero = document.querySelector('.hero');
    const heroFooter = hero.querySelector('.hero-bottom');
    const heroGrid = hero.querySelector('.bottom-inner');
    const signature = hero.querySelector('.signature');
    const scroller = hero.querySelector('.scroll-cue');
    const utc = hero.querySelector('#utc');
    if (innerWidth <= 480) {
      check(getComputedStyle(heroGrid).display === 'grid', 'mobile hero uses a two-row grid');
      check(Math.abs(signature.getBoundingClientRect().width - heroGrid.getBoundingClientRect().width) <= 1, 'signature spans full mobile width');
      check(hero.getBoundingClientRect().bottom - heroFooter.getBoundingClientRect().bottom >= 90, 'hero caption stays above the fixed mobile dock');
      check(scroller.getBoundingClientRect().height >= 44 && utc.getBoundingClientRect().top >= signature.getBoundingClientRect().bottom, 'scroll cue and clock on separate row');
      check(scroller.getBoundingClientRect().right <= utc.getBoundingClientRect().left, 'mobile footer controls do not overlap');
      check(heroGrid.scrollWidth <= heroGrid.clientWidth + 1, 'mobile footer has no overflow');
      for (const button of hero.querySelectorAll('.actions a')) {
        check(button.getBoundingClientRect().right <= hero.getBoundingClientRect().right + 1, 'mobile hero action stays inside');
      }
    } else {
      check(getComputedStyle(heroGrid).display === 'flex', 'desktop hero keeps the original footer');
    }
    hero.remove();

    const steps = [...document.querySelectorAll('.help-ticket ol li')];
    check(steps.length === 3, 'three ordered ticket help steps');
    for (const step of steps) {
      const disc = step.querySelector('.help-step-number');
      check(disc?.getAttribute('aria-hidden') === 'true', 'the decorative disc is hidden from assistive technology');
      check(getComputedStyle(disc).width === '38px' && getComputedStyle(disc).height === '38px', 'number disc size');
      check(getComputedStyle(disc, '::before').content === 'counter(help)', 'the visual counter survives');
      check(getComputedStyle(step, '::before').content === 'none', 'no second counter on the list item');
      check(step.querySelector('b').textContent.trim().length > 0, 'step text survives');
    }
    const amount = document.querySelector('[data-ticket-field="total"]');
    const original = document.querySelector('[data-ticket-field="fare"]');
    const discountBadge = document.querySelector('[data-ticket-field="discount"]');
    const priceNote = document.querySelector('[data-ticket-field="price-note"]');
    const draftEstimate = draftSkyMiles({seat:{cabin:'business',attributes:['window']},minutes:120,statusDiscount:15,adminDiscount:20});
    amount.textContent=draftEstimate.total;
    amount.classList.add('sky-price-total');
    original.textContent=draftEstimate.base;
    original.hidden=!draftEstimate.showBase;
    discountBadge.textContent=draftEstimate.discount;
    discountBadge.hidden=!draftEstimate.discount;
    priceNote.textContent='Уточняем стоимость…';
    priceNote.hidden=!draftEstimate.estimated;
    check(draftEstimate.discount==='−35%' && original.textContent==='350 SM' && amount.textContent==='228 SM','combined discount with original and rounded price');
    check(getComputedStyle(amount).color==='rgb(23, 113, 58)' && getComputedStyle(discountBadge).color==='rgb(23, 113, 58)','ticket price and combined discount are green');
    check(getComputedStyle(original).textDecorationLine.includes('line-through'),'original price is struck through');
    check(priceNote.getAttribute('role')==='status' && getComputedStyle(priceNote).display!=='none','pending price is visible and announced');
    check(amount.parentElement.scrollWidth <= amount.parentElement.clientWidth+1,'ticket price wraps without overflow');
    const seatControlFixture = document.querySelector('[data-seat-selection]');
    const seatContinueFixture = seatControlFixture.querySelector('[data-seat-continue]');
    const seatDescriptionFixture = seatControlFixture.querySelector('[data-seat-description]');
    const seatAmountFixture = seatControlFixture.querySelector('[data-seat-price]');
    seatControlFixture.hidden = false;
    seatContinueFixture.disabled = false;
    seatContinueFixture.textContent = 'Продолжить';
    seatDescriptionFixture.textContent = '12A · Бизнес';
    seatAmountFixture.textContent = '228 SM';
    seatAmountFixture.hidden = false;
    if (innerWidth <= 700) {
      check(getComputedStyle(seatControlFixture).position==='sticky' && getComputedStyle(seatControlFixture).display==='flex','mobile selection is sticky');
      check(seatContinueFixture.getBoundingClientRect().height>=44,'Continue touch target');
      check(seatControlFixture.scrollWidth<=seatControlFixture.clientWidth+1,'selection fits the narrow viewport');
      check(getComputedStyle(seatAmountFixture).color==='rgb(165, 237, 192)','selected amount green');
    } else check(getComputedStyle(seatControlFixture).display==='none','no second control on desktop');
    seatControlFixture.hidden = true;
    const btn = document.querySelector('#ticket'), disabled = document.querySelector('#disabled');
    check(color(btn) === 'rgb(26, 85, 176)', 'ticket background');
    check(getComputedStyle(btn).color === 'rgb(255, 255, 255)', 'ticket foreground');
    check(getComputedStyle(btn).backgroundImage === 'none', 'opaque ticket');
    check(color(disabled) === 'rgb(92, 107, 130)', 'disabled ticket background');
    check(disabled.disabled, 'disabled semantic');
    if (innerWidth > 950) {
      b.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
      const x = marker.style.getPropertyValue('--x');
      check(x === b.offsetLeft + 'px', 'hover target');
      b.querySelector('span').dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
      refresh();
      check(marker.style.getPropertyValue('--x') === x, 'nested hover and refresh');
      check(!marker.getAnimations().some(animation => animation.constructor.name === 'Animation'), 'no WAAPI stretch');
      check(getComputedStyle(marker).transitionDuration.startsWith('0.24s'), 'hover duration');
      bar.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));
      check(marker.style.getPropertyValue('--x') === a.offsetLeft + 'px', 'restore selection');
    }
    const layer = () => getComputedStyle(document.body, '::before');
    const chart = layer().backgroundImage;
    check(chart.includes('airway-chart.svg') && layer().position === 'fixed', 'admin chart background');
    const shell = document.querySelector('.admin-panel');
    shell.className = 'passenger-account';
    check(layer().backgroundImage === chart && layer().position === 'fixed', 'Cabinet shares the chart');
    check(getComputedStyle(document.documentElement, '::before').display === 'none', 'Cabinet has no clouds');
    shell.className = 'admin-panel';
    const discount = document.querySelector('#admin-discount');
    const discountForm = discount.querySelector('form');
    discountForm.hidden = false;
    check(discountForm.querySelectorAll('input').length===1 && discountForm.querySelector('input').name==='skyclubDiscountPercent','discount panel offers one SkyMiles input only');
    check(Math.abs(discountForm.querySelector('input').getBoundingClientRect().left - discountForm.querySelector('button').getBoundingClientRect().left)<2,'discount field and save align');
    check(discountForm.querySelector('input').getBoundingClientRect().width<=361,'discount input has a restrained width');
    const ownerTopic = document.querySelector('[data-owner-purchase-notices]');
    const topicCalls = [];
    let preference = true;
    const topic = ownerPurchaseNotices(ownerTopic,{language:()=> 'ru',api:async(path,input)=>{topicCalls.push([path,input]); if(input) preference=input.ownerPurchaseNotices; return {ownerPurchaseNotices:preference};}});
    topic.setOwner(false);
    check(ownerTopic.hidden && topicCalls.length===0,'regular passenger cannot see or read owner topic');
    await topic.setOwner(true);
    const topicSwitch = ownerTopic.querySelector('button');
    check(!ownerTopic.hidden && topicSwitch.getAttribute('aria-checked')==='true' && topicCalls.length===1 && !topicCalls[0][1],'owner sees actual setting without writing');
    topicSwitch.click();
    await new Promise(resolve=>setTimeout(resolve,0));
    check(topicSwitch.getAttribute('aria-checked')==='false' && topicCalls.length===2 && Object.keys(topicCalls[1][1]).join()==='ownerPurchaseNotices','one independent owner preference update');
    topic.reset();
    check(ownerTopic.hidden && topicSwitch.disabled,'sign-out hides and disables owner switch');
    discount.remove(); ownerTopic.remove();
    const overview = document.querySelector('#admin-manifest');
    let cancelled;
    let finishCancellation;
    const cancellation = new Promise(resolve => { finishCancellation = resolve; });
    const aboard = createAboard(overview, async (reference) => {
      cancelled = reference;
      finishCancellation();
      return 'ticketCancelled';
    });
    const now = Date.UTC(2027, 0, 5, 12);
    const flight = (id, aircraft, rows, extra = {}) => ({
      id, flight: { callsign: id, departure: 'LIRN', arrival: 'EGLL', aircraft, departsAt: now },
      rows, ...extra
    });
    const row = (passenger) => ({ seat: '12A', cabin: 'economy', passenger, confirmedAt: now, reference: passenger });
    const list = [
      flight('DK1', 'A321', [row('Anna')], { current: true, scheduleId: 'schedule1' }),
      flight('DK2', 'A321', []),
      flight('DK3', 'A321', [row('Marco')], { open: true })
    ];
    aboard.show(list);
    const [first, empty, third] = overview.querySelectorAll('.admin-manifest-flight');
    const seat = card => card.querySelector('.seat[value="12A"]');
    check(first && empty && third, 'three separate aircraft shown at once');
    check(!seat(first).disabled && seat(empty).disabled && !seat(third).disabled, 'each cabin has its own occupied seats');
    check(empty.querySelector('table').hidden, 'empty flight has a scheme and no passenger table');
    check(first.querySelector('[data-admin-rows]').textContent.includes('Anna'), 'first passenger list');
    check(third.querySelector('[data-admin-rows]').textContent.includes('Marco'), 'third passenger list');
    check(!first.querySelector('[data-admin-rows] button') && third.querySelector('[data-admin-rows] button'), 'cancellation only when open');
    check(aboard.focus('schedule1') && document.activeElement === first.querySelector('h3'), 'scheduled alias focuses the live aircraft');
    seat(first).click();
    check(first.querySelector('[data-admin-seat]').textContent.includes('Anna'), 'seat details on the correct aircraft');
    check(!third.querySelector('[data-admin-seat]').textContent.includes('Anna'), 'seat selection is isolated');
    third.querySelector('[data-admin-rows] button').click();
    const dialog = document.querySelector('[data-plan-dialog]');
    check(dialog.open && dialog.textContent.includes('Marco') && dialog.textContent.includes('DK3'), 'dialog names the correct flight and passenger');
    dialog.close('sure');
    await cancellation;
    check(cancelled === 'Marco', 'only the selected ticket is cancelled');
    aboard.show(list.slice(1));
    check(!first.isConnected && seat(third).isConnected, 'finished aircraft removed, remaining cabin retained');
    for (const [locale, heading] of [['en', 'Passenger'], ['it', 'Passeggero']]) {
      document.documentElement.lang = locale;
      aboard.render();
      check(third.querySelectorAll('th')[1].textContent === heading, 'translated passenger table');
    }
    check(overview.scrollWidth <= overview.clientWidth + 1, 'no horizontal overflow of aircraft overview');
    aboard.show([]);
    check(overview.querySelector('[data-admin-manifest-note]').textContent === 'Nessun volo in programma.', 'translated empty state');
    const cabin = document.querySelector('#passenger-cabin');
    const layout = resolveCabinLayout('A321');
    let choice = null;
    const map = createSeatMap(cabin, seat => { choice = seat; });
    const booked = new Map([['12A', 'Anna'], ['12B', ''], ['12C', 'Marco']]);
    map.show(layout, booked, '12A', 'ru', 'DK3', true);
    const at = id => cabin.querySelector('.seat[value="' + id + '"]');
    check(at('12A').hasAttribute('data-own'), 'passenger’s seat is highlighted');
    check(at('12B').disabled && !at('12B').hasAttribute('data-free'), 'anonymous passenger is shown as occupied');
    check(at('11A').disabled && at('11A').hasAttribute('data-free'), 'empty seat is visible but cannot be bought');
    const fill = node => getComputedStyle(node).getPropertyValue('--fill');
    const ownKey = cabin.querySelector('.seat-swatch[data-kind="own"]');
    const occupiedKey = cabin.querySelector('.seat-swatch[data-kind="aboard"]');
    check(fill(ownKey) === fill(at('12A')), 'own-seat legend matches its seat');
    check(fill(occupiedKey) === fill(at('12B')) && fill(at('12B')) === fill(at('12C')), 'named and anonymous passengers share the occupied color');
    check(fill(at('12B')) !== fill(at('11A')) && !at('12B').hasAttribute('data-initials'), 'anonymous passenger is visible without initials');
    check(getComputedStyle(at('12B').querySelector('.seat-art')).display !== 'none', 'anonymous passenger has a visible chair');
    check(getComputedStyle(cabin.querySelector('.aircraft-shell')).filter === 'none', 'purchased cabin hull has no shadow filter');
    check(!cabin.querySelector('.seat-legend, [data-row]'), 'passenger view omits purchase hints');
    at('12C').dispatchEvent(new PointerEvent('pointerover', { bubbles:true, pointerType:'mouse' }));
    check(cabin.querySelector('.seat-name').textContent.includes('Marco') && cabin.querySelector('.seat-name').textContent.includes(at('12C').dataset.seatDetails), 'hover shows permitted passenger, seat and class');
    check(at('12C').lastElementChild.textContent === 'MA', 'seat itself shows initials');
    at('12C').click();
    check(choice === null, 'press never selects a purchased-cabin seat');
    at('12C').focus();
    check(document.activeElement === at('12C'), 'named seat can be focused');
    check(cabin.querySelector('.seat-name').textContent.includes('Marco'), 'focus shows permitted display name');
    const restricted = new Map(booked); restricted.set('12C', '');
    map.show(layout, restricted, '12A', 'ru', 'DK3', true);
    check(cabin.querySelector('.seat-name').hidden && !cabin.querySelector('.seat-name').textContent.includes('Marco'), 'withdrawn name is removed from open tooltip');
    map.wait('Checking the flight', 'en');
    map.show(null, new Map(), '', 'en');
    map.show(layout, booked, '', 'en', 'DK4');
    check(cabin.querySelectorAll('.aircraft-viewport').length === 1, 'a new flight replaces the loading silhouette during its animation');
    check(!at('11A').disabled && !at('12A').hasAttribute('data-own'), 'another flight restores booking');
    at('12C').dispatchEvent(new PointerEvent('pointerover', { bubbles:true, pointerType:'mouse' }));
    check(cabin.querySelector('.seat-name').textContent.includes('Marco') && cabin.querySelector('.seat-name').textContent.includes(at('12C').dataset.seatDetails), 'public cabin hover shows full name plus seat and class');
    at('11A').click();
    check(choice === '11A', 'the other flight has a normal seat selection');
    map.show(resolveCabinLayout('A388'), booked, '12A', 'ru', 'DK5', true);
    const nextDeck = cabin.querySelector('.deck-switch button[aria-pressed="false"]');
    nextDeck.click();
    check(nextDeck.getAttribute('aria-pressed') === 'true', 'A380 deck switch in purchased cabin');
    check(getComputedStyle(cabin.querySelector('.aircraft-shell')).filter === 'none', 'A380 deck also has no shadow filter');

    // Inner width observed in the published hangar on a 320px phone (#627).
    const narrow = document.createElement('div');
    narrow.className = 'booking-scheme';
    narrow.style.width = '286px';
    const narrowStyle = document.createElement('style');
    narrowStyle.textContent = '#narrow-cabin .aircraft-viewport { --bleed: 0px; }';
    narrow.id = 'narrow-cabin';
    document.head.append(narrowStyle);
    document.body.append(narrow);
    let narrowChoice = null;
    const narrowMap = createSeatMap(narrow, id => { narrowChoice = id; });
    const widebody = resolveCabinLayout('B77W');
    narrowMap.show(widebody, new Map(), '', 'ru', 'narrow');
    const narrowViewport = narrow.querySelector('.aircraft-viewport');
    check(narrowViewport.clientWidth === 286, 'actual narrow cabin viewport width');
    const narrowAircraft = narrow.querySelector('.aircraft');
    const narrowBounds = narrowAircraft.getBoundingClientRect();
    const narrowSeats = [...narrow.querySelectorAll('.seat')];
    check(narrowSeats.length === 278, 'widebody keeps all seats');
    check(narrowViewport.scrollWidth <= narrowViewport.clientWidth + 1, 'no cabin horizontal scrollbar');
    for (const chair of narrowSeats) {
      const box = chair.getBoundingClientRect();
      check(box.left >= narrowBounds.left - 0.1 && box.right <= narrowBounds.right + 0.1, 'widebody seat inside drawing: ' + chair.value);
      check(box.width >= 23.9 && box.height >= 23.9, 'widebody touch area stays usable');
    }
    // Identical chairs are defined once; the button instances retain their own styles.
    const chairUses = [...narrow.querySelectorAll('.seat-art use')];
    const definitions = [...narrow.querySelectorAll('.aircraft-drawing defs symbol')];
    const inlineChairs = [...narrow.querySelectorAll('.seat-art:not(:has(use))')];
    check(chairUses.length === 88 && inlineChairs.length + chairUses.length === narrowSeats.length && definitions.length < 30, 'simple chairs use inline templates and complex chair outlines share symbols');
    check(inlineChairs.every(art=>art.querySelectorAll('rect').length <= 3), 'simple chairs stay inline to avoid shadow-tree paint overhead');
    let originalParts = inlineChairs.reduce((sum, art) => sum + art.querySelectorAll('rect').length, 0);
    for (const use of chairUses) {
      const definition = document.getElementById(use.getAttribute('href').slice(1));
      check(definitions.includes(definition), 'seat references definition in its own drawing');
      originalParts += definition.querySelectorAll('rect').length;
    }
    const sharedParts = inlineChairs.reduce((sum, art) => sum + art.querySelectorAll('rect').length, 0) + definitions.reduce((sum, definition) => sum + definition.querySelectorAll('rect').length, 0) + chairUses.length + definitions.length;
    check(sharedParts < originalParts * 0.6, 'widebody seat artwork DOM is substantially smaller');
    check(new Set([...document.querySelectorAll('symbol[id^="cabin-seat-"]')].map(symbol=>symbol.id)).size === document.querySelectorAll('symbol[id^="cabin-seat-"]').length, 'unique definitions across concurrently rendered maps');
    const edgeSeat = narrow.querySelector('.seat[value="1A"]');
    edgeSeat.click();
    check(narrowChoice === '1A', 'edge seat is selectable');
    narrowMap.destroy();
    narrow.remove();
    narrowStyle.remove();

    const catalogue = document.createElement('div');
    catalogue.className = 'booking-scheme';
    document.body.append(catalogue);
    const hangarMap = createSeatMap(catalogue, () => {}, {view:true});
    for (const locale of ['ru', 'en', 'it']) {
      hangarMap.show(layout, new Map(), '', locale);
      check(catalogue.querySelectorAll('.seat').length > 0, 'catalogue seats rendered');
      check(!catalogue.querySelector('.seat-legend strong'), 'catalogue has no displayed fare');
      check(!/[%×]/.test(catalogue.querySelector('.seat-key').textContent), 'catalogue key has no legacy fare');
      for (const chair of catalogue.querySelectorAll('.seat'))
        check(chair.dataset.about === chair.dataset.seatDetails, 'catalogue tooltip has only seat details');
      map.show(layout, new Map(), '', locale, 'DK6', false, 60);
      check(map && cabin.querySelector('.seat-legend').textContent.includes('SM'), 'v2 booking shows SkyMiles');
      const key = cabin.querySelector('.seat-key');
      const visibleKeys = [...key.querySelectorAll('li')].filter(item=>item.getBoundingClientRect().width);
      check(visibleKeys.length>=8 && key.textContent.includes('SM'),'all seat key labels and exact SkyMiles prices present');
      check(key.scrollWidth<=key.clientWidth+1,'compact key stays inside its card');
      const lastRow = {ru:'Последний ряд', en:'Last row', it:'Ultima fila'}[locale];
      check(!key.textContent.includes(lastRow), 'last row is not listed as a booking price option');
      check(catalogue.querySelector('.seat-key').textContent.includes(lastRow), 'catalogue still explains the last row');
      const lastSeat = cabin.querySelector('.seat[data-row="last"]');
      check(lastSeat && lastSeat.getAttribute('aria-label').toLowerCase().includes(lastRow.toLowerCase()), 'last row remains identified on the seat');
      const keyPrices = [...key.querySelectorAll('.seat-key-price')];
      check(keyPrices.length >= 3, 'special row amounts are present');
      for (const price of keyPrices) {
        check(getComputedStyle(price).color === 'rgb(165, 237, 192)', 'special row amount uses green');
        check(price.parentElement.textContent.includes(' — '), 'special row amount separated by a dash');
        check(/^[0-9]+ SM$/.test(price.textContent), 'special row amount has whole SkyMiles');
      }
      check(!catalogue.querySelector('.seat-key-price'), 'catalogue has no prices');

      if(innerWidth>=1024) {
        const previousWidth = cabin.style.width;
        cabin.style.width = '1000px';
        const tops = visibleKeys.map(item=>item.getBoundingClientRect().top);
        check(Math.max(...tops)-Math.min(...tops)<2,'full illustrated seat key fits one desktop line');
        cabin.style.width = previousWidth;
      }

      const mileagePrices = [...cabin.querySelectorAll('.seat-legend .seat-price-sm')];
      check(mileagePrices.length > 0 && mileagePrices.every(node => getComputedStyle(node).color === 'rgb(165, 237, 192)'), 'mileage prices are green');
      map.show(layout, new Map(), '11A', locale, 'DK6', false, 60);
      const oldSeat = at('11A'), oldPlane = cabin.querySelector('.aircraft');
      oldSeat.focus({preventScroll:true});
      const oldAbout = oldSeat.dataset.about;
      map.show(layout, new Map(), '11A', locale, 'DK6', false, 60, 30, 20);
      check(cabin.querySelector('.seat-legend').textContent.includes('150 SM'), 'seat map adds 30% status and 20% owner discount');
      check(at('11A') === oldSeat && cabin.querySelector('.aircraft') === oldPlane, 'tariff change preserves every seat and drawing');
      check(document.activeElement === oldSeat && oldSeat.getAttribute('aria-pressed') === 'true', 'tariff change keeps focus and selection');
      check(oldSeat.dataset.about.endsWith(' SM') && oldSeat.getAttribute('aria-label') === oldSeat.dataset.about, 'booking label reflects new SkyMiles');
      const paid = [...cabin.querySelectorAll('.seat')].find(seat=>seat.dataset.about.endsWith('150 SM'));
      check(paid && paid.getAttribute('aria-label').includes('150 SM'), 'changed price is announced by screen reader');
      map.show(layout, new Map(), '12A', locale, 'DK6', false, 60, 30, 20);
      check(at('11A') === oldSeat && at('12A').getAttribute('aria-pressed') === 'true', 'another seat uses the existing drawing');
      map.show(layout, new Map(), '', locale, 'DK6');
      check(at('11A') === oldSeat && /[%×]/.test(cabin.querySelector('.seat-key').textContent), 'legacy hints restore without recreating seat');
      check(oldSeat.dataset.about !== oldAbout && !oldSeat.dataset.about.endsWith(' SM'), 'legacy label replaces SkyMiles');
    }
    catalogue.remove();

    // Dense booking decks open without an opacity animation on every chair.
    const dense = document.createElement('div');
    dense.className = 'booking-scheme';
    dense.style.width = 'min(390px, 100%)';
    document.body.append(dense);
    let denseChoice = '';
    const denseMap = createSeatMap(dense, id => { denseChoice = id; });
    for (const [type, count] of [['B739',212],['B738',166],['A321',180]]) {
      denseMap.show(resolveCabinLayout(type), new Map(), '', 'ru', 'dense-' + type, false, 60);
      const chairs = [...dense.querySelectorAll('.seat')];
      const plane = dense.querySelector('.aircraft');
      check(chairs.length === count, type + ' exact cabin capacity');
      if (type === 'B739') {
        check(!plane.hasAttribute('data-wave'), 'B739 dense deck is immediately visible');
        check(chairs.every(chair=>getComputedStyle(chair).animationName === 'none'), 'B739 has no per-seat reveal animations');
        chairs[0].click();
        check(denseChoice === chairs[0].value, 'dense seat selectable immediately');
        denseMap.show(resolveCabinLayout(type), new Map(), chairs[0].value, 'ru', 'dense-' + type, false, 60);
        check(dense.querySelector('.seat') === chairs[0] && chairs[0].getAttribute('aria-pressed') === 'true', 'dense selection keeps DOM identity');
        dense.style.width = 'min(320px, 100%)';
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        check(dense.querySelectorAll('.seat').length === 212 && !dense.querySelector('.aircraft').hasAttribute('data-wave'), 'B739 responsive redraw does not reintroduce the wave');
      } else {
        check(plane.dataset.wave === 'wait' || plane.dataset.wave === 'run', type + ' retains the small-cabin reveal');
      }
    }
    document.documentElement.classList.add('motion-off');
    denseMap.show(resolveCabinLayout('B738'), new Map(), '', 'ru', 'dense-no-motion', false, 60);
    check(!dense.querySelector('.aircraft').hasAttribute('data-wave'), 'motion off remains immediate for smaller decks');
    document.documentElement.classList.remove('motion-off');
    denseMap.destroy();
    dense.remove();

    const board = document.createElement('section');
    board.className = 'booking-ticket';
    board.setAttribute('data-top-passengers','');
    board.style.width = 'min(1200px, 100%)';
    document.body.append(board);
    const example = [
      {nickname:'AeroFox',tier:'Silver',level:8,durationMs:27*3600000,completedFlights:9,details:{durationMs:27*3600000,completedFlights:9,xp:2250,levelXp:150}},
      {nickname:'SkyPilot',tier:'Bronze',durationMs:18.4*3600000,legacy:true},
      {nickname:'Cloud7',tier:'Bronze',level:4,durationMs:12.6*3600000,completedFlights:4,details:{durationMs:12.6*3600000,completedFlights:4,xp:1030,levelXp:130}}
    ];
    const boardState = {passengers:example,language:'ru',version:2,period:'all',metric:'hours',periods:['all','week','month','year'],labels:{hoursUnit:'ч',topPassengers:'Топ пассажиров',topFree:'Свободно',topLead:'Старый рейтинг'}};
    const selected = [];
    const view = createRankingView(board, async (name,value) => {
      selected.push([name,value]);
      boardState[name] = value;
      view.show(boardState); return true;
    });
    view.show(boardState);
    check(board.querySelectorAll('.rank-filter').length === 6 && !board.querySelector('select'),'six segmented buttons, no native selects');
    check(board.querySelectorAll('.rank-filter[aria-pressed="true"]').length === 2, 'one selected filter per group');
    check(!board.textContent.includes('undefined'),'legacy entry never claims new statistics');
    check(!board.querySelector('[data-place="2"] button'),'legacy name is not an opt-in detail trigger');
    const rankCard = board.querySelector('.rank-card');
    const firstName=board.querySelector('[data-place="1"] .rank-name');
    check(rankCard.hidden,'details initially closed');
    firstName.dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));
    check(!rankCard.hidden && firstName.getAttribute('aria-expanded') === 'true','hover opens passenger card');
    check(rankCard.querySelector('progress').value === 150 && rankCard.querySelectorAll('.rank-card-facts dd').length===4,'public XP and lifetime card facts');
    rankCard.querySelector('.rank-close').click();
    check(rankCard.hidden,'close hides details and restores focus without reopening');
    firstName.click();
    check(!rankCard.hidden,'tap or click opens detail card');
    firstName.click(); check(rankCard.hidden,'click toggles detail card');
    const week=board.querySelector('[data-rank-filter="period"][data-value="week"]');
    week.click();
    await Promise.resolve();
    check(selected[0][0]==='period' && selected[0][1]==='week','week calls the filter handler');
    check(board.querySelector('[data-value="week"]').getAttribute('aria-pressed')==='true','week selection visibly updated');
    const p1=board.querySelector('[data-place="1"]').getBoundingClientRect();
    const p2=board.querySelector('[data-place="2"]').getBoundingClientRect();
    const p3=board.querySelector('[data-place="3"]').getBoundingClientRect();
    if (innerWidth <= 640) check(p1.top < p2.top && p2.top < p3.top,'mobile list in ranking order');
    else check(p2.left < p1.left && p1.left < p3.left,'desktop preserves aviation podium');
    check(board.scrollWidth <= board.clientWidth+1,'ranking fits its container');
    for (const language of ['ru', 'en', 'it']) {
      const passengers = [{...example[0], balance: 987654321}, ...example.slice(1)];
      view.show({...boardState,language,passengers});
      board.querySelector('[data-place="1"] .rank-name').click();
      const shown = board.querySelector('.rank-card');
      check(!shown.hidden && shown.querySelectorAll('.rank-card-facts dd').length === 4,'public card facts retained in '+language);
      check(!shown.querySelector('.rank-private') && !shown.textContent.includes('SkyMiles') && !shown.textContent.includes('987654321'),'no redundant private note or balance in '+language);
      check(shown.lastElementChild.classList.contains('rank-card-facts'),'no extra card footer');
    }
    view.show({...boardState,period:'all',periods:['all','month']});
    check(board.querySelector('[data-value="week"]').disabled,'old Worker has no unsupported week request');
    board.remove();

    const picker = document.createElement('div');
    picker.className = 'flight-choice';
    document.body.append(picker);
    const offers = [
      {id:'one',departure:'LIMC',arrival:'LIRA',departsAt:1,aircraft:'A320'},
      {id:'two',departure:'LIRN',arrival:'LEAL',departsAt:2,aircraft:'A320'}
    ];
    let chosen = '', picking=true;
    const bought = new Set(['one']);
    const drawPicker = () => renderFlightPicker(picker,offers,{
      visible:choosingFlight(false,picking), selected:chosen,disabled:false,locale:'ru',
      labels:{choose:'Выберите рейс',currentTicket:'Мой билет',buyFlight:'Купить билет'},
      owned:id=>bought.has(id),when:()=> '1 янв., 16:15 UTC'
    });
    picker.addEventListener('click',event=>{chosen=event.target.closest('button').dataset.flight;picking=false;drawPicker();});
    drawPicker();
    check(picker.querySelectorAll('button').length===2,'one action per flight, no nested buttons');
    check(picker.textContent.includes('Милан (MXP) → Рим (CIA)') && picker.textContent.includes('Неаполь (NAP) → Аликанте (ALC)'),'passenger city names and IATA on cards');
    check(picker.textContent.includes('Мой билет') && picker.textContent.includes('Купить билет'),'already booked and available distinct');
    check(picker.scrollWidth<=picker.clientWidth+1,'flight picker does not overflow');
    picker.querySelector('[data-flight="two"]').click();
    check(chosen==='two' && picker.hidden && !picker.querySelector('button'),'selected flight hides all cards');
    bought.add(chosen); picking=true; drawPicker();
    check(!picker.hidden && picker.textContent.match(/Мой билет/g).length===2,'book another reopens list and keeps both owned states');
    check(!choosingFlight(false,false) && !choosingFlight(true,true),'direct and home bookings do not show redundant selection');
    picker.remove();

    const switchControl = document.querySelector('[data-booking-switch]');
    switchControl.hidden = false;
    switchControl.textContent = 'Другой рейс';
    const switchCss = getComputedStyle(switchControl);
    check(switchCss.textDecorationLine === 'none' && switchCss.borderTopWidth === '1px' && switchCss.borderRadius === '12px' && switchControl.getBoundingClientRect().height >= 48, 'flight switch shares the existing secondary button style');
    check(switchControl.getAttribute('href').endsWith('flights/#sim-reservations'), 'flight switch target unchanged');
    switchControl.hidden = true;
    check(switchControl.getBoundingClientRect().height === 0, 'hidden flight switch has no layout footprint');
    const actionRoot = document.querySelector('#home-action');
    const control = actionRoot.querySelector('a');
    const state = {id:'flight-a',canBook:true,status:'ready',owned:false,locale:'ru',siteRoot:'./'};
    renderHomeTicketAction(control,state);
    check(control.textContent === 'Купить билет' && control.getAttribute('href') === '#booking-block' && actionRoot.querySelectorAll('a,button').length === 1,'one purchase action');
    renderHomeTicketAction(control,{...state,owned:true,canBook:false,expanded:true});
    check(control.textContent === 'Мой билет' && control.getAttribute('aria-expanded') === 'true','same control after purchase');
    renderHomeTicketAction(control,{...state,status:'loading',owned:true,fallback:'own'});
    check(control.textContent === 'Проверить билет' && !control.hasAttribute('aria-expanded'),'session change removes stale ownership');
    renderHomeTicketAction(control,{...state,status:'unavailable',fallback:'own',locale:'it'});
    check(control.textContent === 'Il mio biglietto' && control.getAttribute('href').includes('flight=flight-a'),'fallback is a single direct ticket link');
    renderHomeTicketAction(control,{...state,canBook:false});
    check(control.hidden && !control.hasAttribute('href'),'closed flight with no ticket has no action');
    const cities = [...document.querySelectorAll('#ticket-type .air-ticket-route span')];
    for (const property of ['fontFamily','fontSize','fontStyle','fontWeight','letterSpacing','textTransform'])
      check(getComputedStyle(cities[0])[property] === getComputedStyle(cities[1])[property], 'both preview city labels share '+property);
    check(getComputedStyle(cities[0]).fontStyle === 'normal' && getComputedStyle(cities[0]).textTransform === 'uppercase','both preview labels upright uppercase');
    const facts = passFacts({id:'fixture',reference:'a1b2c3d4-0000-4000-8000-000000000001',callsign:'TEST',aircraft:'A321',departure:'EGLL',arrival:'UUEE',seat:'12A',cabin:'economy',passenger:'Test Passenger',filedMinutes:180,totalCents:0,confirmedAt:Date.UTC(2026,11,31)},'ru');
    const card = passElement(facts);
    document.querySelector('#ticket-type').append(card);
    for (const svg of card.querySelectorAll('svg')) {
      const text = [...svg.querySelectorAll('text')];
      const from = text.find(t=>t.textContent === facts.from.toUpperCase());
      const to = text.find(t=>t.textContent === facts.to.toUpperCase());
      check(from && to && from.getAttribute('font-family')===to.getAttribute('font-family') && !from.hasAttribute('font-style') && !to.hasAttribute('font-style'),'issued ticket city typography');
    }
    const receipt = {id:'fixture',reference:'a1b2c3d4-0000-4000-8000-000000000001',callsign:'TEST',aircraft:'A321',departure:'EGLL',arrival:'UUEE',seat:'12A',cabin:'economy',passenger:'Test Passenger',filedMinutes:180,totalCents:0,confirmedAt:Date.UTC(2026,11,31)};
    const ticketHost = document.createElement('section');
    document.querySelector('#ticket-type').append(ticketHost);
    const ticket = ticketView(ticketHost,{gateFor:async()=>''});
    ticket(receipt,'ru');
    const printed = ticketHost.querySelector('.pass-card');
    const active = [...printed.children].find(svg=>svg.getBoundingClientRect().width);
    const stub = active.querySelector('.pass-stub');
    const axis = active.classList.contains('pass-tall') ? 'y' : 'x';
    const animation = ticket.print(printPass);
    await new Promise(resolve=>requestAnimationFrame(resolve));
    check(printed.hasAttribute('data-moving'), 'real GSAP issued ticket starts');
    ticket(receipt,'en');
    check(ticketHost.querySelector('.pass-card') === printed, 'a language redraw cannot interrupt printing');
    const coordinates = new Set();
    const until = performance.now() + 1150;
    while(performance.now() < until) {
      coordinates.add(Math.round(Number(gsap.getProperty(stub,axis))*100)/100);
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    check(coordinates.size > 14 && Math.min(...coordinates)<-10, 'stub travels smoothly through more than 14 positions');
    await animation;
    check(!printed.hasAttribute('data-moving'), 'print movement cleaned up');
    check(ticketHost.querySelector('.pass-card') !== printed && ticketHost.textContent.includes('Your ticket'), 'deferred redraw shown after printing');
    const current = ticketHost.querySelector('.pass-card');
    document.documentElement.classList.add('motion-off');
    await ticket.print(printPass);
    check(!current.hasAttribute('data-moving'), 'motion-off leaves the final ticket immediately');
    document.documentElement.classList.remove('motion-off');
    ticketHost.remove();
    let pdf, name;
    const create = URL.createObjectURL, click = HTMLAnchorElement.prototype.click;
    try {
      URL.createObjectURL = blob => { pdf = blob; return create.call(URL,blob); };
      HTMLAnchorElement.prototype.click = function() { name = this.download; };
      await downloadPass(facts);
      check(pdf?.type === 'application/pdf' && pdf.size > 1000 && name.endsWith('.pdf'),'actual SVG to PDF export');
      check(new TextDecoder().decode((await pdf.arrayBuffer()).slice(0,8)).startsWith('%PDF-1.4'),'download is a PDF');
    } finally { URL.createObjectURL = create; HTMLAnchorElement.prototype.click = click; }
    const off = Date.UTC(2026, 11, 31, 16);
    const estimate = Date.UTC(2026, 11, 31, 18);
    const future = manualArrivalWindow(off, Date.UTC(2026, 11, 31, 11, 6), estimate);
    const prompt = { title:'Complete the flight', sure:'Complete', back:'Back', end:'Flight timing' };
    const arrivalInput = dialog.querySelector('[data-plan-moment] input');
    const submit = dialog.querySelector('[data-plan-sure]');
    const answer = confirm({...prompt, moment:{...future, label:'UTC'}});
    check(arrivalInput.required && arrivalInput.checkValidity(), 'early completion accepts the future arrival estimate');
    check(arrivalInput.value === '2026-12-31T18:00' && !submit.disabled, 'the UTC estimate is filled in for editing');
    arrivalInput.value = '2026-12-31T17:55';
    check(arrivalInput.checkValidity(), 'a different valid arrival can be entered');
    dialog.close('sure');
    check((await answer).time === Date.UTC(2026, 11, 31, 17, 55), 'the edited UTC value is sent');
    await report({pass:true});
  } catch (error) {
    await report({error:error.message});
  }
});`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'iife',
});
const styles = await Promise.all(
  ['style.css', 'glass.css', 'admin.css'].map((f) => readFile(f, 'utf8')),
);
const admin = await readFile('src/pages/admin.html', 'utf8');
const plannerMarkup = admin.match(/<article[^>]*id="admin-schedule"[\s\S]*?<\/article>/)[0];
const discount = admin.match(/<article[^>]*id="admin-discount"[\s\S]*?<\/article>/)[0];
const account = await readFile('src/pages/account.html', 'utf8');
const ownerTopic = account.match(/<li[^>]*data-owner-purchase-notices[\s\S]*?<\/li>/)[0];
const manifest = admin.match(/<article[^>]*id="admin-manifest">[\s\S]*?<\/article>/)[0];
const dialog = admin.match(/<dialog[^>]*data-plan-dialog[\s\S]*?<\/dialog>/)[0];
const bookingArticle = await readFile('src/pages/booking-article.html', 'utf8');
const flightSwitch = bookingArticle
  .match(/<a[^>]*data-booking-switch[\s\S]*?<\/a>/)[0]
  .replace('{{root}}', './');
const priceMarkup = bookingArticle.match(/<div class="air-ticket-sum">[\s\S]*?<\/div>/)[0];
const mobileSeatMarkup = bookingArticle.match(
  /<div class="booking-seat-selection"[\s\S]*?<\/div>/,
)[0];
const ticketHelp = await readFile('src/pages/ticket-help.html', 'utf8');
const hero = (await readFile('src/pages/home.html', 'utf8')).match(
  /<section class="hero"[\s\S]*?<\/section>/,
)[0];
const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${styles.join('\n')}</style><style>.nav-links{position:relative;display:flex;width:450px;isolation:isolate}.nav-links a{position:relative;width:120px;height:40px}.nav-links a:nth-of-type(2){width:160px}</style></head><body>
<nav id="navigation"><div class="nav-links"><span class="glass-drop" aria-hidden="true"></span><a id="a" aria-current="page" href="#a">Рейсы</a><a id="b" href="#b"><span>Ангар</span></a></div></nav>
<form class="air-ticket"><div class="air-ticket-stub">${priceMarkup}<button id="ticket" class="button" type="button">Получить билет</button><button id="disabled" class="button" type="button" disabled>Оформляем…</button></div></form>
<div class="admin-panel"><div class="admin-cards">${manifest}${discount}${plannerMarkup}</div></div><ul class="channels">${ownerTopic}</ul>${dialog}<div id="passenger-cabin" class="booking-scheme"></div>
<div class="booking-cabin-flow">${mobileSeatMarkup}</div>${flightSwitch}<div id="home-action"><a class="button primary" href="#booking-block" data-live-reserve hidden></a></div>
<div id="ticket-type"><div class="air-ticket"><div class="air-ticket-route"><div><b>EGLL</b><span>Лондон</span></div><div></div><div><b>UUEE</b><span>Москва</span></div></div></div></div>
${ticketHelp}${hero}<script src="/airport-directory.js"></script><script src="/gsap.js"></script><script src="/fixture.js"></script></body></html>`;
let report;
const server = createServer(async (req, res) => {
  if (req.url === '/result' && req.method === 'POST') {
    const result = await json(req);
    res.writeHead(204).end();
    report?.(result);
    return;
  }
  if (req.url === '/airport-directory.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(await readFile('airport-place-labels.js'));
  }
  if (req.url === '/gsap.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(await readFile('vendor/gsap/gsap.min.js'));
  }
  if (req.url === '/fixture.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(outputFiles[0].text);
  }
  if (req.url === '/') {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    return res.end(html);
  }
  res.writeHead(404);
  res.end();
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
try {
  for (const width of [1440, 390]) {
    const profile = await mkdtemp(join(tmpdir(), 'aviation-browser-'));
    try {
      const child = spawn(process.env.CHROME_BIN || 'google-chrome', [
        '--headless',
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--disable-background-networking',
        '--user-data-dir=' + profile,
        '--window-size=' + width + ',900',
        url,
      ]);
      const closed = once(child, 'close');
      let timer;
      let err = '';
      child.stderr.on('data', (data) => (err = (err + data).slice(-1200)));
      child.stdout.resume();
      try {
        const result = await Promise.race([
          new Promise((resolve) => (report = resolve)),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('Browser timeout')), 30000);
          }),
          closed.then(([code]) => {
            throw new Error('Browser exit ' + code + ': ' + err);
          }),
        ]);
        assert.equal(result.pass, true, 'browser ' + width + 'px: ' + result.error);
      } finally {
        clearTimeout(timer);
        report = undefined;
        child.kill();
        await closed.catch(() => {});
      }
      console.log(`PASS: real Chromium fixture, ${width}px`);
    } finally {
      await rm(profile, { recursive: true, force: true });
    }
  }
} finally {
  await new Promise((resolve) => server.close(resolve));
}

await import('./browser-arc.mjs');

await import('./browser-pwa-icons.mjs');

await import('./browser-narrow-nav.mjs');
