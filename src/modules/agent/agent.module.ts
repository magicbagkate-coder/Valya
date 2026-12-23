import { Module } from '@nestjs/common';

import { MemoryModule } from '@/modules/memory';
import { OnecModule } from '@/modules/onec';
import { SheetModule } from '@/modules/sheet';
import { AgentService } from './agent.service';
import { FileRun } from './fileRun';
import { OnecChecker } from './onecChecker';
import { OnecRun } from './onecRun';
import { TableWriter } from './tableWriter';

@Module({ imports: [SheetModule, MemoryModule, OnecModule], providers: [AgentService, FileRun, OnecChecker, OnecRun, TableWriter], exports: [AgentService] })
export class AgentModule {}
