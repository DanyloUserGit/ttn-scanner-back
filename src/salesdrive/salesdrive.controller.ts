import { Controller, Get, Param } from '@nestjs/common';
import { SalesdriveService } from './salesdrive.service';

@Controller('salesdrive')
export class SalesdriveController {
  constructor(private readonly salesdriveService: SalesdriveService) { }
  @Get('orders')
  async getOrderList() {
    return this.salesdriveService.getOrderList();
  }
  @Get('ordersByTTN/:ttn')
  async findOrderByTTN(@Param('ttn') ttn: string) {
    return this.salesdriveService.findOrderByTTN(ttn);
  }
}
