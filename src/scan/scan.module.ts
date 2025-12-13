import { Module } from '@nestjs/common';
import { ScanService } from './scan.service';
import { ScanController } from './scan.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Scan } from './entities/scan.entity';
import { SalesdriveModule } from 'src/salesdrive/salesdrive.module';

@Module({
  imports: [TypeOrmModule.forFeature([Scan]), SalesdriveModule],
  providers: [ScanService],
  controllers: [ScanController]
})
export class ScanModule { }
