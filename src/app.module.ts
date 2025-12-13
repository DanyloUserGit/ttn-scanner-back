import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SalesdriveModule } from './salesdrive/salesdrive.module';
import { ScanModule } from './scan/scan.module';

@Module({
  imports: [TypeOrmModule.forRoot({
    type: 'postgres',
    host: process.env.POSTGRES_HOST,
    port: parseInt(process.env.POSTGRES_PORT as string) || 5432,
    username: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    database: process.env.POSTGRES_DB,

    autoLoadEntities: true,
    synchronize: true,
  }), ScanModule, SalesdriveModule],
  controllers: [],
  providers: [],
})
export class AppModule { }
