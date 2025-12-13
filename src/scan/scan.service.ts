import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ReceiveScan } from './dto/ReceiveScanDTO';
import { InjectRepository } from '@nestjs/typeorm';
import { Scan } from './entities/scan.entity';
import { Repository } from 'typeorm';
import { SalesdriveService } from 'src/salesdrive/salesdrive.service';

@Injectable()
export class ScanService {
    constructor(
        @InjectRepository(Scan)
        private readonly scanRepository: Repository<Scan>,
        private readonly salesdriveService: SalesdriveService,
    ) { }

    async receiveScan(body: ReceiveScan) {
        try {
            const { ttn } = body;

            const existingScan = await this.scanRepository.findOne({ where: { ttn } });
            if (existingScan) throw new BadRequestException("TTN has already been scanned")

            const scan = this.scanRepository.create({ ttn });

            const order = await this.salesdriveService.findOrderByTTN(ttn);
            if (!order) throw new NotFoundException("Order was not found");

            await this.salesdriveService.updateOrderScanField(order.id, ttn); // or {...order, ttn}
            scan.status = "success";
            await this.scanRepository.save(scan);
            return scan;
        } catch (error) {
            throw error;
        }
    }
    async findOnePage(page: number, pageSize = 10) {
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
