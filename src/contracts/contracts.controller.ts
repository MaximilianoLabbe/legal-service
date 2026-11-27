import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateContractDto } from './dto/create-contract.dto';
import { RegisterPaymentDto } from './dto/register-payment.dto';
import { UpdateContractDto } from './dto/update-contract.dto';
import { ContractsService } from './contracts.service';

@ApiTags('Admin Contracts')
@ApiBearerAuth('JWT')
@Controller('admin/contracts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class ContractsController {
  constructor(private readonly contractsService: ContractsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar contratos con sus cuotas' })
  @ApiResponse({ status: 200, description: 'Lista de contratos' })
  @ApiResponse({ status: 401, description: 'JWT ausente o inválido' })
  @ApiResponse({ status: 403, description: 'Se requiere rol administrativo' })
  findAll() {
    return this.contractsService.findAll();
  }

  @Post()
  @ApiOperation({ summary: 'Crear contrato y su plan de cuotas' })
  @ApiResponse({ status: 201, description: 'Contrato creado con sus cuotas' })
  @ApiResponse({ status: 400, description: 'Datos inválidos o importes inconsistentes' })
  @ApiResponse({ status: 404, description: 'Cliente no encontrado' })
  @ApiResponse({ status: 403, description: 'Se requiere rol administrativo' })
  create(@Body() dto: CreateContractDto) {
    return this.contractsService.create(dto);
  }

  @Patch(':contractId')
  @ApiOperation({ summary: 'Actualizar datos generales o estado de un contrato' })
  @ApiParam({ name: 'contractId', description: 'UUID del contrato' })
  @ApiResponse({ status: 200, description: 'Contrato actualizado' })
  @ApiResponse({ status: 400, description: 'Datos inválidos' })
  @ApiResponse({ status: 404, description: 'Contrato no encontrado' })
  @ApiResponse({ status: 409, description: 'El contrato no admite cambios' })
  @ApiResponse({ status: 403, description: 'Se requiere rol administrativo' })
  update(
    @Param('contractId', new ParseUUIDPipe()) contractId: string,
    @Body() dto: UpdateContractDto,
  ) {
    return this.contractsService.update(contractId, dto);
  }

  @Post(':contractId/installments/:installmentId/payments')
  @ApiOperation({ summary: 'Registrar el pago único de una cuota' })
  @ApiParam({ name: 'contractId', description: 'UUID del contrato' })
  @ApiParam({ name: 'installmentId', description: 'UUID de la cuota' })
  @ApiResponse({ status: 201, description: 'Pago registrado; devuelve el contrato actualizado' })
  @ApiResponse({ status: 400, description: 'Datos del pago inválidos' })
  @ApiResponse({ status: 404, description: 'Contrato o cuota no encontrado' })
  @ApiResponse({ status: 409, description: 'La cuota ya está pagada o el contrato está cerrado' })
  @ApiResponse({ status: 403, description: 'Se requiere rol administrativo' })
  registerPayment(
    @Param('contractId', new ParseUUIDPipe()) contractId: string,
    @Param('installmentId', new ParseUUIDPipe()) installmentId: string,
    @Body() dto: RegisterPaymentDto,
  ) {
    return this.contractsService.registerPayment(contractId, installmentId, dto);
  }
}
