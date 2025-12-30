import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ScanService } from './scan.service';
import { ReceiveScan } from './dto/ReceiveScanDTO';

@Controller('scan')
export class ScanController {
    constructor(private readonly scanService: ScanService) { }

    @Get('search')
    search(@Query('query') query: string) {
        return this.scanService.search(query);
    }
    @Get('page/:page')
    async findOnePage(@Param('page') page: number) {
        return await this.scanService.findOnePage(page);
    }

    @Get(':ttn')
    async getScan(@Param('ttn') ttn: string) {
        return await this.scanService.findOne(ttn);
    }
    @Post("povernenna")
    async receiveScanPovernenna(@Body() body: ReceiveScan) {
        return await this.scanService.receiveScanPovernenna(body)
    }
    @Post()
    async receiveScan(@Body() body: ReceiveScan) {
        return await this.scanService.receiveScan(body)
    }
}
