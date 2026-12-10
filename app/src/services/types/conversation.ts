export interface Conversation {
  id: string
  agentId: string
  agentName: string
  userId: string
  /** 展示用用户名（Mock/列表页使用） */
  userName?: string
  status: 'active' | 'completed' | 'failed'
  turnCount: number
  tokenUsage: number
  cost: number
  /** 总耗时（秒） */
  duration: number
  /** 满意度评分 1-5；null/undefined 表示未评价 */
  satisfaction?: number | null
  /** 状态为 error 时的失败原因 */
  errorMessage?: string
  tags?: string[]
  startedAt: string
  endedAt?: string
}

export interface ConversationDetail extends Conversation {
  turns: ConversationTurn[]
  annotation?: ConversationAnnotation
}

export interface ToolCallRecord {
  toolId: string
  toolName: string
  input: unknown
  output: unknown
  duration: number
  status: 'success' | 'failure'
}

export interface ConversationTurn {
  id: string
  /** 所属对话 ID */
  conversationId?: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  /** 该轮 Token 数 */
  tokenCount?: number
  toolCalls?: ToolCallRecord[]
  trace?: TurnTrace
}

export interface TurnTrace {
  steps: TraceStep[]
  inputTokens: number
  outputTokens: number
  totalDuration: number
  model: string
}

export interface TraceStepTokenUsage {
  prompt: number
  completion: number
  total: number
}

export interface TraceStepMetadata {
  toolId?: string
  toolName?: string
  knowledgeBaseId?: string
  topK?: number
  [key: string]: string | number | boolean | null | undefined
}

export interface TraceStep {
  id: string
  /** 所属轮次 ID */
  turnId?: string
  type: 'receive' | 'retrieval' | 'tool' | 'prompt_build' | 'llm' | 'response'
  name: string
  input?: unknown
  output?: unknown
  startTime?: string
  endTime?: string
  duration: number
  tokenUsage?: TraceStepTokenUsage
  status?: 'success' | 'failure'
  metadata?: TraceStepMetadata
}

export interface ConversationAnnotation {
  rating: number
  tags: string[]
  notes: string
  annotatedBy: string
  annotatedAt: string
}
