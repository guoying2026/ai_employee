import { Injectable, Logger } from '@nestjs/common';
import { PaymentProvider, PaymentVerifyResult } from './payment-provider.interface';
import { StripePaymentProvider } from './stripe-payment.provider';
import { TronPaymentProvider } from './tron-payment.provider';

@Injectable()
export class PaymentRegistryService {
  private readonly logger = new Logger(PaymentRegistryService.name);
  private readonly providers = new Map<string, PaymentProvider>();

  constructor(
    private readonly stripeProvider: StripePaymentProvider,
    private readonly tronProvider: TronPaymentProvider,
  ) {
    this.providers.set(stripeProvider.name, stripeProvider);
    this.providers.set(tronProvider.name, tronProvider);
    this.logger.log(`Initialized PaymentRegistry with providers: ${Array.from(this.providers.keys()).join(', ')}`);
  }

  getProvider(method: string): PaymentProvider {
    const key = method.toLowerCase();
    const provider = this.providers.get(key);
    if (!provider) {
      throw new Error(`Unsupported payment method: ${method}. Active channels are 'stripe' or 'tron-usdt'.`);
    }
    return provider;
  }

  async verify(method: string, txRef: string, expectedAmountUsd: number): Promise<PaymentVerifyResult> {
    const provider = this.getProvider(method);
    return await provider.verifyPayment(txRef, expectedAmountUsd);
  }
}
