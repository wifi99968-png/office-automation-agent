/**
 * 邮件Skill类型定义
 */

export type EmailCategory = 'task' | 'meeting' | 'notice' | 'general' | 'spam';
export type EmailPriority = 'high' | 'medium' | 'low';

export interface EmailMessage {
  id: string;
  from: string;
  to: string[];
  subject: string;
  body?: string;
  html?: string;
  date: Date;
  attachments?: Array<{
    filename: string;
    contentType: string;
    size: number;
  }>;
}

export interface EmailKeyInfo {
  time: string | null;
  location: string | null;
  tasks: string[];
  deadline: string | null;
}

export interface EmailAnalysisResult {
  category: EmailCategory;
  priority: EmailPriority;
  keyInfo: EmailKeyInfo;
  summary: string;
}
