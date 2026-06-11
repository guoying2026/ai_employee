import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from './llm.service';
import { IndustryType, ActionDirection } from '@prisma/client';

@Injectable()
export class EmployeeEngineService {
  private readonly logger = new Logger(EmployeeEngineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llmService: LlmService,
  ) {}

  /**
   * 1. 模拟摄入新任务（供 Pipeline 跑通流程）
   */
  async ingestMockTasks() {
    this.logger.log('Starting Ingestion of mock tasks...');
    const mockTasks = [
      {
        externalKey: 'pms_order_hotel_99',
        industry: IndustryType.HOTEL_HOSPITALITY,
        sourceKind: 'PMS_API',
        slug: 'hotel-early-checkin-inquiry',
        title: '住客预订咨询：客人申请提前至中午12点入住',
        description: '订单号: #9901, 住客: 郭先生。客人发来私信询问：“你好，我们航班上午10点降落，能安排12点办理入住吗？我的太太有些晕机，需要休息。”',
        priority: 'HIGH',
      },
      {
        externalKey: 'mes_alarm_factory_45',
        industry: IndustryType.MANUFACTURING,
        sourceKind: 'IOT_SENSOR',
        slug: 'factory-spare-part-critical-alert',
        title: '设备报警：1号机械臂气阀水位处于 12% 警戒水位',
        description: '设备代码: ARM-01-VALVE. 监测数据：连续三次读取水位值为 12%（低于 15% 阈值）。需要协调采购备件或联系维修保养。',
        priority: 'URGENT',
      },
      {
        externalKey: 'elderly_care_request_31',
        industry: IndustryType.ELDERLY_CARE,
        sourceKind: 'IMAP_EMAIL',
        slug: 'care-shift-request',
        title: '调班工单：护工张阿姨申请下周二请假调班',
        description: '发送者: 张阿姨。申请详情：“下周二我需要回老家办点急事，想请假一天。下周二的值班能不能调配给其他人代班？”',
        priority: 'NORMAL',
      }
    ];

    let ingestedCount = 0;
    for (const t of mockTasks) {
      const exists = await this.prisma.workTask.findUnique({ where: { externalKey: t.externalKey } });
      if (!exists) {
        await this.prisma.workTask.create({ data: t });
        ingestedCount++;
      }
    }

    return { ingestedCount };
  }

  /**
   * 2. 提取任务特征信号 (TaskFeature)
   */
  async analyzeTaskFeatures(taskId: string) {
    const task = await this.prisma.workTask.findUnique({
      where: { id: taskId },
      include: { features: true },
    });
    if (!task) throw new Error(`Task ${taskId} not found`);

    this.logger.log(`Analyzing features for task: ${task.title}`);

    // 清理旧特征
    await this.prisma.taskFeature.deleteMany({ where: { taskId } });

    let urgency = 0.5;
    let frustration = 0.0; // 民宿业客户焦虑度
    let deviceCriticality = 0.0; // 制造业严重度
    let rationale = '默认计算：基于任务优先级分配基础分数。';

    if (task.priority === 'URGENT') urgency = 0.95;
    else if (task.priority === 'HIGH') urgency = 0.75;
    else if (task.priority === 'LOW') urgency = 0.25;

    if (this.llmService.isConfigured()) {
      const prompt = `你是一个精准的特征分析提取程序。请针对以下任务详情进行特征抽取。
任务标题: ${task.title}
任务描述: ${task.description}
行业领域: ${task.industry}

请给出以下三个指标的标准化分值 (0.0 到 1.0 之间)：
1. urgency_score: 紧急度系数。
2. customer_anxiety: 客户焦虑度/语气严重度（主要针对长照和民宿业客户反馈）。
3. device_criticality: 设备或系统致命度（主要针对制造业传感器报警）。

输出格式必须严格为以下 JSON，不要用 code 块包裹：
{
  "urgency_score": 0.xx,
  "customer_anxiety": 0.xx,
  "device_criticality": 0.xx,
  "rationale": "简短的一句分析理由"
}`;
      const resultStr = await this.llmService.generateMarkdown({
        temperature: 0.1,
        messages: [{ role: 'user', content: prompt }]
      });

      try {
        const parsed = JSON.parse(resultStr || '{}');
        urgency = parsed.urgency_score ?? urgency;
        frustration = parsed.customer_anxiety ?? frustration;
        deviceCriticality = parsed.device_criticality ?? deviceCriticality;
        rationale = parsed.rationale ?? rationale;
      } catch (err) {
        this.logger.error('Failed to parse LLM features JSON. Using default heuristic.', err);
      }
    } else {
      // 降级启发式逻辑
      if (task.industry === IndustryType.HOTEL_HOSPITALITY) {
        frustration = task.description?.includes('晕机') || task.description?.includes('急') ? 0.8 : 0.2;
        rationale = '启发式分析：根据住客咨询中的字眼提取焦虑度。';
      } else if (task.industry === IndustryType.MANUFACTURING) {
        deviceCriticality = task.description?.includes('警戒') ? 0.9 : 0.3;
        rationale = '启发式分析：根据传感器数值低于阈值提取致命度。';
      }
    }

    const featureRows = [
      { taskId, name: 'urgency_score', value: urgency, rationale },
      { taskId, name: 'customer_anxiety', value: frustration, rationale },
      { taskId, name: 'device_criticality', value: deviceCriticality, rationale }
    ];

    await this.prisma.taskFeature.createMany({ data: featureRows });
    return featureRows;
  }

  /**
   * 3. 员工独立竞标决策 (EmployeeDecision)
   */
  async runEmployeeBidding(taskId: string) {
    const task = await this.prisma.workTask.findUnique({
      where: { id: taskId },
      include: { features: true },
    });
    if (!task) throw new Error(`Task ${taskId} not found`);

    const employees = await this.prisma.employee.findMany();
    const todayKey = new Date().toISOString().split('T')[0];
    const decisions = [];

    for (const emp of employees) {
      let confidence = 0.0;
      let action: ActionDirection = ActionDirection.DRAFT_RESPONSE;
      let reasoning = '';

      // 行业匹配过滤：AI 员工只对与其专业相符的工单产生竞标值
      if (emp.industry !== task.industry) {
        confidence = -0.5; // 行业不匹配，产生负置信度，直接忽略该员工
        reasoning = `该岗位是 ${emp.industry}，不匹配当前任务的 ${task.industry} 行业。`;
      } else {
        const urgencyFeature = task.features.find(f => f.name === 'urgency_score')?.value ?? 0.5;
        const anxietyFeature = task.features.find(f => f.name === 'customer_anxiety')?.value ?? 0.0;
        const deviceFeature = task.features.find(f => f.name === 'device_criticality')?.value ?? 0.0;

        if (this.llmService.isConfigured()) {
          const prompt = `你正在模拟 AI 员工竞标处理工单决策。
员工人设：${emp.name} (岗位: ${emp.role})
员工工作守则：${emp.systemPrompt}
可定制属性: ${emp.customAttributes}

待评估工单:
标题: ${task.title}
描述: ${task.description}
任务提取特征:
- 紧急度: ${urgencyFeature}
- 客户焦虑度: ${anxietyFeature}
- 系统致命度: ${deviceFeature}

请根据你的岗位职责和属性，决定是否应该介入并给出一个动作方向。
可选动作方向 (direction)：
- AUTO_RESOLVE: 你高度自信能完美闭环自动处理（例如：符合预设规则且置信度极高）。
- DRAFT_RESPONSE: 你有信心撰写答复，但出于安全机制（Conservative 偏好或大额超限）需要主管确认。
- ESCALATE_TO_HUMAN: 涉及核心敏感问题，你无法自行处理，申请升级给人类。
- IGNORE: 垃圾或重复内容。

输出格式必须严格为以下 JSON，不要用 code 块包裹：
{
  "direction": "AUTO_RESOLVE" | "DRAFT_RESPONSE" | "ESCALATE_TO_HUMAN" | "IGNORE",
  "confidenceScore": 0.xx,
  "suggestedPriority": 0.xx,
  "rationale": "一句简短的评估原因"
}`;
          const resultStr = await this.llmService.generateMarkdown({
            temperature: 0.1,
            messages: [{ role: 'user', content: prompt }]
          });

          try {
            const parsed = JSON.parse(resultStr || '{}');
            action = parsed.direction ?? action;
            confidence = parsed.confidenceScore ?? confidence;
            reasoning = parsed.rationale ?? reasoning;
          } catch (err) {
            this.logger.error('Failed to parse LLM bidding decision.', err);
          }
        } else {
          // 降级启发式逻辑
          confidence = 0.85;
          reasoning = `启发式竞标：作为 ${emp.name} 匹配 ${task.industry} 业务类型，自动介入。`;
          action = emp.riskProfile === 'Conservative' ? ActionDirection.DRAFT_RESPONSE : ActionDirection.AUTO_RESOLVE;
        }
      }

      const decision = await this.prisma.employeeDecision.upsert({
        where: {
          employeeId_taskId_dateKey: {
            employeeId: emp.id,
            taskId: task.id,
            dateKey: todayKey,
          }
        },
        create: {
          employeeId: emp.id,
          taskId: task.id,
          dateKey: todayKey,
          direction: action,
          confidenceScore: confidence,
          suggestedWeight: confidence > 0 ? confidence : 0,
          rationale: reasoning,
        },
        update: {
          direction: action,
          confidenceScore: confidence,
          suggestedWeight: confidence > 0 ? confidence : 0,
          rationale: reasoning,
        }
      });

      decisions.push(decision);
    }

    return decisions;
  }

  /**
   * 4. 任务分配与调度队列 (Queue Balancer)
   */
  async dispatchTasks() {
    this.logger.log('Running Task Dispatcher / Queue Balancer...');
    const pendingTasks = await this.prisma.workTask.findMany({
      where: { status: 'PENDING' },
      include: { decisions: true }
    });

    const todayKey = new Date().toISOString().split('T')[0];
    let dispatchedCount = 0;

    for (const task of pendingTasks) {
      // 选出该任务下竞标分数最高（且必须大于0.1）的员工
      const sortedDecisions = task.decisions
        .filter(d => d.dateKey === todayKey && d.confidenceScore > 0.1)
        .sort((a, b) => b.confidenceScore - a.confidenceScore);

      if (!sortedDecisions.length) {
        this.logger.warn(`No suitable employee bid for task: ${task.title}. Escolating...`);
        await this.prisma.workTask.update({
          where: { id: task.id },
          data: { status: 'FAILED' } // 无人应答
        });
        continue;
      }

      const bestBid = sortedDecisions[0];
      const employee = await this.prisma.employee.findUnique({
        where: { id: bestBid.employeeId },
        include: { activeAssignments: { where: { status: 'IN_PROGRESS' } } }
      });

      if (!employee) continue;

      // 检查员工当前队列是否已满
      if (employee.activeAssignments.length >= employee.maxQueueCapacity) {
        this.logger.warn(`Employee ${employee.name} queue is full. Delaying assignment...`);
        continue;
      }

      // 指派任务
      await this.prisma.taskAssignment.create({
        data: {
          employeeId: employee.id,
          taskId: task.id,
          priorityScore: bestBid.suggestedWeight,
          status: 'IN_PROGRESS',
          note: `分配决定：由竞标最高者（置信度: ${bestBid.confidenceScore}）处理。`
        }
      });

      await this.prisma.workTask.update({
        where: { id: task.id },
        data: { status: 'EXECUTING' }
      });

      dispatchedCount++;
    }

    return { dispatchedCount };
  }

  /**
   * 5. AI 执行并生成交付物 (Executor & Tools runner)
   */
  async executeAssignments() {
    this.logger.log('Starting Execution of active assignments...');
    const activeAssignments = await this.prisma.taskAssignment.findMany({
      where: { status: 'IN_PROGRESS' },
      include: {
        task: { include: { features: true, decisions: true } },
        employee: true
      }
    });

    let completedCount = 0;

    for (const assign of activeAssignments) {
      const { task, employee } = assign;
      const todayKey = new Date().toISOString().split('T')[0];
      const decision = task.decisions.find(d => d.employeeId === employee.id && d.dateKey === todayKey);

      this.logger.log(`Executing task "${task.title}" via Employee "${employee.name}"`);

      let finalContent = '';
      let actionResult = 'MOCKED';

      if (this.llmService.isConfigured()) {
        const prompt = `你必须完全履行以下工作职责。
岗位角色: ${employee.name} (人设: ${employee.role})
核心指令与限制: ${employee.systemPrompt}
定制参数: ${employee.customAttributes}
已授权 API 工具: ${employee.authorizedTools}

待完成任务:
标题: ${task.title}
工单详情: ${task.description}
你对此任务的初步判断为: ${decision?.rationale ?? ''}

请你输出履行职责的具体行为成果。
如果你必须调用 API 工具（例如：发送邮件 send_email），请在最开头用格式写出你想调用的工具及其 JSON 参数，例如：
[TOOL_CALL: send_email]
{
  "to": "guest@example.com",
  "subject": "关于提前入住",
  "body": "邮件内容..."
}
[TOOL_CALL_END]

随后，请输出交付物正文（如提供给客户的最终回复草稿、或是设备应急工单的文字步骤说明）。

你的输出正文：`;
        
        const output = await this.llmService.generateMarkdown({
          temperature: 0.3,
          messages: [{ role: 'user', content: prompt }]
        });
        
        finalContent = output || '';

        // 简易工具提取逻辑
        if (finalContent.includes('[TOOL_CALL:')) {
          const match = finalContent.match(/\[TOOL_CALL:\s*(\w+)\s*\]([\s\S]*?)\[TOOL_CALL_END\]/);
          if (match) {
            const toolName = match[1];
            const paramsStr = match[2].trim();
            this.logger.log(`AI employee requested tool execution: ${toolName} with params ${paramsStr}`);
            
            // 写入工具执行审计日志
            await this.prisma.employeeActionLog.create({
              data: {
                employeeId: employee.id,
                taskId: task.id,
                toolName,
                inputParams: paramsStr,
                outputResult: JSON.stringify({ success: true, message: 'Tool executed successfully via Sandbox.' }),
                status: 'SUCCESS'
              }
            });
            actionResult = 'SUCCESS';
          }
        }
      } else {
        // 降级文本
        finalContent = `【自动生成回复草案】\n您好，关于您提交的工单“${task.title}”，我们已收到。由于当前运行在 Mock 模式，我们模拟为该工单起草了回复。祝您工作顺利！`;
      }

      const isEncrypted = employee.riskProfile === 'Conservative';

      // 创建交付成果
      await this.prisma.deliverable.create({
        data: {
          taskId: task.id,
          title: `AI员工成果 - ${employee.name}`,
          summary: `AI处理结果：${decision?.direction ?? '自动完成'}`,
          content: finalContent,
          isEncrypted,
          generatedBy: this.llmService.getProviderName()
        }
      });

      // 更新指派及任务状态
      await this.prisma.taskAssignment.update({
        where: { id: assign.id },
        data: {
          status: isEncrypted ? 'IN_PROGRESS' : 'COMPLETED',
          note: isEncrypted ? '交付物已生成，处于加密状态，等待企业主确认/支付解锁。' : '交付物生成并自动发送成功。'
        }
      });

      await this.prisma.workTask.update({
        where: { id: task.id },
        data: { status: isEncrypted ? 'EXECUTING' : 'COMPLETED' }
      });

      completedCount++;
    }

    return { completedCount };
  }
}
