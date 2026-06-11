export interface PaymentVerifyResult {
  success: boolean;
  amountPaidUsd: number;      // 统一转换为美元金额计入系统
  senderRef: string;          // 付款人标识（钱包地址或 Stripe Customer ID）
  txHash?: string;            // 交易凭证/流水号
  errorMessage?: string;
}

export interface PaymentProvider {
  name: string; // 'stripe' | 'tron-usdt'
  
  // 生成支付二维码、网页会话 URL 等发起支付所需的数据
  getPaymentInfo(deliverableId: string, amountUsd: number): Promise<any>;
  
  // 校验具体流水号
  verifyPayment(txRef: string, expectedAmountUsd: number): Promise<PaymentVerifyResult>;
}
