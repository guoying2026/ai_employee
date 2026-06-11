import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app/app.module';
import { join } from 'path';
import { existsSync } from 'fs';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const globalPrefix = 'api';
  const port = Number(process.env.PORT || 3001);
  const webUrl = process.env.WEB_URL || 'http://localhost:3000';

  app.enableCors({
    origin: [
      webUrl,
      process.env.APP_URL || `http://localhost:${port}`,
    ],
    credentials: true,
  });
  app.setGlobalPrefix(globalPrefix);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('AI Employee Platform API')
    .setDescription('Production-ready API for customizable AI Employees across Manufacturing, Elderly Care, and Hospitality.')
    .setVersion('1.0.0')
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, swaggerDocument);

  // Serve Next.js static export from web/out if available
  const webOutDir = join(__dirname, '..', '..', 'web', 'out');
  if (existsSync(webOutDir)) {
    app.useStaticAssets(webOutDir, { prefix: '/' });
    Logger.log(`Serving static frontend from: ${webOutDir}`);
  }

  await app.listen(port);
  Logger.log(`Application is running on: http://localhost:${port}/${globalPrefix}`);
  Logger.log(`Swagger docs available at: http://localhost:${port}/docs`);
}

bootstrap();
