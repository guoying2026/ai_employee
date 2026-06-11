'use client';

import { useState, useEffect } from 'react';

// ==================== 默认 Mock 数据 (在后端接口未就绪或加载时降级使用) ====================
const MOCK_EMPLOYEES = [
  {
    id: "emp-po",
    slug: "procurement-officer",
    name: "AI 采购与备件协调员",
    industry: "MANUFACTURING",
    description: "监控物料水位，分析原材料价格波动，自动拟定采购询价与催交催款信件。",
    role: "Procurement Coordinator",
    riskProfile: "Conservative",
    maxQueueCapacity: 5,
    customAttributes: '{"max_po_limit":5000,"preferred_vendors":["深圳精工配件厂","苏州智能电子有限公司"],"safety_stock_level":0.15}',
    authorizedTools: '["send_email","query_erp_inventory","create_erp_po"]',
    systemPrompt: "你是一位严谨的制造业采购协调员。你的首要任务是保障车间物料的持续供应，同时优化采购成本。当收到库存不足的异常警报时，对比推荐供应商的价格和交期并生成采购草稿。"
  },
  {
    id: "emp-sp",
    slug: "shift-planner",
    name: "AI 护工排班与值班调度员",
    industry: "ELDERLY_CARE",
    description: "动态处理长照机构护工请假与调班需求，严格遵循劳动规章与连续工时限制，自动调配最佳值班班次。",
    role: "Shift Scheduler",
    riskProfile: "Aggressive",
    maxQueueCapacity: 5,
    customAttributes: '{"max_consecutive_shifts":3,"compliance_rules":{"max_hours_per_week":40,"min_rest_hours_between_shifts":12}}',
    authorizedTools: '["query_schedule_db","update_schedule_db","send_slack_message"]',
    systemPrompt: "你是一位充满爱心且精细化调度的康养中心值班调度员。检查值班护工时间，避免过度疲劳工作，自动计算并分发最优调班排班。"
  },
  {
    id: "emp-bc",
    slug: "booking-concierge",
    name: "AI 全天候民宿预订管家",
    industry: "HOTEL_HOSPITALITY",
    description: "24小时自动答复客人的咨询与退改预订，处理入住与清扫调度。",
    role: "Booking Concierge",
    riskProfile: "Aggressive",
    maxQueueCapacity: 8,
    customAttributes: '{"hospitality_tone":"warm_hospitality","early_checkin_policy":{"fee_usd":15,"free_after_hour":14}}',
    authorizedTools: '["query_pms_status","update_pms_room","send_guest_message"]',
    systemPrompt: "你是一位专业且高情商的民宿房态预订管家。你代表民宿主人为旅客提供入住体验，分析情绪并根据房态决定提前入住诉求。"
  }
];

const MOCK_TASKS = [
  {
    id: "task-mock-1",
    title: "住客预订咨询：客人申请提前至中午12点入住",
    description: "订单号: #9901, 住客: 郭先生。客人发来私信询问：“你好，我们航班上午10点降落，能安排12点办理入住吗？我的太太有些晕机，需要休息。”",
    priority: "HIGH",
    status: "EXECUTING",
    industry: "HOTEL_HOSPITALITY",
    createdAt: new Date(Date.now() - 3600 * 1000).toISOString(),
    features: [
      { id: "feat-1", name: "urgency_score", value: 0.75, rationale: "住客航班已定，时间敏感度高" },
      { id: "feat-2", name: "customer_anxiety", value: 0.8, rationale: "提及太太晕机需要休息，情绪焦虑度偏高" },
      { id: "feat-3", name: "device_criticality", value: 0.0, rationale: "非设备警报，致命度为零" }
    ],
    decisions: [
      { id: "dec-1", employeeId: "emp-bc", direction: "AUTO_RESOLVE", confidenceScore: 0.92, rationale: "民宿管家识别匹配行业与房态政策，计算提前入住符合规则" },
      { id: "dec-2", employeeId: "emp-po", direction: "DRAFT_RESPONSE", confidenceScore: -0.5, rationale: "不匹配制造业" }
    ],
    deliverables: [
      {
        id: "deliv-mock-1",
        title: "AI员工成果 - AI 全天候民宿预订管家",
        summary: "AI处理结果：自动答复并分发",
        content: `【自动发送住客消息】\n尊敬的郭先生您好，得知您太太有些晕机，我们非常关切。我们查阅了房态系统，由于您预订的房间在12点前已有空出并清扫完毕，根据我们的提前入住政策，我们已为您免费锁定了12点的提前办理。期待您的到来，祝您太太身体早日恢复！`,
        isEncrypted: false,
        generatedBy: "gpt-5.5"
      }
    ],
    actionLogs: [
      { id: "log-1", toolName: "query_pms_status", inputParams: '{"roomId":"102","date":"2026-06-11"}', outputResult: '{"status":"VACANT_CLEANED","checkoutHour":10}', status: "SUCCESS" },
      { id: "log-2", toolName: "send_guest_message", inputParams: '{"message":"尊敬的郭先生...","to":"138xxxx"}', outputResult: '{"success":true}', status: "SUCCESS" }
    ]
  },
  {
    id: "task-mock-2",
    title: "设备报警：1号机械臂气阀水位处于 12% 警戒水位",
    description: "设备代码: ARM-01-VALVE. 监测数据：连续三次读取水位值为 12%（低于 15% 阈值）。需要协调采购备件或联系维修保养。",
    priority: "URGENT",
    status: "EXECUTING",
    industry: "MANUFACTURING",
    createdAt: new Date(Date.now() - 7200 * 1000).toISOString(),
    features: [
      { id: "feat-4", name: "urgency_score", value: 0.95, rationale: "连续多次处于警戒线以下，需紧急响应" },
      { id: "feat-5", name: "customer_anxiety", value: 0.0, rationale: "属于工业级告警，无直接客户负面语气" },
      { id: "feat-6", name: "device_criticality", value: 0.9, rationale: "水位偏低直接影响机械臂正常作业" }
    ],
    decisions: [
      { id: "dec-3", employeeId: "emp-po", direction: "DRAFT_RESPONSE", confidenceScore: 0.88, rationale: "采购协调员识别到备件警报，准备拟定采购订单，因单价限制需主管审核放行" },
      { id: "dec-4", employeeId: "emp-sp", direction: "IGNORE", confidenceScore: -0.5, rationale: "不匹配长照行业" }
    ],
    deliverables: [
      {
        id: "deliv-mock-2",
        title: "AI员工成果 - AI 采购与备件协调员",
        summary: "AI处理结果：草拟采购订单并拦截加密",
        content: `【采购预警与订单草案】
致：深圳精工配件厂 (Preferred Vendor)
鉴于1号机械臂气阀水位异常（12%），现紧急订购 ARM-01-VALVE 对应液压密封备件2组。
预期金额：$1,200.00
付款方式：挂账结算
请协助确认库存并在24小时内安排发出。

采购协调员草案，已生成加密成果，等待企业主确认并支付结算后正式发送。`,
        isEncrypted: true,
        generatedBy: "gpt-5.5"
      }
    ],
    actionLogs: [
      { id: "log-3", toolName: "query_erp_inventory", inputParams: '{"partId":"ARM-01-VALVE"}', outputResult: '{"stock":0,"leadTimeDays":2}', status: "SUCCESS" }
    ]
  }
];

export default function Index() {
  const apiBase = "http://localhost:3002/api";

  const [employees, setEmployees] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
  const [expandedPrompts, setExpandedPrompts] = useState<Record<string, boolean>>({});

  const [loading, setLoading] = useState(true);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [saveStatus, setSaveStatus] = useState<Record<string, string>>({});
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  // 员工自定义参数与系统提示词修改状态
  const [editableAttrs, setEditableAttrs] = useState<Record<string, any>>({});
  const [editablePrompts, setEditablePrompts] = useState<Record<string, string>>({});

  // 1. 初始化数据加载
  const fetchData = async () => {
    try {
      // 检查 API 是否在线
      const healthCheck = await fetch(`${apiBase}/employees`).catch(() => null);
      if (healthCheck && healthCheck.ok) {
        setApiOnline(true);
        const empData = await healthCheck.json();
        setEmployees(empData);
        
        // 初始化表单状态
        const attrs: Record<string, any> = {};
        const prompts: Record<string, string> = {};
        empData.forEach((emp: any) => {
          attrs[emp.slug] = JSON.parse(emp.customAttributes || "{}");
          prompts[emp.slug] = emp.systemPrompt;
        });
        setEditableAttrs(attrs);
        setEditablePrompts(prompts);

        // 加载任务
        const taskRes = await fetch(`${apiBase}/employees/tasks/all`);
        if (taskRes.ok) {
          const taskData = await taskRes.json();
          setTasks(taskData);
        }
      } else {
        throw new Error("API Offline");
      }
    } catch (e) {
      console.log("Using Mock Data due to:", e);
      setApiOnline(false);
      setEmployees(MOCK_EMPLOYEES);
      setTasks(MOCK_TASKS);

      const attrs: Record<string, any> = {};
      const prompts: Record<string, string> = {};
      MOCK_EMPLOYEES.forEach((emp: any) => {
        attrs[emp.slug] = JSON.parse(emp.customAttributes || "{}");
        prompts[emp.slug] = emp.systemPrompt;
      });
      setEditableAttrs(attrs);
      setEditablePrompts(prompts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 2. 保存员工参数配置
  const handleSaveConfig = async (slug: string) => {
    setSaveStatus(prev => ({ ...prev, [slug]: "saving" }));
    const payload = {
      customAttributes: JSON.stringify(editableAttrs[slug]),
      systemPrompt: editablePrompts[slug]
    };

    try {
      if (apiOnline) {
        const res = await fetch(`${apiBase}/employees/${slug}/config`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          setSaveStatus(prev => ({ ...prev, [slug]: "success" }));
          // 刷新员工列表以保持一致
          const healthCheck = await fetch(`${apiBase}/employees`);
          if (healthCheck.ok) {
            setEmployees(await healthCheck.json());
          }
        } else {
          setSaveStatus(prev => ({ ...prev, [slug]: "error" }));
        }
      } else {
        // Mock 模式成功
        setTimeout(() => {
          setSaveStatus(prev => ({ ...prev, [slug]: "success" }));
          setEmployees(prev =>
            prev.map(e => e.slug === slug ? { ...e, ...payload } : e)
          );
        }, 800);
      }
    } catch (e) {
      setSaveStatus(prev => ({ ...prev, [slug]: "error" }));
    } finally {
      setTimeout(() => {
        setSaveStatus(prev => ({ ...prev, [slug]: "" }));
      }, 3000);
    }
  };

  // 3. 运行多智能体 Workflow Pipeline
  const handleRunPipeline = async () => {
    if (pipelineRunning) return;
    setPipelineRunning(true);
    try {
      if (apiOnline) {
        const res = await fetch(`${apiBase}/internal/pipeline`, { method: "POST" });
        if (res.ok) {
          // 重新抓取任务列表
          const taskRes = await fetch(`${apiBase}/employees/tasks/all`);
          if (taskRes.ok) {
            setTasks(await taskRes.json());
          }
          alert("工作流 Pipeline 运行成功！已自动完成特征分析、竞标分派与工具执行。");
        } else {
          alert("工作流运行失败，请检查后端服务日志。");
        }
      } else {
        // Mock 运行工作流 - 模拟产生新任务
        setTimeout(() => {
          const newTask = {
            id: "task-mock-" + Date.now(),
            title: "调班工单：护工张阿姨申请下周二请假调班",
            description: "发送者: 张阿姨。申请详情：“下周二我需要回老家办点急事，想请假一天。下周二的值班能不能调配给其他人代班？”",
            priority: "NORMAL",
            status: "COMPLETED",
            industry: "ELDERLY_CARE",
            createdAt: new Date().toISOString(),
            features: [
              { id: "feat-7", name: "urgency_score", value: 0.45, rationale: "提前一周申请，时效处于正常范围" },
              { id: "feat-8", name: "customer_anxiety", value: 0.3, rationale: "请假语气平缓，属于正常日常协调" },
              { id: "feat-9", name: "device_criticality", value: 0.0, rationale: "长照排班，不涉及传感器或水位致命度" }
            ],
            decisions: [
              { id: "dec-5", employeeId: "emp-sp", direction: "AUTO_RESOLVE", confidenceScore: 0.95, rationale: "护工排班员分析其最大工时合规，在可调班额度内匹配代班人并自动修改数据库" },
              { id: "dec-6", employeeId: "emp-bc", direction: "IGNORE", confidenceScore: -0.5, rationale: "非民宿行业，忽略" }
            ],
            deliverables: [
              {
                id: "deliv-mock-" + Date.now(),
                title: "AI员工成果 - AI 护工排班与值班调度员",
                summary: "AI处理结果：调班自动完成并分发",
                content: `【排班自动调配已确认】\n系统已核准护工张阿姨（下周二）的请假申请。\n代班调配明细：\n- 调出班次：下周二日班 (张阿姨)\n- 替换人选：李阿姨 (符合每周工时低于40小时限制，连续值班未超3天)\n- 通知分发：已向张阿姨与李阿姨分发 Slack 工作指令提醒。`,
                isEncrypted: false,
                generatedBy: "gpt-5.5"
              }
            ],
            actionLogs: [
              { id: "log-4", toolName: "query_schedule_db", inputParams: '{"date":"2026-06-16"}', outputResult: '{"availableStaff":["李阿姨","王叔叔"]}', status: "SUCCESS" },
              { id: "log-5", toolName: "update_schedule_db", inputParams: '{"assignee":"李阿姨","date":"2026-06-16"}', outputResult: '{"status":"UPDATED"}', status: "SUCCESS" },
              { id: "log-6", toolName: "send_slack_message", inputParams: '{"message":"您已被分配调班值班通知...","to":"李阿姨"}', outputResult: '{"success":true}', status: "SUCCESS" }
            ]
          };
          setTasks(prev => [newTask, ...prev]);
          alert("Mock 模式：成功摄入调班任务，护工排班员竞标成功并完成了代班分派！");
        }, 1500);
      }
    } catch (e) {
      alert("执行 Pipeline 发生异常错误。");
    } finally {
      setPipelineRunning(false);
    }
  };

  // 4. 模拟支付解锁加密的交付成果
  const handleUnlockDeliverable = async (deliverableId: string, taskId: string) => {
    if (unlockingId) return;
    setUnlockingId(deliverableId);

    try {
      if (apiOnline) {
        // 请求后端解锁接口
        const res = await fetch(`${apiBase}/employees/deliverables/${deliverableId}/unlock`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentMethod: "stripe",
            txHash: "cs_test_mock_" + Date.now() + "_" + Math.random().toString(36).substring(7),
            fromAddress: "stripe_customer_mock_user"
          })
        });

        if (res.ok) {
          const data = await res.json();
          // 更新本地任务列表状态
          setTasks(prev =>
            prev.map(t => {
              if (t.id === taskId) {
                return {
                  ...t,
                  status: "COMPLETED",
                  deliverables: t.deliverables.map((d: any) =>
                    d.id === deliverableId ? { ...d, isEncrypted: false, content: data.deliverable.content } : d
                  )
                };
              }
              return t;
            })
          );
          alert("Stripe 模拟支付成功！成果已解密，采购订单已自动放行发送。");
        } else {
          alert("解锁失败，后台未通过验证。");
        }
      } else {
        // Mock 模式解锁
        setTimeout(() => {
          setTasks(prev =>
            prev.map(t => {
              if (t.id === taskId) {
                return {
                  ...t,
                  status: "COMPLETED",
                  deliverables: t.deliverables.map((d: any) =>
                    d.id === deliverableId ? { ...d, isEncrypted: false } : d
                  )
                };
              }
              return t;
            })
          );
          alert("Stripe 模拟支付成功！(Mock) 成果已解密并公开。");
        }, 1500);
      }
    } catch (e) {
      alert("支付网关连接失败。");
    } finally {
      setUnlockingId(null);
    }
  };

  // 辅助函数：渲染行业中文和颜色
  const getIndustryName = (ind: string) => {
    switch (ind) {
      case "MANUFACTURING": return "制造业 (Manufacturing)";
      case "ELDERLY_CARE": return "长照康养业 (Elderly Care)";
      case "HOTEL_HOSPITALITY": return "民宿饭店业 (Hospitality)";
      default: return ind;
    }
  };

  const toggleTask = (taskId: string) => {
    setExpandedTasks(prev => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const togglePrompt = (empSlug: string) => {
    setExpandedPrompts(prev => ({ ...prev, [empSlug]: !prev[empSlug] }));
  };

  // 更新嵌套参数值
  const handleAttrChange = (slug: string, key: string, value: any, nestedKey?: string) => {
    setEditableAttrs(prev => {
      const current = { ...prev[slug] };
      if (nestedKey) {
        current[key] = { ...current[key], [nestedKey]: value };
      } else {
        current[key] = value;
      }
      return { ...prev, [slug]: current };
    });
  };

  return (
    <div>
      {/* 顶部导航栏 */}
      <header className="navbar">
        <div className="nav-brand">AETHERIUS AI EMPLOYEES HUB</div>
        <div className="nav-links" style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <a href="#employees">智能雇员</a>
          <a href="#audit-console">审计看板</a>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', padding: '0.25rem 0.6rem', background: 'rgba(255,255,255,0.05)', borderRadius: '999px', border: '1px solid var(--border-color)' }}>
            <span style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: apiOnline ? 'var(--accent-green)' : 'var(--accent-orange)',
              boxShadow: apiOnline ? '0 0 8px var(--accent-green)' : '0 0 8px var(--accent-orange)'
            }} />
            <span style={{ color: 'var(--text-secondary)' }}>
              数据库与 API: {apiOnline ? '已连接 (ONLINE)' : '离线/本地 Mock 模式'}
            </span>
          </div>
        </div>
      </header>

      <main className="main-container">
        {/* 英雄介绍区 */}
        <section className="hero-section">
          <div className="hero-badge">AETHERIUS ENGINE v1.2</div>
          <h1>下一代可审计 AI 雇员托管平台</h1>
          <p>
            基于**多智能体并发竞标决策 (Multi-Agent Bidding)** 与 **链上/Web2 可插拔支付清算机制**，
            为制造业、长照康养与民宿业打造完全合规、自主执行且业务透明的虚拟智能员工队列。
          </p>
          <a href="#audit-console" className="hero-cta">进入审计与交付控制台</a>
        </section>

        {/* 架构工作原理说明 */}
        <section style={{ marginBottom: '5rem', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '2rem' }}>
          <h2 style={{ fontSize: '1.25rem', marginTop: 0, marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>⚙️</span> 平台工作流机制 (Auditable Agent Workflow)
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem' }}>
            <div style={{ background: 'rgba(0,0,0,0.15)', padding: '1.25rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.02)' }}>
              <div style={{ color: 'var(--accent-blue)', fontWeight: 800, fontSize: '0.8rem', marginBottom: '0.5rem' }}>01 / 任务摄入与提取</div>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                工单或传感器报警进入系统，LLM 会对任务做多维特征提取（紧急度、焦虑分、系统致命度），量化为标准化数值。
              </p>
            </div>
            <div style={{ background: 'rgba(0,0,0,0.15)', padding: '1.25rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.02)' }}>
              <div style={{ color: 'var(--accent-purple)', fontWeight: 800, fontSize: '0.8rem', marginBottom: '0.5rem' }}>02 / 智能体并发竞标</div>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                系统内的 AI 员工对比自身属性配置，自主进行竞标打分（置信度）。得分最高的智能体赢得处理该工单的合同。
              </p>
            </div>
            <div style={{ background: 'rgba(0,0,0,0.15)', padding: '1.25rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.02)' }}>
              <div style={{ color: 'var(--accent-green)', fontWeight: 800, fontSize: '0.8rem', marginBottom: '0.5rem' }}>03 / API 审计与沙盒执行</div>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                AI 雇员在沙盒中拟定方案并调用已授权的工具（如查 ERP、改 PMS 房态）。工具执行日志及入参均在数据库留痕供审计。
              </p>
            </div>
            <div style={{ background: 'rgba(0,0,0,0.15)', padding: '1.25rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.02)' }}>
              <div style={{ color: 'var(--accent-orange)', fontWeight: 800, fontSize: '0.8rem', marginBottom: '0.5rem' }}>04 / 可插拔支付与交付</div>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                高风险或高额业务产出自动加密。雇主确认且通过支付网关解锁（Stripe/TRON）后，解密分发。
              </p>
            </div>
          </div>
        </section>

        {/* 智能雇员展示区 */}
        <section id="employees" style={{ marginBottom: '5rem' }}>
          <h2 className="grid-section-title">AI 智能雇员配置中心</h2>
          <div className="industry-grid">
            {employees.map((emp) => {
              const attrs = editableAttrs[emp.slug] || {};
              const isSaving = saveStatus[emp.slug] === "saving";
              const isSuccess = saveStatus[emp.slug] === "success";
              const isError = saveStatus[emp.slug] === "error";

              // 决定卡片专有 class
              let cardClass = "employee-card";
              if (emp.industry === "MANUFACTURING") cardClass += " manufacturing";
              else if (emp.industry === "ELDERLY_CARE") cardClass += " elderly-care";
              else if (emp.industry === "HOTEL_HOSPITALITY") cardClass += " hospitality";

              return (
                <div key={emp.slug} className={cardClass}>
                  <div className="card-header">
                    <span className="industry-badge">{getIndustryName(emp.industry)}</span>
                    <div className="card-status">
                      <span className="status-dot" />
                      在线候命
                    </div>
                  </div>

                  <h3>{emp.name}</h3>
                  <div className="employee-role">{emp.role}</div>
                  <p className="employee-desc">{emp.description}</p>

                  {/* 属性自定义表单 */}
                  <div className="attribute-box">
                    <div className="attribute-title">⚙️ 自定义参数配置</div>
                    
                    {emp.slug === "procurement-officer" && (
                      <>
                        <div className="attribute-item" style={{ flexDirection: 'column', gap: '0.25rem', marginBottom: '0.75rem' }}>
                          <label style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>自动下单最大额度 ($ limit)</label>
                          <input
                            type="number"
                            value={attrs.max_po_limit || 0}
                            onChange={(e) => handleAttrChange(emp.slug, "max_po_limit", Number(e.target.value))}
                            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.35rem', color: '#fff', fontSize: '0.8rem' }}
                          />
                        </div>
                        <div className="attribute-item" style={{ flexDirection: 'column', gap: '0.25rem', marginBottom: '0.75rem' }}>
                          <label style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>警戒安全存量水位 (safety stocks)</label>
                          <input
                            type="number"
                            step="0.05"
                            value={attrs.safety_stock_level || 0}
                            onChange={(e) => handleAttrChange(emp.slug, "safety_stock_level", Number(e.target.value))}
                            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.35rem', color: '#fff', fontSize: '0.8rem' }}
                          />
                        </div>
                        <div className="attribute-item" style={{ flexDirection: 'column', gap: '0.25rem' }}>
                          <label style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>备选偏好供应商列表</label>
                          <input
                            type="text"
                            value={attrs.preferred_vendors ? attrs.preferred_vendors.join(",") : ""}
                            onChange={(e) => handleAttrChange(emp.slug, "preferred_vendors", e.target.value.split(","))}
                            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.35rem', color: '#fff', fontSize: '0.8rem' }}
                          />
                        </div>
                      </>
                    )}

                    {emp.slug === "shift-planner" && (
                      <>
                        <div className="attribute-item" style={{ flexDirection: 'column', gap: '0.25rem', marginBottom: '0.75rem' }}>
                          <label style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>最大连续值班天数 (days)</label>
                          <input
                            type="number"
                            value={attrs.max_consecutive_shifts || 0}
                            onChange={(e) => handleAttrChange(emp.slug, "max_consecutive_shifts", Number(e.target.value))}
                            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.35rem', color: '#fff', fontSize: '0.8rem' }}
                          />
                        </div>
                        <div className="attribute-item" style={{ flexDirection: 'column', gap: '0.25rem', marginBottom: '0.75rem' }}>
                          <label style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>合规上限：单周最大工时 (hours)</label>
                          <input
                            type="number"
                            value={attrs.compliance_rules?.max_hours_per_week || 0}
                            onChange={(e) => handleAttrChange(emp.slug, "compliance_rules", Number(e.target.value), "max_hours_per_week")}
                            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.35rem', color: '#fff', fontSize: '0.8rem' }}
                          />
                        </div>
                        <div className="attribute-item" style={{ flexDirection: 'column', gap: '0.25rem' }}>
                          <label style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>换班间歇最少休息时间 (hours)</label>
                          <input
                            type="number"
                            value={attrs.compliance_rules?.min_rest_hours_between_shifts || 0}
                            onChange={(e) => handleAttrChange(emp.slug, "compliance_rules", Number(e.target.value), "min_rest_hours_between_shifts")}
                            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.35rem', color: '#fff', fontSize: '0.8rem' }}
                          />
                        </div>
                      </>
                    )}

                    {emp.slug === "booking-concierge" && (
                      <>
                        <div className="attribute-item" style={{ flexDirection: 'column', gap: '0.25rem', marginBottom: '0.75rem' }}>
                          <label style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>提前入住额外服务费 ($)</label>
                          <input
                            type="number"
                            value={attrs.early_checkin_policy?.fee_usd || 0}
                            onChange={(e) => handleAttrChange(emp.slug, "early_checkin_policy", Number(e.target.value), "fee_usd")}
                            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.35rem', color: '#fff', fontSize: '0.8rem' }}
                          />
                        </div>
                        <div className="attribute-item" style={{ flexDirection: 'column', gap: '0.25rem' }}>
                          <label style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>免费提前入住的最早小时数 (24h)</label>
                          <input
                            type="number"
                            value={attrs.early_checkin_policy?.free_after_hour || 0}
                            onChange={(e) => handleAttrChange(emp.slug, "early_checkin_policy", Number(e.target.value), "free_after_hour")}
                            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.35rem', color: '#fff', fontSize: '0.8rem' }}
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {/* 提示词编辑抽屉 */}
                  <div style={{ marginBottom: '1.5rem' }}>
                    <button
                      onClick={() => togglePrompt(emp.slug)}
                      style={{ background: 'none', border: 'none', color: 'var(--accent-blue)', fontSize: '0.75rem', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                    >
                      {expandedPrompts[emp.slug] ? "▼ 折叠系统指令" : "▶ 展开核心人设与 Prompt"}
                    </button>
                    {expandedPrompts[emp.slug] && (
                      <textarea
                        value={editablePrompts[emp.slug] || ""}
                        onChange={(e) => setEditablePrompts(prev => ({ ...prev, [emp.slug]: e.target.value }))}
                        style={{ width: '100%', height: '100px', background: 'rgba(0,0,0,0.4)', color: '#fff', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.75rem', padding: '0.5rem', marginTop: '0.5rem', fontFamily: 'inherit', resize: 'vertical' }}
                      />
                    )}
                  </div>

                  {/* 授权执行工具 */}
                  <div style={{ marginBottom: '1.75rem' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '0.5rem', fontWeight: 600 }}>API 授权运行沙盒</div>
                    <div className="tools-list">
                      {JSON.parse(emp.authorizedTools || "[]").map((t: string) => (
                        <span key={t} className="tool-tag">🔧 {t}</span>
                      ))}
                    </div>
                  </div>

                  {/* 风控决策分类标签 */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      决策风控偏好: 
                      <span style={{
                        marginLeft: '0.25rem',
                        fontWeight: 700,
                        color: emp.riskProfile === "Conservative" ? "var(--accent-orange)" : "var(--accent-green)"
                      }}>
                        {emp.riskProfile === "Conservative" ? "稳健确认 (Conservative)" : "自动放行 (Aggressive)"}
                      </span>
                    </div>
                    
                    <button
                      onClick={() => handleSaveConfig(emp.slug)}
                      disabled={isSaving}
                      className="btn-action"
                      style={{
                        padding: '0.4rem 1rem',
                        fontSize: '0.75rem',
                        background: isSuccess ? 'rgba(52,211,153,0.15)' : isError ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.05)',
                        borderColor: isSuccess ? 'var(--accent-green)' : isError ? '#ef4444' : 'var(--border-color)',
                        color: isSuccess ? 'var(--accent-green)' : isError ? '#ef4444' : '#fff'
                      }}
                    >
                      {isSaving ? "正在更新..." : isSuccess ? "✓ 已保存" : isError ? "✕ 失败" : "保存并部署"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 审计看板区 */}
        <section id="audit-console" className="audit-panel">
          <div className="panel-header">
            <div>
              <h2>实时审计与交付看板</h2>
              <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                展示当前已摄入的任务，通过大模型评估提取指标进行调度分发、API 审计与结果验证。
              </p>
            </div>
            <div className="panel-actions">
              <button
                onClick={handleRunPipeline}
                disabled={pipelineRunning}
                className="btn-action btn-accent"
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                {pipelineRunning ? (
                  <>
                    <span className="spinner" style={{
                      display: 'inline-block',
                      width: 12,
                      height: 12,
                      border: '2px solid rgba(255,255,255,0.3)',
                      borderTopColor: '#fff',
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite'
                    }} />
                    <span>正在调度工作流...</span>
                  </>
                ) : (
                  <>
                    <span>⚡ 一键触发工作流 Pipeline</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {tasks.length === 0 ? (
            <div className="empty-state">
              <p style={{ fontSize: '1.25rem', margin: '0 0 0.5rem 0' }}>📂 暂无任务日志</p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                请点击上方“一键触发工作流”自动摄入模拟任务并运行完整的 AI 员工分配调度流程。
              </p>
            </div>
          ) : (
            <div className="task-list">
              {tasks.map((task) => {
                const isExpanded = !!expandedTasks[task.id];
                
                // 特征抓取
                const urgency = task.features?.find((f: any) => f.name === "urgency_score")?.value ?? 0;
                const anxiety = task.features?.find((f: any) => f.name === "customer_anxiety")?.value ?? 0;
                const criticality = task.features?.find((f: any) => f.name === "device_criticality")?.value ?? 0;
                const featureRationale = task.features?.[0]?.rationale ?? "分析完毕";

                // 赢标员工决策
                const winningBid = task.decisions
                  ?.filter((d: any) => d.confidenceScore > 0.1)
                  .sort((a: any, b: any) => b.confidenceScore - a.confidenceScore)[0];
                const winningEmployee = employees.find(e => e.id === winningBid?.employeeId || e.slug === winningBid?.employeeId);

                return (
                  <div key={task.id} className="task-row">
                    <div className="task-main" onClick={() => toggleTask(task.id)}>
                      <div className="task-info-block">
                        <span style={{ fontSize: '1.25rem' }}>
                          {task.industry === "MANUFACTURING" ? "🏭" : task.industry === "ELDERLY_CARE" ? "🏥" : "🏨"}
                        </span>
                        <div>
                          <div className="task-title-text">{task.title}</div>
                          <div className="task-meta-row">
                            <span>工单渠道: {task.sourceKind}</span>
                            <span>•</span>
                            <span style={{ color: 'var(--text-muted)' }}>
                              摄入时间: {new Date(task.createdAt).toLocaleTimeString()}
                            </span>
                            <span>•</span>
                            <span className={`priority-badge ${task.priority.toLowerCase() === "urgent" ? "urgent" : task.priority.toLowerCase() === "high" ? "high" : "normal"}`}>
                              {task.priority}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        {winningEmployee && (
                          <div style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.25)', color: 'var(--accent-purple)', borderRadius: '4px' }}>
                            竞标得主: {winningEmployee.name}
                          </div>
                        )}
                        <span className={`task-status-badge ${task.status === "COMPLETED" ? "status-completed" : task.status === "EXECUTING" ? "status-executing" : "status-pending"}`}>
                          {task.status === "COMPLETED" ? "已放行发送" : task.status === "EXECUTING" ? "待审核确认" : "等待分析"}
                        </span>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                          ▼
                        </span>
                      </div>
                    </div>

                    {/* 展开审计面板 */}
                    {isExpanded && (
                      <div className="task-details-pane">
                        <div className="details-grid">
                          {/* 任务特征抽取打分 */}
                          <div className="detail-card">
                            <div className="detail-card-title">🔍 LLM 特征信号解析</div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.25rem' }}>
                                  <span>紧急度系数 (Urgency)</span>
                                  <span style={{ color: 'var(--accent-blue)', fontWeight: 700 }}>{Math.round(urgency * 100)}%</span>
                                </div>
                                <div style={{ height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                                  <div style={{ width: `${urgency * 100}%`, height: '100%', background: 'var(--accent-blue)' }} />
                                </div>
                              </div>

                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.25rem' }}>
                                  <span>住客情绪焦虑度 (Anxiety)</span>
                                  <span style={{ color: 'var(--accent-green)', fontWeight: 700 }}>{Math.round(anxiety * 100)}%</span>
                                </div>
                                <div style={{ height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                                  <div style={{ width: `${anxiety * 100}%`, height: '100%', background: 'var(--accent-green)' }} />
                                </div>
                              </div>

                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.25rem' }}>
                                  <span>传感器致命度 (Criticality)</span>
                                  <span style={{ color: 'var(--accent-orange)', fontWeight: 700 }}>{Math.round(criticality * 100)}%</span>
                                </div>
                                <div style={{ height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                                  <div style={{ width: `${criticality * 100}%`, height: '100%', background: 'var(--accent-orange)' }} />
                                </div>
                              </div>
                            </div>
                            <div style={{ marginTop: '1rem', padding: '0.5rem', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.02)', borderRadius: '4px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              <strong>分析理由：</strong>{featureRationale}
                            </div>
                          </div>

                          {/* 雇员并发竞标情况 */}
                          <div className="detail-card">
                            <div className="detail-card-title">🤖 智能雇员并发竞标诊断</div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
                              {task.decisions?.map((dec: any) => {
                                const matchedEmp = employees.find(e => e.id === dec.employeeId || e.slug === dec.employeeId);
                                const isWinner = dec.employeeId === winningBid?.employeeId;
                                const isMatching = dec.confidenceScore > 0;

                                return (
                                  <div key={dec.id} style={{ display: 'flex', flexDirection: 'column', padding: '0.5rem', background: 'rgba(0,0,0,0.15)', border: isWinner ? '1px solid rgba(168,85,247,0.3)' : '1px solid rgba(255,255,255,0.02)', borderRadius: '6px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                                      <span style={{ fontWeight: 650, color: isWinner ? 'var(--accent-purple)' : '#fff' }}>
                                        {matchedEmp?.name || dec.employeeId} {isWinner && "👑"}
                                      </span>
                                      <span style={{ fontWeight: 700, color: isMatching ? 'var(--accent-green)' : '#ef4444' }}>
                                        竞标分: {dec.confidenceScore}
                                      </span>
                                    </div>
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                      {dec.rationale}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* 工具审计日志 */}
                          <div className="detail-card">
                            <div className="detail-card-title">🛡️ 沙盒工具调用追踪 (Trace Logs)</div>
                            <div className="action-trace" style={{ marginTop: '0.5rem' }}>
                              {task.actionLogs && task.actionLogs.length > 0 ? (
                                task.actionLogs.map((log: any) => (
                                  <div key={log.id} className="trace-item">
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--accent-blue)', fontWeight: 600 }}>
                                      <span>[API_CALL] {log.toolName}</span>
                                      <span style={{ color: log.status === "SUCCESS" ? "var(--accent-green)" : "#ef4444" }}>
                                        {log.status}
                                      </span>
                                    </div>
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: '0.25rem 0' }}>
                                      入参: <code>{log.inputParams}</code>
                                    </div>
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                      出参: <code>{log.outputResult}</code>
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem 0' }}>
                                  此任务无外部 API 触发或未到执行阶段。
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* 成果交付与解锁 */}
                        <div style={{ marginTop: '1.5rem' }}>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
                            📦 业务工作最终交付成果
                          </div>

                          {task.deliverables?.map((deliv: any) => (
                            <div key={deliv.id} className="deliverable-box">
                              {deliv.isEncrypted ? (
                                <>
                                  {/* 加密时渲染的软渐变边缘遮罩 */}
                                  <div className="deliverable-masked" style={{ pointerEvents: 'none' }}>
                                    <pre className="deliverable-content">
                                      {deliv.content || `密文交付成果：[${deliv.title}]\n本文件包含智能体自主生成的邮件、采购单和订单审批。已被企业主管稳健型安全策略拦截并加密。支付或人工放行后以明文发送。`}
                                    </pre>
                                  </div>

                                  <div className="unlock-overlay">
                                    <div className="unlock-title">🔒 交付成果已被稳健型策略安全拦截加密</div>
                                    <div className="unlock-desc">
                                      该智能体设置为稳健性策略，此任务属于敏感采购/重要回复，需要主管放行或支付 1.0 USDT 解锁以自动外发。
                                    </div>
                                    <button
                                      onClick={() => handleUnlockDeliverable(deliv.id, task.id)}
                                      disabled={unlockingId === deliv.id}
                                      className="btn-unlock"
                                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                                    >
                                      {unlockingId === deliv.id ? (
                                        <>
                                          <span className="spinner" style={{
                                            display: 'inline-block',
                                            width: 10,
                                            height: 10,
                                            border: '2px solid rgba(255,255,255,0.3)',
                                            borderTopColor: '#fff',
                                            borderRadius: '50%',
                                            animation: 'spin 1s linear infinite'
                                          }} />
                                          <span>Stripe 正在记账...</span>
                                        </>
                                      ) : (
                                        <span>💳 通过 Stripe 模拟清算并自动发送</span>
                                      )}
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem', marginBottom: '0.5rem' }}>
                                    <span>分发状态：已放行发送完毕</span>
                                    <span>引擎：{deliv.generatedBy || 'Aetherius-R1'}</span>
                                  </div>
                                  <pre className="deliverable-content">{deliv.content}</pre>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer style={{ borderTop: '1px solid var(--border-color)', padding: '2rem 1.5rem', textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
        © 2026 Aetherius AI Employees Platform. 生产环境设计，可插拔业务引擎。
      </footer>

      {/* 注入旋转动画样式 */}
      <style jsx global>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
