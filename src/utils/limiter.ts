import { delay } from ".";

class SalesDriveLimiter {
    private tokens = 10;
    private lastRefill = Date.now();

    async acquire() {
        while (true) {
            this.refill();

            if (this.tokens > 0) {
                this.tokens--;
                return;
            }

            await delay(500);
        }
    }

    private refill() {
        const now = Date.now();
        if (now - this.lastRefill >= 60_000) {
            this.tokens = 10;
            this.lastRefill = now;
        }
    }
}

export const salesDriveLimiter = new SalesDriveLimiter();
