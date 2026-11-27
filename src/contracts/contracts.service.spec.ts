import { DataSource } from 'typeorm';
import { CreateContractDto } from './dto/create-contract.dto';
import { ContractsService } from './contracts.service';

describe('ContractsService', () => {
  it('rejects a plan whose installments do not equal the contract total before opening a transaction', async () => {
    const transaction = jest.fn();
    const service = new ContractsService({
      transaction,
    } as unknown as DataSource);
    const dto: CreateContractDto = {
      client_id: 'a7c7d42f-8aa6-4f5c-b15a-495a03f47200',
      title: 'Asesoría legal',
      signed_at: '2026-11-27',
      total_amount: 1200000,
      installments: [
        { number: 1, amount: 600000, due_date: '2026-12-10' },
        { number: 2, amount: 500000, due_date: '2027-01-10' },
      ],
    };

    await expect(service.create(dto)).rejects.toThrow(
      'La suma de las cuotas debe ser exactamente igual al monto total del contrato',
    );
    expect(transaction).not.toHaveBeenCalled();
  });

  it('rejects duplicate installment numbers before opening a transaction', async () => {
    const transaction = jest.fn();
    const service = new ContractsService({
      transaction,
    } as unknown as DataSource);
    const dto: CreateContractDto = {
      client_id: 'a7c7d42f-8aa6-4f5c-b15a-495a03f47200',
      title: 'Asesoría legal',
      signed_at: '2026-11-27',
      total_amount: 1200000,
      installments: [
        { number: 1, amount: 600000, due_date: '2026-12-10' },
        { number: 1, amount: 600000, due_date: '2027-01-10' },
      ],
    };

    await expect(service.create(dto)).rejects.toThrow(
      'El número de cada cuota debe ser único',
    );
    expect(transaction).not.toHaveBeenCalled();
  });
});
