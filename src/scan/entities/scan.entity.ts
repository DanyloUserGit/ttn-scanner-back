import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';
import type { ScanStatus } from './../../types/index'

@Entity('scans')
export class Scan {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ unique: true })
    ttn: string;

    @Column({ unique: true, nullable: true })
    orderId: string;

    @Column({ default: 'pending' })
    status: ScanStatus;

    @Column({ default: false })
    statusTTN: boolean;

    @CreateDateColumn()
    createdAt: Date;
}
