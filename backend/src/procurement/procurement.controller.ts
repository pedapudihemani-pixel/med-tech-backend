import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import { ProcurementService } from './procurement.service';

@ApiTags('Requirements & Quotations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class ProcurementController {
  constructor(private readonly procurementService: ProcurementService) {}

  @Post('requirements')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Publish new Hospital Requirement / RFQ' })
  createRequirement(@CurrentUser() user: User, @Body() body: any) {
    return this.procurementService.createRequirement(user, body);
  }

  @Get('requirements/my')
  @ApiOperation({ summary: 'List Hospital Buyer RFQs with status filter' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['all', 'active', 'quoted', 'finalized'],
  })
  getMyRequirements(
    @CurrentUser() user: User,
    @Query('status') status?: string,
  ) {
    return this.procurementService.getMyRequirements(user, status);
  }

  @Get('requirements/:id')
  @ApiOperation({ summary: 'Get single RFQ details' })
  getRequirementById(@CurrentUser() user: User, @Param('id') id: string) {
    return this.procurementService.getRequirementById(user, id);
  }

  @Get('requirements/:id/quotations')
  @ApiOperation({ summary: 'Compare all vendor quotations for an RFQ' })
  getRequirementQuotations(@Param('id') id: string) {
    return this.procurementService.getRequirementQuotations(id);
  }

  @Patch('requirements/:id/close')
  @ApiOperation({ summary: 'Close or cancel an open RFQ' })
  closeRequirement(@CurrentUser() user: User, @Param('id') id: string) {
    return this.procurementService.closeRequirement(user, id);
  }

  @Post('quotations')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Vendor submits a quotation/bid for an RFQ' })
  submitQuotation(@CurrentUser() user: User, @Body() body: any) {
    return this.procurementService.submitQuotation(user, body);
  }

  @Patch('quotations/:id')
  @ApiOperation({ summary: 'Vendor updates an existing quotation/bid' })
  updateQuotation(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.procurementService.updateQuotation(user, id, body);
  }

  @Get('quotations/:id')
  @ApiOperation({ summary: 'View full breakdown of a single quotation' })
  getQuotationById(@Param('id') id: string) {
    return this.procurementService.getQuotationById(id);
  }

  @Patch('quotations/:quoteId/accept')
  @ApiOperation({
    summary: 'Buyer accepts a quotation (finalizes RFQ & creates PO)',
  })
  acceptQuotation(
    @CurrentUser() user: User,
    @Param('quoteId') quoteId: string,
  ) {
    return this.procurementService.acceptQuotation(user, quoteId);
  }

  @Get('vendor/quotations/my')
  @ApiOperation({ summary: 'List all quotations submitted by the vendor' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['all', 'pending', 'accepted', 'rejected'],
  })
  getVendorQuotations(
    @CurrentUser() user: User,
    @Query('status') status?: string,
  ) {
    return this.procurementService.getVendorQuotations(user, status);
  }
}
