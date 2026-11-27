import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ContractInstallment } from './entities/contract-installment.entity';
import { Contract } from './entities/contract.entity';
import { ContractsController } from './contracts.controller';
import { ContractsService } from './contracts.service';

@Module({
  imports: [TypeOrmModule.forFeature([Contract, ContractInstallment])],
  controllers: [ContractsController],
  providers: [ContractsService, JwtAuthGuard, RolesGuard],
})
export class ContractsModule {}
