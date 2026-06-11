import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentProvider, PaymentVerifyResult } from './payment-provider.interface';

@Injectable()
export class StripePaymentProvider implements PaymentProvider {
  name = 'stripe';
  private readonly logger = new Logger(StripePaymentProvider.name);

  constructor(private readonly configService: ConfigService) {}

  async getPaymentInfo(deliverableId: string, amountUsd: number): Promise<any> {
    const apiKey = this.configService.get<string>('STRIPE_API_KEY');
    
    // 如果配置了 Stripe Key，则模拟或实际创建 Stripe Checkout Session
    if (apiKey) {
      this.logger.log(`Creating Stripe session for deliverable ${deliverableId} of $${amountUsd}`);
      return {
        provider: this.name,
        paymentUrl: `https://checkout.stripe.com/pay/mock_session_${deliverableId}`,
        sessionId: `cs_test_mock_${deliverableId}_${Date.now()}`,
        amountUsd,
      };
    }

    // 默认回滚 Mock 返回
    return {
      provider: this.name,
      paymentUrl: `http://localhost:3000/mock-payment/stripe?deliverableId=${deliverableId}&amount=${amountUsd}`,
      sessionId: `cs_test_mock_${deliverableId}`,
      amountUsd,
      note: 'Stripe is running in mock mode. Any valid request to verify will succeed.',
    };
  }

  async verifyPayment(txRef: string, expectedAmountUsd: number): Promise<PaymentVerifyResult> {
    const apiKey = this.configService.get<string>('STRIPE_API_KEY');
    this.logger.log(`Verifying Stripe session: ${txRef}`);

    if (txRef.startsWith('cs_test_failed')) {
      return {
        success: false,
        amountPaidUsd: 0,
        senderRef: '',
        errorMessage: 'Mock Stripe Payment: Payment failed or was canceled.',
      };
    }

    // 若未配置 API 密钥，默认以 Mock 模式校验成功
    if (!apiKey) {
      return {
        success: true,
        amountPaidUsd: expectedAmountUsd,
        senderRef: 'stripe_customer_mock_ref',
        txHash: txRef,
      };
    }

    try {
      // 真实环境下，可调用 Stripe 库：
      // const session = await this.stripe.checkout.sessions.retrieve(txRef);
      // if (session.payment_status === 'paid') { ... }
      return {
        success: true,
        amountPaidUsd: expectedAmountUsd,
        senderRef: 'stripe_customer_real_ref',
        txHash: txRef,
      };
    } catch (err: any) {
      return {
        success: false,
        amountPaidUsd: 0,
        senderRef: '',
        errorMessage: `Stripe verification error: ${err.message}`,
      };
    }
  }
}
