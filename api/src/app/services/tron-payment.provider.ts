import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { PaymentProvider, PaymentVerifyResult } from './payment-provider.interface';

@Injectable()
export class TronPaymentProvider implements PaymentProvider {
  name = 'tron-usdt';
  private readonly logger = new Logger(TronPaymentProvider.name);

  /** Default Nile testnet USDT TRC-20 contract */
  private readonly USDT_CONTRACT = 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf';

  /** Default platform receiving wallet */
  private readonly PLATFORM_WALLET = 'TKxJ4WDH5PBfXyRi9JDeSg6XLKhkM25xkN';

  private readonly TRONGRID_BASE = 'https://nile.trongrid.io/v1';

  constructor(private readonly configService: ConfigService) {}

  getReceivingWallet(): string {
    return this.configService.get<string>('TRON_PLATFORM_WALLET') ?? this.PLATFORM_WALLET;
  }

  getUsdtContract(): string {
    return this.configService.get<string>('TRON_USDT_CONTRACT') ?? this.USDT_CONTRACT;
  }

  getApiBaseUrl(): string {
    return this.configService.get<string>('TRON_API_BASE_URL') ?? this.TRONGRID_BASE;
  }

  async getPaymentInfo(deliverableId: string, amountUsd: number): Promise<any> {
    const explorerBase = this.configService.get<string>('TRON_EXPLORER_BASE_URL') ?? 'https://nile.tronscan.org/#/address';
    
    return {
      provider: this.name,
      network: this.configService.get<string>('TRON_NETWORK_LABEL') ?? 'TRON Nile Testnet',
      networkCode: this.configService.get<string>('TRON_NETWORK_CODE') ?? 'tron-nile-testnet',
      receivingWallet: this.getReceivingWallet(),
      tokenSymbol: 'USDT (TRC-20)',
      contractAddress: this.getUsdtContract(),
      amountUsd,
      requiredAmountSun: amountUsd * 1_000_000,
      paymentMemo: `unlock:${deliverableId}`,
      explorerUrl: `${explorerBase}/${this.getReceivingWallet()}`,
      faucetUrl: this.configService.get<string>('TRON_FAUCET_URL') ?? 'https://nileex.io/join/getJoinPage',
    };
  }

  async verifyPayment(txHash: string, expectedAmountUsd: number): Promise<PaymentVerifyResult> {
    try {
      this.logger.log(`Verifying TRON Nile Tx: ${txHash} for expected $${expectedAmountUsd}`);
      const url = `${this.getApiBaseUrl()}/transactions/${txHash}`;
      const resp = await axios.get(url, {
        timeout: 15_000,
        headers: { Accept: 'application/json' },
      });

      const tx = resp.data?.data?.[0];
      if (!tx) {
        return {
          success: false,
          amountPaidUsd: 0,
          senderRef: '',
          errorMessage: `Transaction ${txHash} not found on TRON network.`,
        };
      }

      // Check SUCCESS status
      const receipt = tx.ret?.[0];
      if (receipt?.contractRet !== 'SUCCESS') {
        return {
          success: false,
          amountPaidUsd: 0,
          senderRef: '',
          errorMessage: `Transaction status is: ${receipt?.contractRet ?? 'UNKNOWN'}`,
        };
      }

      // Must be TriggerSmartContract (TRC-20 transfer)
      const contractType = tx.raw_data?.contract?.[0]?.type;
      if (contractType !== 'TriggerSmartContract') {
        return {
          success: false,
          amountPaidUsd: 0,
          senderRef: '',
          errorMessage: `Not a TRC-20 smart contract call (type: ${contractType})`,
        };
      }

      const contractValue = tx.raw_data?.contract?.[0]?.parameter?.value;
      const contractAddress = this.fromHexAddress(contractValue?.contract_address ?? '');

      // Check token contract matches
      if (contractAddress.toLowerCase() !== this.getUsdtContract().toLowerCase()) {
        return {
          success: false,
          amountPaidUsd: 0,
          senderRef: '',
          errorMessage: `Wrong token contract: ${contractAddress}. Expected configured USDT contract.`,
        };
      }

      // Decode transfer(address,uint256) — selector: a9059cbb
      const data: string = contractValue?.data ?? '';
      if (!data.startsWith('a9059cbb')) {
        return {
          success: false,
          amountPaidUsd: 0,
          senderRef: '',
          errorMessage: 'Transaction is not a transfer() call.',
        };
      }

      const recipientHex = '41' + data.slice(32, 72);
      const recipientAddr = this.fromHexAddress(recipientHex);
      const amountHex = data.slice(72, 136);
      const amountSun = parseInt(amountHex, 16);
      const amountPaidUsd = amountSun / 1_000_000;

      // Verify recipient address
      if (recipientAddr.toLowerCase() !== this.getReceivingWallet().toLowerCase()) {
        return {
          success: false,
          amountPaidUsd: 0,
          senderRef: '',
          errorMessage: `Wrong recipient: ${recipientAddr}. Expected platform wallet.`,
        };
      }

      // Verify paid amount matches expected amount
      if (amountPaidUsd < expectedAmountUsd) {
        return {
          success: false,
          amountPaidUsd,
          senderRef: '',
          errorMessage: `Insufficient amount paid: received ${amountPaidUsd} USDT, expected ${expectedAmountUsd} USDT`,
        };
      }

      const ownerAddress = this.fromHexAddress(
        contractValue?.owner_address ?? tx.raw_data?.contract?.[0]?.owner_address ?? '',
      );

      return {
        success: true,
        amountPaidUsd,
        senderRef: ownerAddress,
        txHash,
      };
    } catch (err: any) {
      return {
        success: false,
        amountPaidUsd: 0,
        senderRef: '',
        errorMessage: `TRON validation failed: ${err.message}`,
      };
    }
  }

  private fromHexAddress(hex: string): string {
    if (!hex) return '';
    const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
    const padded = clean.length === 40 ? '41' + clean : clean;
    return padded; // Hex format address is sufficient for database record and comparison
  }
}
