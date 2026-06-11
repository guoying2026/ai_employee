import { Controller, Post, Body } from '@nestjs/common';
import { EmployeeEngineService } from '../services/employee-engine.service';
import { PrismaService } from '../prisma/prisma.service';

@Controller('internal')
export class InternalController {
  constructor(
    private readonly employeeEngine: EmployeeEngineService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('ingest')
  async ingestMockTasks() {
    return this.employeeEngine.ingestMockTasks();
  }

  @Post('signals/analyze')
  async analyzeSignals() {
    const tasks = await this.prisma.workTask.findMany({
      where: { status: { in: ['PENDING', 'ANALYZING'] } },
    });

    const results = [];
    for (const task of tasks) {
      const features = await this.employeeEngine.analyzeTaskFeatures(task.id);
      results.push({ taskId: task.id, features: features.length });
    }

    return { analyzedTasks: results.length, details: results };
  }

  @Post('employees/bid')
  async runEmployeeBidding() {
    const tasks = await this.prisma.workTask.findMany({
      where: { status: { in: ['PENDING', 'ANALYZING', 'EXECUTING'] } },
    });

    let decisionsCount = 0;
    for (const task of tasks) {
      const decisions = await this.employeeEngine.runEmployeeBidding(task.id);
      decisionsCount += decisions.length;
    }

    return { tasksProcessed: tasks.length, totalBids: decisionsCount };
  }

  @Post('queue/dispatch')
  async dispatchTasks() {
    return this.employeeEngine.dispatchTasks();
  }

  @Post('execution/run')
  async executeAssignments() {
    return this.employeeEngine.executeAssignments();
  }

  /**
   * 触发一键 Pipeline 闭环，完成全套工作流程
   */
  @Post('pipeline')
  async runFullPipeline() {
    const ingest = await this.ingestMockTasks();
    const signals = await this.analyzeSignals();
    const bidding = await this.runEmployeeBidding();
    const dispatch = await this.dispatchTasks();
    const execution = await this.executeAssignments();

    return {
      ingest,
      signals,
      bidding,
      dispatch,
      execution,
      timestamp: new Date().toISOString()
    };
  }
}
