import 'dotenv/config';
const baseUrl = process.env.APP_URL ?? 'http://localhost:3002';

const steps = [
  '/api/internal/ingest',
  '/api/internal/signals/analyze',
  '/api/internal/employees/bid',
  '/api/internal/queue/dispatch',
  '/api/internal/execution/run',
];

async function main() {
  console.log('=== 启动 AI 员工自动化 Pipeline 管线 ===');
  for (const step of steps) {
    console.log(`[步骤] 正在触发: ${step}...`);
    try {
      const response = await fetch(`${baseUrl}${step}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: '{}',
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`${step} 执行失败: ${response.status} - ${body}`);
      }

      const data = await response.json();
      console.log(`[成功] ${step} 返回结果:\n`, JSON.stringify(data, null, 2));
    } catch (error: any) {
      console.error(`[异常] 步骤 ${step} 遇到错误:`, error.message);
      process.exitCode = 1;
      return;
    }
  }
  console.log('=== AI 员工自动化 Pipeline 管线执行完成 ===');
}

main().catch((error) => {
  console.error('Pipeline 运行崩溃：', error);
  process.exitCode = 1;
});
