import { Controller } from '@nestjs/common';
import { SalesdriveService } from './salesdrive.service';

@Controller('salesdrive')
export class SalesdriveController {
  constructor(private readonly salesdriveService: SalesdriveService) {}
}
