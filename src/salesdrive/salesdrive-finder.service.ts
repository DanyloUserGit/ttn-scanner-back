import { Injectable } from "@nestjs/common";
import { SalesDriveLimiter } from "./salesdrive-limiter.service";
import { Cron } from "@nestjs/schedule";
import axios from "axios";
import { cacheGet, cacheSet } from "src/utils/file-cache";

@Injectable()
export class SalesdriveFinderService {
    constructor(private readonly limiter: SalesDriveLimiter) { }

    private warmed = false;

    // ===== helpers =====

    private pad = (n: number) => n.toString().padStart(2, '0');

    private getCacheKey(fromDateStr: string, page: number): string {
        return `salesdrive:orders:${fromDateStr}:page:${page}:limit:100`;
    }

    private getPaginationCacheKey(fromDateStr: string): string {
        return `salesdrive:pagination:${fromDateStr}`;
    }

    private getFromDate() {
        const d = new Date();
        d.setDate(d.getDate() - 14);
        d.setHours(0, 0, 0, 0);

        const fromDateStr =
            `${d.getFullYear()}-${this.pad(d.getMonth() + 1)}-${this.pad(d.getDate())} 00:00:00`;

        return {
            fromDateStr,
            encoded: encodeURIComponent(fromDateStr),
            dateKey: fromDateStr.slice(0, 10),
        };
    }

    private pageKey(from: string, p: number) {
        return `salesdrive_orders_${from.replaceAll(' ', '_').replaceAll(':', '_')}_page_${p}_limit_100`;
    }

    private paginationKey(from: string) {
        return `salesdrive_pagination_${from.replaceAll(' ', '_').replaceAll(':', '_')}`;
    }

    private getTtl(fromDateStr: string): number {
        const diff =
            (Date.now() - new Date(fromDateStr).getTime()) / 86400000;

        if (diff <= 1) return 300;
        if (diff <= 3) return 1800;
        if (diff <= 7) return 21600;
        return 86400;
    }

    private hasTTN(order: any, ttn: string): boolean {
        return order?.ord_delivery_data?.some(
            (d: any) => d.trackingNumber === ttn,
        );
    }

    // =====================================================
    // 🔥 CRON — ЄДИНЕ МІСЦЕ, ДЕ Є API
    // =====================================================

    @Cron('*/3 * * * *') // кожні 2 хв
    async warmCache() {
        if (this.warmed) return;
        this.warmed = true;
        try {
            console.log('SalesdriveFinderService: warmCache started');
            const { fromDateStr, encoded, dateKey } = this.getFromDate();
            const ttl = this.getTtl(fromDateStr);

            // ----- page 1 -----
            await new Promise(r => setTimeout(r, 6500));
            await this.limiter.acquire();
            console.log('SalesdriveFinderService: warming page 1');
            const res = await axios.get(
                `${process.env.BASE_URL}/order/list/?page=1&limit=100&filter[orderTime][from]=${encoded}`,
                { headers: { 'X-Api-Key': process.env.SALESDRIVE_API_KEY } },
            );

            const { data, pagination } = res.data;

            const page1Key = this.getCacheKey(fromDateStr, 1);
            const paginationKey = this.getPaginationCacheKey(fromDateStr);

            await cacheSet(dateKey, page1Key, data, ttl);
            await cacheSet(dateKey, paginationKey, pagination, ttl);

            // ----- other pages -----
            for (let p = 2; p <= pagination.pageCount; p++) {
                console.log(`SalesdriveFinderService: warming page ${p}`);
                await new Promise(r => setTimeout(r, 6500));
                await this.limiter.acquire();

                const pageKey = this.getCacheKey(fromDateStr, p);

                const r = await axios.get(
                    `${process.env.BASE_URL}/order/list/?page=${p}&limit=100&filter[orderTime][from]=${encoded}`,
                    { headers: { 'X-Api-Key': process.env.SALESDRIVE_API_KEY } },
                );
                await cacheSet(
                    dateKey,
                    pageKey,
                    r.data.data,
                    ttl,
                );
            }
            this.warmed = false;
        } catch (error) {
            console.error('SalesdriveFinderService: warmCache error', error);
            this.warmed = false;
        } finally {
            console.log('SalesdriveFinderService: warmCache finished');
            this.warmed = false;
        }
    }

    // =====================================================
    // 🔍 FIND — ТІЛЬКИ КЕШ
    // =====================================================

    async findOrderByTTN(ttn: string) {
        if (!ttn?.trim()) return null;

        const { fromDateStr, dateKey } = this.getFromDate();
        const pagination = await cacheGet<any>(
            dateKey,
            this.paginationKey(fromDateStr),
        );
        console.log(this.paginationKey(fromDateStr))
        if (!pagination) return { id: null };

        for (let p = 1; p <= pagination.pageCount; p++) {
            const page = await cacheGet<any[]>(
                dateKey,
                this.pageKey(fromDateStr, p),
            );

            if (!page) continue;

            for (const order of page) {
                if (this.hasTTN(order, ttn)) {
                    return order;
                }
            }
        }

        return { id: null };
    }
}
