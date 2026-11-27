import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Client } from '../../clients/entities/client.entity';
import { ContractStatus } from '../contracts.constants';
import { ContractInstallment } from './contract-installment.entity';

@Entity('contracts')
@Check('CHK_contracts_total_amount_positive', '"total_amount" > 0')
@Check('CHK_contracts_currency_clp', '"currency" = \'CLP\'')
@Check(
  'CHK_contracts_status',
  '"status" IN (\'active\', \'completed\', \'cancelled\')',
)
@Index('idx_contracts_client_id', ['client_id'])
export class Contract {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  client_id!: string;

  @Column({ type: 'varchar', length: 255 })
  title!: string;

  @Column({ type: 'text', default: '' })
  description!: string;

  @Column({ type: 'date' })
  signed_at!: string;

  @Column({ type: 'bigint' })
  total_amount!: string;

  @Column({ type: 'varchar', length: 3, default: 'CLP' })
  currency!: 'CLP';

  @Column({ type: 'varchar', length: 20, default: 'active' })
  status!: ContractStatus;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @ManyToOne(() => Client, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'client_id' })
  client!: Client;

  @OneToMany(() => ContractInstallment, (installment) => installment.contract)
  installments!: ContractInstallment[];
}
