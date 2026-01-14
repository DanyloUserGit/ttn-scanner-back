
import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import axios from 'axios';
import { delay } from 'src/utils';
import { cacheGet, cacheSet } from 'src/utils/file-cache';
import { salesDriveLimiter } from 'src/utils/limiter';
import { logger } from 'src/utils/logger';

@Injectable()
export class SalesdriveService {

    // @Cron('05 00 * * *')
    // async handleWarmup() {
    //     console.log('CRON WORKS', new Date().toISOString());
    //     await this.warmOrdersCache();
    // }

    private getCacheKey(fromDateStr: string, page: number): string {
        return `salesdrive:orders:${fromDateStr}:page:${page}:limit:100`;
    }

    private getPaginationCacheKey(fromDateStr: string): string {
        return `salesdrive:pagination:${fromDateStr}`;
    }

    private getTtl(fromDateStr: string): number {
        const fromDate = new Date(fromDateStr);
        const diffDays =
            (Date.now() - fromDate.getTime()) / (1000 * 60 * 60 * 24);

        if (diffDays <= 1) return 60 * 5;        // сьогодні
        if (diffDays <= 3) return 60 * 30;
        if (diffDays <= 7) return 60 * 60 * 6;
        return 60 * 60 * 24;                     // старі
    }
    async warmOrdersCache() {
        const now = new Date();

        const fromDate = new Date(now);
        fromDate.setDate(fromDate.getDate() - 14);
        fromDate.setHours(0, 0, 0, 0);

        const pad = (n: number) => n.toString().padStart(2, '0');

        const fromDateStr =
            `${fromDate.getFullYear()}-` +
            `${pad(fromDate.getMonth() + 1)}-` +
            `${pad(fromDate.getDate())} 00:00:00`;

        const encodedFromDate = encodeURIComponent(fromDateStr);
        const dateKey = fromDateStr.slice(0, 10);

        logger.info(`[CRON] Warming cache from ${fromDateStr}`);

        // -------- PAGE 1 --------
        const page1Key = this.getCacheKey(fromDateStr, 1);
        const paginationKey = this.getPaginationCacheKey(fromDateStr);

        const response = await axios.get(
            `${process.env.BASE_URL}/order/list/?page=1&limit=100&filter[orderTime][from]=${encodedFromDate}`,
            { headers: { 'X-Api-Key': process.env.SALESDRIVE_API_KEY } },
        );

        const { data, pagination } = response.data;
        const ttl = this.getTtl(fromDateStr);

        await cacheSet(dateKey, page1Key, data, ttl);
        await cacheSet(dateKey, paginationKey, pagination, ttl);

        logger.info(`[CRON] Page 1 cached`);

        // -------- OTHER PAGES --------
        for (let p = 2; p <= pagination.pageCount; p++) {
            await delay(6700);

            const pageKey = this.getCacheKey(fromDateStr, p);

            const res = await axios.get(
                `${process.env.BASE_URL}/order/list/?page=${p}&limit=100&filter[orderTime][from]=${encodedFromDate}`,
                { headers: { 'X-Api-Key': process.env.SALESDRIVE_API_KEY } },
            );

            await cacheSet(dateKey, pageKey, res.data.data, ttl);
            logger.info(`[CRON] Page ${p} cached`);
        }

        logger.info(`[CRON] Cache warming completed`);
    }

    private hasTTN(order: any, ttn: string): boolean {
        const list = order.ord_delivery_data;
        if (!list) return false;

        for (let i = 0; i < list.length; i++) {
            if (list[i].trackingNumber === ttn) return true;
        }
        return false;
    }

    async findOrderByTTN(ttn: string) {
        if (!ttn?.trim()) return null;

        const now = new Date();

        // ===== dates =====
        const fromDate = new Date(now);
        fromDate.setDate(fromDate.getDate() - 14);
        fromDate.setHours(0, 0, 0, 0);

        const pad = (n: number) => n.toString().padStart(2, '0');

        const fromDateStr =
            `${fromDate.getFullYear()}-` +
            `${pad(fromDate.getMonth() + 1)}-` +
            `${pad(fromDate.getDate())} 00:00:00`;

        const encodedFromDate = encodeURIComponent(fromDateStr);
        const dateKey = fromDateStr.slice(0, 10);

        // ===== TODAY =====
        const today = new Date(now);
        today.setHours(0, 0, 0, 0);

        const fromDateStrToday =
            `${today.getFullYear()}-` +
            `${pad(today.getMonth() + 1)}-` +
            `${pad(today.getDate())} 00:00:00`;

        const encodedFromDateToday = encodeURIComponent(fromDateStrToday);

        // ===== CACHE KEYS =====
        const page1CacheKey = this.getCacheKey(fromDateStr, 1);
        const paginationCacheKey = this.getPaginationCacheKey(fromDateStr);

        // =====================================================
        // 1️⃣ API — PAGE 1 (TODAY)
        // =====================================================
        await salesDriveLimiter.acquire();
        const page1Response = await axios.get(
            `${process.env.BASE_URL}/order/list/?page=1&limit=100&filter[orderTime][from]=${encodedFromDateToday}`,
            { headers: { 'X-Api-Key': process.env.SALESDRIVE_API_KEY } },
        );

        const page1 = page1Response.data.data;
        const pagination = page1Response.data.pagination;

        for (const order of page1) {
            if (this.hasTTN(order, ttn)) {
                return order;
            }
        }

        // cache fresh page 1
        const ttl = this.getTtl(fromDateStr);
        await cacheSet(dateKey, page1CacheKey, page1, ttl);

        // =====================================================
        // 2️⃣ CACHE — OTHER PAGES
        // =====================================================
        const cachedPagination =
            (await cacheGet<any>(dateKey, paginationCacheKey)) || pagination;

        if (!cachedPagination || cachedPagination.pageCount <= 1) {
            return null;
        }

        for (let p = 2; p <= cachedPagination.pageCount; p++) {
            const cacheKey = this.getCacheKey(fromDateStr, p);
            const cachedPage = await cacheGet<any[]>(dateKey, cacheKey);

            logger.info(`[TTN SEARCH] cache hit page ${p}`);

            if (cachedPage) {
                for (const order of cachedPage) {
                    if (this.hasTTN(order, ttn)) {
                        return order;
                    }
                }
            }
        }

        // =====================================================
        // 3️⃣ API — REFRESH CACHE (RATE LIMITED)
        // =====================================================
        for (let p = 2; p <= 4; p++) {
            await delay(2225); 

            try {
                await salesDriveLimiter.acquire();
                const res = await axios.get(
                    `${process.env.BASE_URL}/order/list/?page=${p}&limit=100&filter[orderTime][from]=${encodedFromDate}`,
                    { headers: { 'X-Api-Key': process.env.SALESDRIVE_API_KEY } },
                );

                const pageData = res.data.data;
                logger.info(`[TTN SEARCH] Fetched page ${p} from API`);
                // 🔥 ОНОВЛЮЄМО кеш завжди
                const cacheKey = this.getCacheKey(fromDateStr, p);
                await cacheSet(dateKey, cacheKey, pageData, ttl);

                // 🔍 одразу шукаємо ТТН
                for (const order of pageData) {
                    if (this.hasTTN(order, ttn)) {
                        return order;
                    }
                }
            } catch (e: any) {
                if (e.response?.status === 400) {
                    break;
                }
                throw e;
            }
        }

        const order = {id: null};
        return order;
    }

    async updateOrderScanField(orderId: string, value: boolean) {
        try {
            console.log("update")
            const res = await axios.post(
                'https://stard.salesdrive.me/api/order/update/',
                {
                    id: orderId,
                    data: {
                        skan: value ? 1 : 0
                    }
                },
                {

                    headers: {
                        'X-Api-Key': process.env.SALESDRIVE_API_KEY!,
                        'Content-Type': 'application/json',
                    },
                },
            );
            logger.info(res)
        } catch (error: any) {
            logger.error(error?.response?.data || error);
            throw error;
        }
    }
    async updateOrderPovernennaField(orderId: string, value: boolean) {
        try {
            console.log("update")
            const res = await axios.post(
                'https://stard.salesdrive.me/api/order/update/',
                {
                    id: orderId,
                    data: {
                        povernenna: value ? 1 : 0
                    }
                },
                {

                    headers: {
                        'X-Api-Key': process.env.SALESDRIVE_API_KEY!,
                        'Content-Type': 'application/json',
                    },
                },
            );
            logger.info(res)
        } catch (error: any) {
            logger.error(error?.response?.data || error);
            throw error;
        }
    }
    async getOrderList() {
        try {
            const now = new Date();
            const fromDateToday = new Date(now);
            fromDateToday.setDate(fromDateToday.getDate());
            fromDateToday.setHours(0, 0, 0, 0);

            const padToday = (n: number) => n.toString().padStart(2, '0');

            const fromDateStrToday =
                `${fromDateToday.getFullYear()}-` +
                `${padToday(fromDateToday.getMonth() + 1)}-` +
                `${padToday(fromDateToday.getDate())} 00:00:00`;

            const encodedFromDateToday = encodeURIComponent(fromDateStrToday);
            const orders = await axios.get(
                `${process.env.BASE_URL}/order/list/?page=1&limit=100&filter[orderTime][from]=${encodedFromDateToday}`,
                {
                    headers: {
                        'X-Api-Key': process.env.SALESDRIVE_API_KEY,
                    },
                },
            );
            return orders.data;
        } catch (error) {
            logger.error(error);
            throw error;
        }
    }
}
