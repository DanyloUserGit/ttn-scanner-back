import { Injectable } from '@nestjs/common';

@Injectable()
export class SalesdriveService {
    async findOrderByTTN(ttn: string) {
        return { id: "123", ttn: "204515", customFields: {} };
    }
    async updateOrderScanField(orderId: string, value: string | boolean) { }
}
