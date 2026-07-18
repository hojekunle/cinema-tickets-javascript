import { describe, it, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import TicketService from '../src/pairtest/TicketService.js';
import TicketTypeRequest from '../src/pairtest/lib/TicketTypeRequest.js';
import InvalidPurchaseException from '../src/pairtest/lib/InvalidPurchaseException.js';
import TicketPaymentService from '../src/thirdparty/paymentgateway/TicketPaymentService.js';
import SeatReservationService from '../src/thirdparty/seatbooking/SeatReservationService.js';

describe('TicketService', () => {
  let ticketService;
  let paymentSpy;
  let seatSpy;

  beforeEach(() => {
    ticketService = new TicketService();

    // Mock the external services to avoid actual API calls during testing
    paymentSpy = mock.method(TicketPaymentService.prototype, 'makePayment');
    seatSpy = mock.method(SeatReservationService.prototype, 'reserveSeat');
  });

  afterEach(() => {
    // Restore the original methods after each test to avoid side effects
    mock.restoreAll();
  });

  it('purchases adult tickets with correct payment and seat allocation', () => {
    ticketService.purchaseTickets(1, new TicketTypeRequest('ADULT', 2));

    assert.equal(paymentSpy.mock.calls.length, 1);
    assert.deepEqual(paymentSpy.mock.calls[0].arguments, [1, 50]);
    assert.equal(seatSpy.mock.calls.length, 1);
    assert.deepEqual(seatSpy.mock.calls[0].arguments, [1, 2]);
  });

  it('purchases mixed tickets with correct payment and seat allocation', () => {
    ticketService.purchaseTickets(
      42,
      new TicketTypeRequest('ADULT', 1),
      new TicketTypeRequest('CHILD', 2),
      new TicketTypeRequest('INFANT', 1),
    );

    assert.deepEqual(paymentSpy.mock.calls[0].arguments, [42, 55]);
    assert.deepEqual(seatSpy.mock.calls[0].arguments, [42, 3]);
  });

  it('aggregates duplicate ticket type requests', () => {
    ticketService.purchaseTickets(
      1,
      new TicketTypeRequest('ADULT', 1),
      new TicketTypeRequest('ADULT', 1),
      new TicketTypeRequest('CHILD', 1),
    );

    assert.deepEqual(paymentSpy.mock.calls[0].arguments, [1, 65]);
    assert.deepEqual(seatSpy.mock.calls[0].arguments, [1, 3]);
  });

  it('rejects invalid account ids', () => {
    assert.throws(
      () => ticketService.purchaseTickets(0, new TicketTypeRequest('ADULT', 1)),
      InvalidPurchaseException,
    );
    assert.throws(
      () => ticketService.purchaseTickets(-1, new TicketTypeRequest('ADULT', 1)),
      InvalidPurchaseException,
    );
    assert.throws(
      () => ticketService.purchaseTickets(1.5, new TicketTypeRequest('ADULT', 1)),
      InvalidPurchaseException,
    );
  });

  it('rejects empty ticket requests', () => {
    assert.throws(
      () => ticketService.purchaseTickets(1),
      InvalidPurchaseException,
    );
  });

  it('rejects requests with zero total tickets', () => {
    assert.throws(
      () => ticketService.purchaseTickets(1, new TicketTypeRequest('ADULT', 0)),
      InvalidPurchaseException,
    );
  });

  it('rejects negative ticket counts', () => {
    assert.throws(
      () => ticketService.purchaseTickets(1, new TicketTypeRequest('ADULT', -1)),
      InvalidPurchaseException,
    );
  });

  it('rejects more than 25 tickets', () => {
    assert.throws(
      () => ticketService.purchaseTickets(1, new TicketTypeRequest('ADULT', 26)),
      InvalidPurchaseException,
    );
  });

  it('rejects child tickets without adult tickets', () => {
    assert.throws(
      () => ticketService.purchaseTickets(1, new TicketTypeRequest('CHILD', 1)),
      InvalidPurchaseException,
    );
  });

  it('rejects infant tickets without adult tickets', () => {
    assert.throws(
      () => ticketService.purchaseTickets(1, new TicketTypeRequest('INFANT', 1)),
      InvalidPurchaseException,
    );
  });

  it('allows infant-only purchases when accompanied by adults', () => {
    ticketService.purchaseTickets(
      1,
      new TicketTypeRequest('ADULT', 1),
      new TicketTypeRequest('INFANT', 1),
    );

    assert.deepEqual(paymentSpy.mock.calls[0].arguments, [1, 25]);
    assert.deepEqual(seatSpy.mock.calls[0].arguments, [1, 1]);
  });

  it('does not charge or allocate seats for infants', () => {
    ticketService.purchaseTickets(
      1,
      new TicketTypeRequest('ADULT', 2),
      new TicketTypeRequest('INFANT', 2),
    );

    assert.deepEqual(paymentSpy.mock.calls[0].arguments, [1, 50]);
    assert.deepEqual(seatSpy.mock.calls[0].arguments, [1, 2]);
  });
});
