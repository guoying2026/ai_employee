import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

type GenerateTextParams = {
  messages: ChatMessage[];
  temperature?: number;
};

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.resolveToken() && this.resolveBaseUrl());
  }

  getProviderName(): string {
    return 'deepseek';
  }

  getModel(): string {
    return (
      this.configService.get<string>('DEEPSEEK_MODEL') ??
      'deepseek-chat'
    );
  }

  async generateText({ messages, temperature = 0.2 }: GenerateTextParams): Promise<string | null> {
    if (!this.isConfigured()) {
      this.logger.warn('DeepSeek API is not configured. Returning fallback mock response.');
      return null;
    }

    const token = this.resolveToken();
    const model = this.getModel();

    try {
      const response = await axios.post(
        `${this.resolveBaseUrl()}/chat/completions`,
        {
          model,
          messages,
          temperature,
          max_tokens: 4000,
          stream: false,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
          timeout: 60_000,
        },
      );

      return response.data?.choices?.[0]?.message?.content?.trim() ?? null;
    } catch (error: any) {
      this.logger.error(`LLM generation failed: ${error?.response?.data ? JSON.stringify(error.response.data) : error?.message}`);
      return null;
    }
  }

  async generateMarkdown(params: GenerateTextParams): Promise<string | null> {
    const content = await this.generateText(params);
    return (
      content
        ?.replace(/^```(?:markdown|md)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim() ?? null
    );
  }

  private resolveToken(): string {
    return this.configService.get<string>('DEEPSEEK_API_KEY') ?? '';
  }

  private resolveBaseUrl(): string {
    return this.configService.get<string>('DEEPSEEK_BASE_URL') ?? 'https://api.deepseek.com';
  }
}
