import { Module } from '@nestjs/common';

import { AdsSheetService } from './adsSheet.service';
import { SheetService } from './sheet.service';

@Module({ providers: [SheetService, AdsSheetService], exports: [SheetService, AdsSheetService] })
export class SheetModule {}
