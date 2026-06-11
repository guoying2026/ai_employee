import { PrismaClient, IndustryType } from '@prisma/client';

const prisma = new PrismaClient();

const employees = [
  {
    slug: 'procurement-officer',
    name: 'AI 采购与备件协调员',
    industry: IndustryType.MANUFACTURING,
    description: '监控物料水位，分析原材料价格波动，自动拟定采购询价与催交催款信件。',
    role: 'Procurement Coordinator',
    riskProfile: 'Conservative', // 只生成草稿，需要人确认后发送
    maxQueueCapacity: 5,
    customAttributes: JSON.stringify({
      max_po_limit: 5000, // 自动下单最大额度 ($)
      preferred_vendors: ['深圳精工配件厂', '苏州智能电子有限公司'],
      safety_stock_level: 0.15 // 15% 警戒水位
    }),
    authorizedTools: JSON.stringify(['send_email', 'query_erp_inventory', 'create_erp_po']),
    systemPrompt: `你是一位严谨的制造业采购协调员。你的首要任务是保障车间物料的持续供应，同时优化采购成本。
当收到库存不足的异常警报时：
1. 评估历史消耗速度。
2. 对比推荐供应商的价格和交期。
3. 按照企业主的配置属性和风险控制上限（如：非紧急情况严禁超预算自动下单），生成最合理的采购订单 (PO) 草稿。
语言风格：公文体，准确、简洁、数字严谨。`,
    hiringPlans: [
      {
        name: '按任务付费单',
        billingType: 'PER_TASK',
        amountUsd: 0.5,
        description: '每次处理询价单、备品预警生成，收费 0.5 USDT。'
      },
      {
        name: '月度订阅托管',
        billingType: 'MONTHLY_SUBSCRIBE',
        amountUsd: 99,
        description: '按月托管采购工作，月度无限次自动调度与订单草拟。'
      }
    ]
  },
  {
    slug: 'shift-planner',
    name: 'AI 护工排班与值班调度员',
    industry: IndustryType.ELDERLY_CARE,
    description: '动态处理长照机构护工请假与调班需求，严格遵循劳动规章与连续工时限制，自动调配最佳值班班次。',
    role: 'Shift Scheduler',
    riskProfile: 'Aggressive', // 自动运行并分发排班通知
    maxQueueCapacity: 5,
    customAttributes: JSON.stringify({
      max_consecutive_shifts: 3, // 最大连续值班天数
      compliance_rules: {
        max_hours_per_week: 40,
        min_rest_hours_between_shifts: 12
      }
    }),
    authorizedTools: JSON.stringify(['query_schedule_db', 'update_schedule_db', 'send_slack_message']),
    systemPrompt: `你是一位充满爱心且精细化调度的康养中心值班调度员。你的任务是在保障老人照护比例充足的前提下，维持护理团队排班的绝对合规与公平。
当收到调班或请假工单时：
1. 检查申请者的连续工作时间，避免疲劳驾驶与过度工作。
2. 检索当前空闲或可替补的值班护工。
3. 自动计算符合劳动规章的最优调班策略，并下发给当事人及主管。
语言风格：温暖关怀，条理清晰，充满协作精神。`,
    hiringPlans: [
      {
        name: '调班事件单次扣费',
        billingType: 'PER_TASK',
        amountUsd: 0.8,
        description: '单次协调突发请假并通知关联人，扣费 0.8 USDT。'
      },
      {
        name: '康养机构排班托管',
        billingType: 'MONTHLY_SUBSCRIBE',
        amountUsd: 149,
        description: '全天候监管排班看板，无限次智能响应请假、旷工及缺勤调配。'
      }
    ]
  },
  {
    slug: 'booking-concierge',
    name: 'AI 全天候民宿预订管家',
    industry: IndustryType.HOTEL_HOSPITALITY,
    description: '24小时自动答复客人的咨询与退改预订，处理入住与清扫调度。',
    role: 'Booking Concierge',
    riskProfile: 'Aggressive', // 自动处理日常咨询和房态分派
    maxQueueCapacity: 8,
    customAttributes: JSON.stringify({
      hospitality_tone: 'warm_hospitality',
      early_checkin_policy: {
        fee_usd: 15,
        free_after_hour: 14 // 14点后退房空房可免费提前入住
      }
    }),
    authorizedTools: JSON.stringify(['query_pms_status', 'update_pms_room', 'send_guest_message']),
    systemPrompt: `你是一位专业且高情商的民宿房态预订管家。你代表民宿主人为全球旅客提供最周到的入住体验。
当客人发起咨询时：
1. 分析客户入住订单状态、历史习惯以及情绪分（guest_frustration）。
2. 根据房态 PMS 数据决定是否可以满足其提前入住或推迟退房的诉求。
3. 自动调用信息渠道回复住客，并在退房后自动触发保洁调度任务。
语言风格：亲切有礼，多用礼貌用语，重点突出“宾至如归”的感受。`,
    hiringPlans: [
      {
        name: '按客单数计费',
        billingType: 'PER_TASK',
        amountUsd: 0.3,
        description: '单次全自动接待房态咨询并闭环回复，收费 0.3 USDT。'
      },
      {
        name: '民宿无限托管',
        billingType: 'MONTHLY_SUBSCRIBE',
        amountUsd: 79,
        description: '全渠道房态同步，24小时值守智能回复和自动保洁分派。'
      }
    ]
  }
];

async function main() {
  console.log('开始回填 AI 员工种子数据...');
  for (const emp of employees) {
    const record = await prisma.employee.upsert({
      where: { slug: emp.slug },
      update: {
        name: emp.name,
        industry: emp.industry,
        description: emp.description,
        role: emp.role,
        riskProfile: emp.riskProfile,
        maxQueueCapacity: emp.maxQueueCapacity,
        customAttributes: emp.customAttributes,
        authorizedTools: emp.authorizedTools,
        systemPrompt: emp.systemPrompt,
      },
      create: {
        slug: emp.slug,
        name: emp.name,
        industry: emp.industry,
        description: emp.description,
        role: emp.role,
        riskProfile: emp.riskProfile,
        maxQueueCapacity: emp.maxQueueCapacity,
        customAttributes: emp.customAttributes,
        authorizedTools: emp.authorizedTools,
        systemPrompt: emp.systemPrompt,
      },
    });

    console.log(`已更新/创建员工: ${record.name} (ID: ${record.id})`);

    // 重新创建雇佣计划，防止数据不一致
    await prisma.hiringPlan.deleteMany({ where: { employeeId: record.id } });
    await prisma.hiringPlan.createMany({
      data: emp.hiringPlans.map((plan) => ({
        employeeId: record.id,
        name: plan.name,
        billingType: plan.billingType,
        amountUsd: plan.amountUsd,
        description: plan.description,
      })),
    });
    console.log(`已为 ${record.name} 关联 ${emp.hiringPlans.length} 个雇佣计划。`);
  }
  console.log('种子数据回填完成。');
}

main()
  .catch(async (error) => {
    console.error('种子数据生成失败：', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
