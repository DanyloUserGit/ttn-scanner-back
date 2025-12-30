import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SalesdriveModule } from './salesdrive/salesdrive.module';
import { ScanModule } from './scan/scan.module';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.POSTGRES_HOST,
      port: parseInt(process.env.POSTGRES_PORT as string) || 5432,
      username: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DB,

      autoLoadEntities: true,
      synchronize: true,
    }), CacheModule.register({
      isGlobal: true,
      ttl: 24 * 3600,
    }), ScanModule, SalesdriveModule],
  controllers: [AppController],
  providers: [],
})
export class AppModule { }
