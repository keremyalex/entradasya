export class PaymentNotFoundError extends Error {
  constructor() {
    super('No existe una transacción para la orden indicada.');
  }
}

export class PaymentConflictError extends Error {
  constructor() {
    super('La orden ya fue procesada con un monto o moneda diferente.');
  }
}

export class PaymentAlreadyExistsError extends Error {
  constructor() {
    super('La orden ya tiene una transacción.');
  }
}

export class InvalidPaymentDataError extends Error {
  constructor(message: string) {
    super(message);
  }
}
