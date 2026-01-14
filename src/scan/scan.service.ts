import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ReceiveScan } from './dto/ReceiveScanDTO';
import { InjectRepository } from '@nestjs/typeorm';
import { Scan } from './entities/scan.entity';
import { Repository } from 'typeorm';
import { SalesdriveService } from 'src/salesdrive/salesdrive.service';
import { logger } from 'src/utils/logger';
import { SalesdriveFinderService } from 'src/salesdrive/salesdrive-finder.service';

@Injectable()
export class ScanService {
    constructor(
        @InjectRepository(Scan)
        private readonly scanRepository: Repository<Scan>,
        private readonly salesdriveService: SalesdriveService,
         private readonly salesdriveServiceFinder: SalesdriveFinderService,
    ) { }

    async receiveScan(body: ReceiveScan) {
        try {
            const { ttn } = body;

            const existingScan = await this.scanRepository.findOne({ where: { ttn } });
            if (existingScan) throw new BadRequestException("ТТН вже у системі")


            const order = await this.salesdriveServiceFinder.findOrderByTTN(ttn);
            if (!order) throw new NotFoundException("Заявку не знайдено");
            console.log(`orederId: ${order.id}`)
            const scan = this.scanRepository.create({ ttn });
            scan.orderId = order.id;
            logger.info('order', order);
            if (order.id) await this.salesdriveService.updateOrderScanField(order.id, true);
            scan.status = "success";
            await this.scanRepository.save(scan);
            return scan;
        } catch (error) {
            logger.error(error);
            throw error;
        }
    }
    async receiveScanPovernenna(body: ReceiveScan) {
        try {
            const { ttn } = body;

            const existingScan = await this.scanRepository.findOne({ where: { ttn, statusTTN: true } });
            if (existingScan) throw new BadRequestException("ТТН вже у системі")

            const scan = this.scanRepository.create({ ttn });

            const order = await this.salesdriveServiceFinder.findOrderByTTN(ttn);
            if (!order) throw new NotFoundException("Заявку не знайдено");
            console.log(`orederId: ${order.id}`)
            scan.orderId = order.id;
            logger.info('order', order);
            if(order.id) await this.salesdriveService.updateOrderPovernennaField(order.id, true);
            scan.status = "success";
            scan.statusTTN = true;
            await this.scanRepository.save(scan);
            return scan;
        } catch (error) {
            logger.error(error);
            throw error;
        }
    }
    async findOnePage(page: number, pageSize = 20) {
        const skip = (page - 1) * pageSize;

        const totalCount = await this.scanRepository.count();

        const data = await this.scanRepository.find({
            skip,
            take: pageSize,
            order: { createdAt: 'DESC' },
        });

        const totalPages = Math.ceil(totalCount / pageSize);

        return {
            data,
            page,
            pageSize,
            totalCount,
            totalPages,
        };
    }

    async findOne(ttn: string) {
        return await this.scanRepository.findOne({ where: { ttn } });
    }

    async search(value: string) {
        if (!value) return [];

        return this.scanRepository
            .createQueryBuilder('scan')
            .where('scan.ttn ILIKE :value', { value: `%${value}%` })
            .orWhere('scan.orderId ILIKE :value', { value: `%${value}%` })
            .orderBy('scan.createdAt', 'DESC')
            .limit(20)
            .getMany();
    }

}
