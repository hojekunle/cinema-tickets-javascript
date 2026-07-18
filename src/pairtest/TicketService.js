import TicketTypeRequest from './lib/TicketTypeRequest.js';
import InvalidPurchaseException from './lib/InvalidPurchaseException.js';
import TicketPaymentService from '../thirdparty/paymentgateway/TicketPaymentService.js';
import SeatReservationService from '../thirdparty/seatbooking/SeatReservationService.js';

const TICKET_PRICES = {
  INFANT: 0,
  CHILD: 15,
  ADULT: 25,
};

const MAX_TICKETS = 25;

export default class TicketService {
  #ticketPaymentService = new TicketPaymentService();
  #seatReservationService = new SeatReservationService();

  /**
   * Should only have private methods other than the one below.
   */

  purchaseTickets(accountId, ...ticketTypeRequests) {
    this.#validateAccountId(accountId);
    this.#validateTicketRequests(ticketTypeRequests);

    const ticketCounts = this.#aggregateTicketCounts(ticketTypeRequests);

    this.#validateBusinessRules(ticketCounts);

    const totalAmount = this.#calculateTotalAmount(ticketCounts);
    const totalSeats = this.#calculateTotalSeats(ticketCounts);

    this.#ticketPaymentService.makePayment(accountId, totalAmount);
    this.#seatReservationService.reserveSeat(accountId, totalSeats);
  }

  #validateAccountId(accountId) {
    if (!Number.isInteger(accountId) || accountId <= 0) {
      throw new InvalidPurchaseException('Invalid account id');
    }
  }

  #validateTicketRequests(ticketTypeRequests) {
    if (ticketTypeRequests.length === 0) {
      throw new InvalidPurchaseException('At least one ticket must be requested');
    }

    // check the validity of each ticket type and there is valid number of tickets for each type requested
    for (const request of ticketTypeRequests) {
      if (!(request instanceof TicketTypeRequest)) {
        throw new InvalidPurchaseException('Invalid ticket type request');
      }

      if (request.getNoOfTickets() < 0) {
        throw new InvalidPurchaseException('Number of tickets cannot be negative');
      }
    }
  }

  #aggregateTicketCounts(ticketTypeRequests) {
    const counts = { ADULT: 0, CHILD: 0, INFANT: 0 };

    // Get the counts of each ticket type from the request and add them to the counts object
    for (const request of ticketTypeRequests) {
      //count helps aggregate the number of tickets for each type using the bracket notation for dynamic property access
      counts[request.getTicketType()] += request.getNoOfTickets();
    }

    return counts;
  }

  #validateBusinessRules(ticketCounts) {
    const totalTickets = ticketCounts.ADULT + ticketCounts.CHILD + ticketCounts.INFANT;

    if (totalTickets === 0) {
      throw new InvalidPurchaseException('At least one ticket must be purchased');
    }

    if (totalTickets > MAX_TICKETS) {
      throw new InvalidPurchaseException(`Cannot purchase more than ${MAX_TICKETS} tickets at a time`);
    }

    if (ticketCounts.ADULT === 0 && (ticketCounts.CHILD > 0 || ticketCounts.INFANT > 0)) {
      throw new InvalidPurchaseException(
        'Child and infant tickets cannot be purchased without adult tickets',
      );
    }
  }

  #calculateTotalAmount(ticketCounts) {
    return (
      ticketCounts.INFANT * TICKET_PRICES.INFANT
      + ticketCounts.CHILD * TICKET_PRICES.CHILD
      + ticketCounts.ADULT * TICKET_PRICES.ADULT
    );
  }

  #calculateTotalSeats(ticketCounts) {
    return ticketCounts.ADULT + ticketCounts.CHILD;
  }
}
