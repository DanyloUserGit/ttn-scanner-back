import { Injectable } from "@nestjs/common";

@Injectable()
export class SalesDriveLimiter {
    private tokens = 10;
    private lastReset = Date.now();

    async acquire() {
        console.log('SalesDriveLimiter: acquiring token');
        while (true) {
            const now = Date.now();

            if (now - this.lastReset >= 60_000) {
                this.tokens = 10;
                this.lastReset = now;
            }

            if (this.tokens > 0) {
                this.tokens--;
                return;
            }

            await new Promise(r => setTimeout(r, 500));
        }
    }
}
