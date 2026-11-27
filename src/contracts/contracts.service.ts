import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Client } from '../clients/entities/client.entity';
import { ContractStatus } from './contracts.constants';
import { CreateContractDto } from './dto/create-contract.dto';
import { RegisterPaymentDto } from './dto/register-payment.dto';
import { UpdateContractDto } from './dto/update-contract.dto';
import { ContractInstallment } from './entities/contract-installment.entity';
import { Contract } from './entities/contract.entity';

interface ContractInstallmentResponse {
  id: string;
  number: number;
  amount: number;
  due_date: string;
  status: 'pending' | 'paid';
  paid_at: string | null;
  payment_method: string | null;
  payment_reference: string | null;
}

export interface ContractResponse {
  id: string;
  client_id: string;
  client_name: string;
  title: string;
  description: string;
  signed_at: string;
  total_amount: number;
  currency: 'CLP';
  status: ContractStatus;
  installments: ContractInstallmentResponse[];
  created_at: Date;
  updated_at: Date;
}

@Injectable()
export class ContractsService {
  constructor(private readonly dataSource: DataSource) {}

  async findAll(): Promise<ContractResponse[]> {
    const contracts = await this.dataSource.getRepository(Contract).find({
      relations: { client: true, installments: true },
      order: { created_at: 'DESC' },
    });

    return contracts.map((contract) => this.toResponse(contract));
  }

  async create(dto: CreateContractDto): Promise<ContractResponse> {
    this.validateInstallmentPlan(dto);

    return this.dataSource.transaction(async (manager) => {
      const client = await manager.getRepository(Client).findOneBy({
        id: dto.client_id,
      });
      if (!client) {
        throw new NotFoundException('Cliente no encontrado');
      }

      const contractRepository = manager.getRepository(Contract);
      const contract = contractRepository.create({
        client_id: dto.client_id,
        title: dto.title,
        description: dto.description ?? '',
        signed_at: dto.signed_at,
        total_amount: String(dto.total_amount),
        currency: dto.currency ?? 'CLP',
        status: 'active',
      });
      await contractRepository.save(contract);

      const installmentRepository = manager.getRepository(ContractInstallment);
      const installments = dto.installments.map((installment) =>
        installmentRepository.create({
          contract_id: contract.id,
          number: installment.number,
          amount: String(installment.amount),
          due_date: installment.due_date,
          status: 'pending',
          paid_at: null,
          payment_method: null,
          payment_reference: null,
        }),
      );
      await installmentRepository.save(installments);

      return this.loadResponse(manager, contract.id);
    });
  }

  async update(
    contractId: string,
    dto: UpdateContractDto,
  ): Promise<ContractResponse> {
    if (dto.title === undefined && dto.description === undefined && dto.status === undefined) {
      throw new BadRequestException('Debe proporcionar al menos un campo para actualizar');
    }

    return this.dataSource.transaction(async (manager) => {
      const contractRepository = manager.getRepository(Contract);
      const contract = await contractRepository
        .createQueryBuilder('contract')
        .setLock('pessimistic_write')
        .where('contract.id = :contractId', { contractId })
        .getOne();

      if (!contract) {
        throw new NotFoundException('Contrato no encontrado');
      }
      if (contract.status === 'cancelled') {
        throw new ConflictException('El contrato cancelado no admite cambios');
      }
      if (
        contract.status === 'completed' &&
        dto.status !== undefined &&
        dto.status !== 'completed'
      ) {
        throw new ConflictException('Un contrato completado no puede reactivarse ni cancelarse');
      }

      if (dto.status === 'completed') {
        const pendingInstallments = await manager
          .getRepository(ContractInstallment)
          .countBy({ contract_id: contractId, status: 'pending' });
        if (pendingInstallments > 0) {
          throw new ConflictException(
            'No se puede completar un contrato con cuotas pendientes',
          );
        }
      }

      if (dto.title !== undefined) {
        contract.title = dto.title;
      }
      if (dto.description !== undefined) {
        contract.description = dto.description;
      }
      if (dto.status !== undefined) {
        contract.status = dto.status;
      }

      await contractRepository.save(contract);
      return this.loadResponse(manager, contractId);
    });
  }

  async registerPayment(
    contractId: string,
    installmentId: string,
    dto: RegisterPaymentDto,
  ): Promise<ContractResponse> {
    return this.dataSource.transaction(async (manager) => {
      const contractRepository = manager.getRepository(Contract);
      const contract = await contractRepository
        .createQueryBuilder('contract')
        .setLock('pessimistic_write')
        .where('contract.id = :contractId', { contractId })
        .getOne();

      if (!contract) {
        throw new NotFoundException('Contrato no encontrado');
      }
      if (contract.status !== 'active') {
        throw new ConflictException('El contrato no admite nuevos pagos');
      }

      const installmentRepository = manager.getRepository(ContractInstallment);
      const installment = await installmentRepository.findOneBy({
        id: installmentId,
        contract_id: contractId,
      });
      if (!installment) {
        throw new NotFoundException('Cuota no encontrada para este contrato');
      }
      if (installment.status === 'paid') {
        throw new ConflictException('La cuota ya está pagada');
      }

      installment.status = 'paid';
      installment.paid_at = dto.paid_at;
      installment.payment_method = dto.payment_method;
      installment.payment_reference = dto.payment_reference ?? null;
      await installmentRepository.save(installment);

      const remainingInstallments = await installmentRepository.countBy({
        contract_id: contractId,
        status: 'pending',
      });
      if (remainingInstallments === 0) {
        contract.status = 'completed';
        await contractRepository.save(contract);
      }

      return this.loadResponse(manager, contractId);
    });
  }

  private validateInstallmentPlan(dto: CreateContractDto): void {
    const numbers = new Set<number>();
    let installmentTotal = 0;

    for (const installment of dto.installments) {
      if (numbers.has(installment.number)) {
        throw new BadRequestException('El número de cada cuota debe ser único');
      }
      numbers.add(installment.number);
      installmentTotal += installment.amount;
      if (!Number.isSafeInteger(installmentTotal)) {
        throw new BadRequestException('La suma de las cuotas excede el límite permitido');
      }
    }

    if (installmentTotal !== dto.total_amount) {
      throw new BadRequestException(
        'La suma de las cuotas debe ser exactamente igual al monto total del contrato',
      );
    }
  }

  private async loadResponse(
    manager: EntityManager,
    contractId: string,
  ): Promise<ContractResponse> {
    const contract = await manager.getRepository(Contract).findOne({
      where: { id: contractId },
      relations: { client: true, installments: true },
    });
    if (!contract) {
      throw new InternalServerErrorException('No se pudo recuperar el contrato guardado');
    }
    return this.toResponse(contract);
  }

  private toResponse(contract: Contract): ContractResponse {
    return {
      id: contract.id,
      client_id: contract.client_id,
      client_name: contract.client.nombre,
      title: contract.title,
      description: contract.description,
      signed_at: contract.signed_at,
      total_amount: this.toSafeAmount(contract.total_amount),
      currency: contract.currency,
      status: contract.status,
      installments: [...(contract.installments ?? [])]
        .sort((a, b) => a.number - b.number)
        .map((installment) => ({
          id: installment.id,
          number: installment.number,
          amount: this.toSafeAmount(installment.amount),
          due_date: installment.due_date,
          status: installment.status,
          paid_at: installment.paid_at,
          payment_method: installment.payment_method,
          payment_reference: installment.payment_reference,
        })),
      created_at: contract.created_at,
      updated_at: contract.updated_at,
    };
  }

  private toSafeAmount(amount: string): number {
    const numericAmount = Number(amount);
    if (!Number.isSafeInteger(numericAmount)) {
      throw new InternalServerErrorException(
        'El importe almacenado excede el rango seguro de enteros',
      );
    }
    return numericAmount;
  }
}
