import {
  PaymentStatus,
  PaymentTransaction,
} from '../domain/payment-transaction';
import { PaymentsRepository } from '../domain/payments.repository';
import {
  InvalidPaymentDataError,
  PaymentAlreadyExistsError,
  PaymentConflictError,
} from './errors/payments.errors';
import { PaymentsService, ProcessPaymentInput } from './payments.service';

const orderId = '20000000-0000-4000-8000-000000000001';

describe('PaymentsService', () => {
  let stored: PaymentTransaction | null;
  let repository: jest.Mocked<PaymentsRepository>;
  let service: PaymentsService;

  beforeEach(() => {
    stored = null;
    repository = {
      findByOrder: jest.fn().mockImplementation(() => Promise.resolve(stored)),
      create: jest.fn().mockImplementation((data) => {
        stored = {
          id: '20000000-0000-4000-8000-000000000002',
          ...data,
          processedAt: new Date(),
        };
        return Promise.resolve(stored);
      }),
    };
    service = new PaymentsService(repository);
  });

  it('aprueba una tarjeta de prueba que no termina en 0000', async () => {
    const result = await service.process(input());

    expect(result.status).toBe(PaymentStatus.APPROVED);
    expect(result.cardLastFour).toBe('1111');
    expect(result.rejectionReason).toBeNull();
  });

  it('rechaza de forma determinista una tarjeta terminada en 0000', async () => {
    const result = await service.process(
      input({ cardNumber: '4111111111110000' }),
    );

    expect(result.status).toBe(PaymentStatus.REJECTED);
    expect(result.rejectionReason).toBe('TEST_CARD_REJECTED');
    expect(result.cardLastFour).toBe('0000');
  });

  it('devuelve la misma transacción al repetir monto y moneda', async () => {
    const first = await service.process(input());
    const repeated = await service.process(input());

    expect(repeated.id).toBe(first.id);
    expect(repository.create).toHaveBeenCalledTimes(1);
  });

  it('rechaza un reintento del orderId con otro monto', async () => {
    await service.process(input());

    await expect(service.process(input({}, 240))).rejects.toBeInstanceOf(
      PaymentConflictError,
    );
    expect(repository.create).toHaveBeenCalledTimes(1);
  });

  it('no procesa tarjetas vencidas', async () => {
    await expect(
      service.process(input({ expiryMonth: 1, expiryYear: 2026 })),
    ).rejects.toBeInstanceOf(InvalidPaymentDataError);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('resuelve una carrera de unicidad devolviendo el registro ganador', async () => {
    const winner: PaymentTransaction = {
      id: '20000000-0000-4000-8000-000000000099',
      orderId,
      amount: 120,
      currency: 'BOB',
      cardLastFour: '1111',
      status: PaymentStatus.APPROVED,
      rejectionReason: null,
      processedAt: new Date(),
    };
    repository.create.mockImplementationOnce(() => {
      stored = winner;
      return Promise.reject(new PaymentAlreadyExistsError());
    });

    const result = await service.process(input());
    expect(result.id).toBe(winner.id);
  });

  it('la entidad persistida nunca contiene número completo ni CVV', async () => {
    const result = await service.process(input());
    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain('4111111111111111');
    expect(serialized).not.toContain('"cvv"');
  });
});

function input(
  card: Partial<ProcessPaymentInput['payment']> = {},
  amount = 120,
): ProcessPaymentInput {
  return {
    orderId,
    amount,
    currency: 'BOB',
    payment: {
      cardNumber: '4111111111111111',
      cardHolder: 'CLIENTE PRUEBA',
      expiryMonth: 12,
      expiryYear: 2030,
      cvv: '123',
      ...card,
    },
  };
}
