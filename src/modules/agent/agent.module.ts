import { Module } from '@nestjs/common';

import { MemoryModule } from '@/modules/memory';
import { OnecModule } from '@/modules/onec';
import { SheetModule } from '@/modules/sheet';
import { AgentService } from './agent.service';
import { OnecChecker } from './onecChecker';

@Module({ imports: [SheetModule, MemoryModule, OnecModule], providers: [AgentService, OnecChecker], exports: [AgentService] })
export class AgentModule {}
