import { IsNotEmpty, IsString } from "class-validator";

export class ReceiveScan {
    @IsString()
    @IsNotEmpty()
    ttn: string;
}