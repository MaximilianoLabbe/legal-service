import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PaymentMethod } from '../contracts.constants';
import { Contract } from './contract.entity';

@Entity('contract_installments')
@Check('CHK_contract_installments_number_positive', '"number" > 0')
@Check('CHK_contract_installments_amount_positive', '"amount" > 0')
@Check(
  'CHK_contract_installments_status',
  '"status" IN (\'pending\', \'paid\')',
)
@Check(
  'CHK_contract_installments_payment_state',
  '(("status" = \'pending\' AND "paid_at" IS NULL AND "payment_method" IS NULL) OR ("status" = \'paid\' AND "paid_at" IS NOT NULL AND "payment_method" IS NOT NULL))',
)
@Check(
  'CHK_contract_installments_payment_method',
  '"payment_method" IS NULL OR "payment_method" IN (\'transfer\', \'cash\', \'card\', \'other\')',
)
@Index('uq_contract_installment_number', ['contract_id', 'number'], {
  unique: true,
})
export class ContractInstallment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  contract_id!: string;

  @Column({ type: 'integer' })
  number!: number;

  @Column({ type: 'bigint' })
  amount!: string;

  @Column({ type: 'date' })
  due_date!: string;

  @Column({ type: 'varchar', length: 20, default: 'pending' })
  status!: 'pending' | 'paid';

  @Column({ type: 'date', nullable: true })
  paid_at!: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  payment_method!: PaymentMethod | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  payment_reference!: string | null;

  @ManyToOne(() => Contract, (contract) => contract.installments, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'contract_id' })
  contract!: Contract;
}
