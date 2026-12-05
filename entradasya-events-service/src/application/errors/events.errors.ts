export class EventNotFoundError extends Error {
  constructor() {
    super('El evento no existe o no pertenece al organizador.');
    this.name = 'EventNotFoundError';
  }
}

export class EventNotPublishableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EventNotPublishableError';
  }
}

export class EventNotEditableError extends Error {
  constructor() {
    super('Solo se pueden modificar eventos en borrador.');
    this.name = 'EventNotEditableError';
  }
}

export class SectorNotFoundError extends Error {
  constructor() {
    super('El sector no existe o no está disponible.');
    this.name = 'SectorNotFoundError';
  }
}

export class SoldOutError extends Error {
  constructor() {
    super('No existe cupo suficiente en el sector.');
    this.name = 'SoldOutError';
  }
}

export class ReservationNotFoundError extends Error {
  constructor() {
    super('No existe una reserva para liberar.');
    this.name = 'ReservationNotFoundError';
  }
}

export class ReservationConflictError extends Error {
  constructor() {
    super('La orden ya reservó un sector o una cantidad diferente.');
    this.name = 'ReservationConflictError';
  }
}

export class DuplicateSectorError extends Error {
  constructor() {
    super('Ya existe un sector con ese nombre en el evento.');
    this.name = 'DuplicateSectorError';
  }
}
