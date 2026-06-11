import { Controller, Get, Param, Post, Body, Query, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentRegistryService } from '../services/payment-registry.service';

@Controller('employees')
export class EmployeeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentRegistry: PaymentRegistryService,
  ) {}

  @Get()
  async getEmployees() {
    return this.prisma.employee.findMany({
      include: {
        hiringPlans: true,
        activeAssignments: {
          include: { task: true }
        }
      }
    });
  }

  @Get(':slug')
  async getEmployeeBySlug(@Param('slug') slug: string) {
    return this.prisma.employee.findUnique({
      where: { slug },
      include: {
        hiringPlans: true,
        actionLogs: { orderBy: { executedAt: 'desc' }, take: 10 }
      }
    });
  }

  @Post(':slug/config')
  async updateEmployeeConfig(
    @Param('slug') slug: string,
    @Body() body: { customAttributes?: string; systemPrompt?: string }
  ) {
    const { customAttributes, systemPrompt } = body;
    return this.prisma.employee.update({
      where: { slug },
      data: {
        ...(customAttributes !== undefined && { customAttributes }),
        ...(systemPrompt !== undefined && { systemPrompt })
      }
    });
  }

  @Get('tasks/all')
  async getTasks() {
    const tasks = await this.prisma.workTask.findMany({
      include: {
        features: true,
        decisions: true,
        deliverables: true
      },
      orderBy: { createdAt: 'desc' }
    });

    const taskIds = tasks.map(t => t.id);
    const actionLogs = await this.prisma.employeeActionLog.findMany({
      where: { taskId: { in: taskIds } },
      orderBy: { executedAt: 'asc' }
    });

    return tasks.map(task => ({
      ...task,
      actionLogs: actionLogs.filter(log => log.taskId === task.id)
    }));
  }

  /**
   * 提交支付 Hash 校验并解锁交付成果
   */
  @Post('deliverables/:id/unlock')
  async unlockDeliverable(
    @Param('id') deliverableId: string,
    @Body() body: { paymentMethod: string; txHash: string; fromAddress: string }
  ) {
    const { paymentMethod, txHash, fromAddress } = body;
    if (!paymentMethod || !txHash) {
      throw new BadRequestException('paymentMethod and txHash are required');
    }

    const deliverable = await this.prisma.deliverable.findUnique({
      where: { id: deliverableId },
      include: { task: true }
    });
    if (!deliverable) {
      throw new BadRequestException('Deliverable not found');
    }

    // 1. 查询对应的任务与所需的雇佣金额，模拟设定单件任务为 1 USDT
    const amountUsd = 1.0;

    // 2. 调用支付注册表服务进行链上或 Web2 验证
    const verification = await this.paymentRegistry.verify(paymentMethod, txHash, amountUsd);
    
    if (!verification.success) {
      throw new BadRequestException(`Payment verification failed: ${verification.errorMessage}`);
    }

    // 3. 校验通过，写入数据库解锁表并置 Deliverable 状态为公开
    const unlock = await this.prisma.paymentUnlock.create({
      data: {
        deliverableId,
        paymentMethod,
        txHash,
        fromAddress: fromAddress || verification.senderRef,
        amountPaid: verification.amountPaidUsd,
        status: 'VERIFIED'
      }
    });

    await this.prisma.deliverable.update({
      where: { id: deliverableId },
      data: { isEncrypted: false }
    });

    // 同时将相关的 task 标记为 COMPLETED 归档
    await this.prisma.workTask.update({
      where: { id: deliverable.taskId },
      data: { status: 'COMPLETED' }
    });

    // 将 assignment 标记为 COMPLETED
    const activeAssign = await this.prisma.taskAssignment.findFirst({
      where: { taskId: deliverable.taskId, status: 'IN_PROGRESS' }
    });
    if (activeAssign) {
      await this.prisma.taskAssignment.update({
        where: { id: activeAssign.id },
        data: { status: 'COMPLETED' }
      });
    }

    return {
      success: true,
      message: 'Deliverable unlocked successfully.',
      deliverable: {
        ...deliverable,
        isEncrypted: false,
        content: deliverable.content // 此时解密输出给前端
      },
      unlock
    };
  }
}
