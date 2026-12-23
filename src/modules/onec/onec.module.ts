import { Module } from '@nestjs/common';

import { OnecService } from './onec.service';

@Module({ providers: [OnecService], exports: [OnecService] })
export class OnecModule {}
