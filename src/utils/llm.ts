/**
 * LLM调用封装 - 支持DeepSeek/通义千问/OpenAI
 * @module utils/llm
 */

import axios from 'axios';

export interface LLMConfig {
  provider: 'deepseek' | 'qwen' | 'openai';
  apiKey: string;
  baseURL?: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
}

export interface LLMResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * 调用大模型API
 * @param messages 对话消息列表
 * @param config LLM配置
 * @returns 模型回复内容
 */
export async function callLLM(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  config?: Partial<LLMConfig>
): Promise<LLMResponse> {
  const cfg: LLMConfig = {
    provider: (process.env.LLM_PROVIDER as 'deepseek') || 'deepseek',
    apiKey: process.env.LLM_API_KEY || '',
    model: process.env.LLM_MODEL || 'deepseek-chat',
    temperature: 0.7,
    maxTokens: 2048,
    ...config
  };

  if (!cfg.apiKey) {
    throw new Error('LLM API Key 未配置，请设置环境变量 LLM_API_KEY');
  }

  const baseURLs: Record<string, string> = {
    deepseek: 'https://api.deepseek.com',
    qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    openai: 'https://api.openai.com/v1'
  };

  const baseURL = cfg.baseURL || baseURLs[cfg.provider] || baseURLs.deepseek;

  try {
    const response = await axios.post(
      `${baseURL}/chat/completions`,
      {
        model: cfg.model,
        messages,
        temperature: cfg.temperature,
        max_tokens: cfg.maxTokens,
        response_format: { type: 'text' }
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${cfg.apiKey}`
        },
        timeout: 30000
      }
    );

    const choice = response.data.choices?.[0];
    if (!choice) {
      throw new Error('LLM返回格式异常');
    }

    return {
      content: choice.message?.content || '',
      usage: response.data.usage ? {
        promptTokens: response.data.usage.prompt_tokens,
        completionTokens: response.data.usage.completion_tokens,
        totalTokens: response.data.usage.total_tokens
      } : undefined
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const msg = error.response?.data?.error?.message || error.message;
      if (status === 401) throw new Error(`LLM API Key 无效: ${msg}`);
      if (status === 429) throw new Error(`LLM API 请求过于频繁: ${msg}`);
      throw new Error(`LLM API 错误 (${status}): ${msg}`);
    }
    throw error;
  }
}

/**
 * 调用LLM并尝试解析JSON
 * @param messages 对话消息
 * @param config LLM配置
 * @returns 解析后的JSON对象
 */
export async function callLLMJSON<T>(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  config?: Partial<LLMConfig>
): Promise<T> {
  // 在系统提示中强制要求JSON输出
  const sysIdx = messages.findIndex(m => m.role === 'system');
  const jsonHint = '你必须严格输出JSON格式，不要包含任何markdown代码块标记或其他解释文字。';
  if (sysIdx >= 0) {
    messages[sysIdx].content += '\n' + jsonHint;
  } else {
    messages.unshift({ role: 'system', content: jsonHint });
  }

  const res = await callLLM(messages, config);
  let content = res.content.trim();

  // 去除可能的markdown代码块
  if (content.startsWith('```json')) {
    content = content.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (content.startsWith('```')) {
    content = content.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  try {
    return JSON.parse(content) as T;
  } catch (e) {
    throw new Error(`LLM返回内容JSON解析失败: ${content.substring(0, 200)}`);
  }
}
