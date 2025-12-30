import { Module } from '@nestjs/common';
import { SalesdriveService } from './salesdrive.service';
import { SalesdriveController } from './salesdrive.controller';

@Module({
  
  controllers: [SalesdriveController],
  providers: [SalesdriveService],
  exports: [SalesdriveService]
})
export class SalesdriveModule {}
