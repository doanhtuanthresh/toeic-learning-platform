import { env } from '../config/env.js';

export interface ExplanationContext {
  questionPrompt: string;
  part: number;
  selectedOption: string | null;
  correctOption: string;
  options: Array<{ label: string; content: string }>;
  storedSummary?: string | null;
  storedDistractorAnalysis?: Record<string, string> | null;
  grammarNote?: string | null;
  vocabularyNote?: string | null;
  viSummary?: string | null;
}

export interface AIExplanationResult {
  provider: string;
  whyWrong: string;
  comparison: string;
  grammarRuleVi: string;
  recommendedFocus: string;
}

export interface AIExplanationProvider {
  name: string;
  generate(ctx: ExplanationContext): Promise<AIExplanationResult>;
}

/**
 * Deterministic, zero-cost fallback provider using structured question metadata.
 * External AI providers (e.g., Gemini, OpenAI) can implement AIExplanationProvider
 * and be registered when AI_EXPLANATION_ENABLED=true.
 */
class StructuredFallbackProvider implements AIExplanationProvider {
  name = 'structured-local';

  async generate(ctx: ExplanationContext): Promise<AIExplanationResult> {
    const selectedText =
      ctx.options.find((o) => o.label === ctx.selectedOption)?.content ??
      'No answer selected';
    const correctText =
      ctx.options.find((o) => o.label === ctx.correctOption)?.content ?? '';

    const distractorReason =
      ctx.selectedOption && ctx.storedDistractorAnalysis?.[ctx.selectedOption]
        ? ctx.storedDistractorAnalysis[ctx.selectedOption]
        : ctx.selectedOption
          ? `Option (${ctx.selectedOption}) does not satisfy the context or grammar required by Part ${ctx.part}.`
          : 'You left this question unanswered.';

    return {
      provider: this.name,
      whyWrong: distractorReason,
      comparison: `Selected (${ctx.selectedOption ?? '-'}): "${selectedText}" vs. Correct (${ctx.correctOption}): "${correctText}". ${ctx.storedSummary ?? ''}`.trim(),
      grammarRuleVi:
        ctx.viSummary ||
        ctx.grammarNote ||
        `Xem lại cấu trúc ngữ pháp và từ vựng trọng tâm của Part ${ctx.part}.`,
      recommendedFocus:
        ctx.vocabularyNote ||
        ctx.grammarNote ||
        `Practice more TOEIC Part ${ctx.part} questions with similar patterns.`,
    };
  }
}

export class AIExplanationService {
  private provider: AIExplanationProvider;

  constructor() {
    // Future: swap in external provider when env.aiExplanationEnabled && env.aiApiKey
    this.provider = new StructuredFallbackProvider();
  }

  async explainMistake(ctx: ExplanationContext): Promise<AIExplanationResult> {
    return this.provider.generate(ctx);
  }

  getStatus() {
    return {
      enabled: env.aiExplanationEnabled,
      activeProvider: this.provider.name,
    };
  }
}

export const aiExplanationService = new AIExplanationService();
