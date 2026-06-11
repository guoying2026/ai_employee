import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { InternalController } from './controllers/internal.controller';
import { EmployeeController } from './controllers/employee.controller';
import { PrismaService } from './prisma/prisma.service';
import { EmployeeEngineService } from './services/employee-engine.service';
import { PaymentRegistryService } from './services/payment-registry.service';
import { StripePaymentProvider } from './services/stripe-payment.provider';
import { TronPaymentProvider } from './services/tron-payment.provider';
import { LlmService } from './services/llm.service';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [
    AppController,
    EmployeeController,
    InternalController,
  ],
  providers: [
    AppService,
    PrismaService,
    LlmService,
    StripePaymentProvider,
    TronPaymentProvider,
    PaymentRegistryService,
    EmployeeEngineService,
  ],
})
export class AppModule {}
