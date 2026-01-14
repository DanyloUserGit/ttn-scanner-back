import { Module } from '@nestjs/common';
import { SalesdriveService } from './salesdrive.service';
import { SalesdriveController } from './salesdrive.controller';
import { SalesdriveFinderService } from './salesdrive-finder.service';
import { SalesDriveLimiter } from './salesdrive-limiter.service';

@Module({
  
  controllers: [SalesdriveController],
  providers: [SalesdriveService, SalesDriveLimiter, SalesdriveFinderService],
  exports: [SalesdriveService, SalesdriveFinderService]
})
export class SalesdriveModule {}
