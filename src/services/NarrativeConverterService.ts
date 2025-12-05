import OpenAI from 'openai';
import type { ParsedMessage, ComicDialogue, Emotion } from '@/types';

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface NarrativeRequest {
  messages: ParsedMessage[];
  context?: string;
}

export interface ConversionOptions {
  maxWordsPerPanel?: number;
  batchSize?: number;
  rateLimitMs?: number;
}

// ============================================================================
// Error Classes
// ============================================================================

export class NarrativeConverterError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'NarrativeConverterError';
  }
}

export class LLMError extends NarrativeConverterError {
  constructor(message: string, details?: unknown) {
    super(message, 'LLM_ERROR', details);
  }
}

export class ParseError extends NarrativeConverterError {
  constructor(message: string, details?: unknown) {
    super(message, 'PARSE_ERROR', details);
  }
}

// ============================================================================
// Narrative Converter Service
// ============================================================================

export class NarrativeConverterService {
  private openaiClient: OpenAI | null = null;
  private readonly maxWordsPerPanel: number;
  private readonly batchSize: number;
  private readonly rateLimitMs: number;
  private lastRequestTime: number = 0;

  constructor(options: ConversionOptions = {}) {
    this.maxWordsPerPanel = options.maxWordsPerPanel || 50;
    this.batchSize = options.batchSize || 10;
    this.rateLimitMs = options.rateLimitMs || 3000; // 3 seconds per batch
  }

  /**
   * Lazy-initialize OpenAI client
   */
  private getOpenAIClient(): OpenAI {
    if (!this.openaiClient) {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) {
        throw new LLMError('OpenAI API key not configured');
      }
      this.openaiClient = new OpenAI({ apiKey });
    }
    return this.openaiClient;
  }

  /**
   * Apply rate limiting between requests
   */
  private async applyRateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimitMs) {
      const waitTime = this.rateLimitMs - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * Build LLM prompt for comic dialogue conversion
   */
  private buildPrompt(messages: ParsedMessage[], context?: string): string {
    const contextSection = context ? `Context: ${context}\n\n` : '';
    
    const messagesText = messages.map((msg, index) => {
      let msgText = `[Message ${index + 1}] ${msg.username}: ${msg.content}`;
      
      // Add code block indicators
      if (msg.codeBlocks && msg.codeBlocks.length > 0) {
        msgText += ` [Contains ${msg.codeBlocks.length} code block(s)]`;
      }
      
      return msgText;
    }).join('\n');
    
    return `You are converting chat messages into comic book dialogue.

${contextSection}Rules:
- Keep dialogue under ${this.maxWordsPerPanel} words per panel
- Maintain the speaker's intent and meaning
- Use comic-appropriate language (speech bubbles, not prose)
- Identify emotional tone: neutral, happy, angry, surprised, sad
- Preserve technical terms but make them readable
- Combine consecutive messages from same person when under ${this.maxWordsPerPanel} words total
- For code references, use simplified descriptions like "the authentication code" instead of full code
- Return JSON array with this exact format for each message:
  {
    "messageId": "original message ID",
    "dialogue": "comic-appropriate dialogue text",
    "narrativeBox": "optional narrator text for context",
    "emotion": "neutral|happy|angry|surprised|sad",
    "shouldCombineWithNext": true/false
  }

Messages to convert:
${messagesText}

Return ONLY a valid JSON array, no additional text or markdown formatting.`;
  }

  /**
   * Parse LLM response into ComicDialogue objects
   */
  private parseResponse(response: string, messageIds: string[]): ComicDialogue[] {
    try {
      // Extract JSON from response (handle cases where LLM adds extra text or markdown)
      let jsonText = response.trim();
      
      // Remove markdown code blocks if present
      if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
      }
      
      // Find JSON array
      const jsonMatch = jsonText.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new ParseError('No JSON array found in LLM response', { response });
      }
      
      const parsed = JSON.parse(jsonMatch[0]) as unknown[];
      
      // Validate and transform each dialogue object
      const dialogues: ComicDialogue[] = parsed.map((item: unknown, index: number) => {
        if (typeof item !== 'object' || item === null) {
          throw new ParseError(`Invalid dialogue object at index ${index}`, { item });
        }
        
        const itemObj = item as Record<string, unknown>;
        
        // Validate required fields
        const messageId = typeof itemObj.messageId === 'string' 
          ? itemObj.messageId 
          : messageIds[index];
        
        const dialogue = typeof itemObj.dialogue === 'string' 
          ? itemObj.dialogue 
          : '';
        
        if (!dialogue) {
          throw new ParseError(`Missing dialogue text at index ${index}`, { item });
        }
        
        // Validate emotion
        const emotion = this.validateEmotion(itemObj.emotion);
        
        // Extract optional fields
        const narrativeBox = typeof itemObj.narrativeBox === 'string' 
          ? itemObj.narrativeBox 
          : undefined;
        
        const shouldCombineWithNext = typeof itemObj.shouldCombineWithNext === 'boolean'
          ? itemObj.shouldCombineWithNext
          : false;
        
        return {
          messageId,
          dialogue,
          narrativeBox,
          emotion,
          shouldCombineWithNext,
        };
      });
      
      return dialogues;
    } catch (error) {
      if (error instanceof ParseError) {
        throw error;
      }
      throw new ParseError(
        `Failed to parse LLM response: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { response, error }
      );
    }
  }

  /**
   * Validate and normalize emotion value
   */
  private validateEmotion(value: unknown): Emotion {
    const validEmotions: Emotion[] = ['neutral', 'happy', 'angry', 'surprised', 'sad'];
    
    if (typeof value === 'string' && validEmotions.includes(value as Emotion)) {
      return value as Emotion;
    }
    
    return 'neutral'; // Default fallback
  }

  /**
   * Count words in a string
   */
  private countWords(text: string): number {
    return text.trim().split(/\s+/).length;
  }

  /**
   * Enforce word limit on dialogue
   */
  private enforceWordLimit(dialogue: string): string {
    const words = dialogue.trim().split(/\s+/);
    
    if (words.length <= this.maxWordsPerPanel) {
      return dialogue;
    }
    
    // Truncate to word limit and add ellipsis
    return words.slice(0, this.maxWordsPerPanel).join(' ') + '...';
  }

  /**
   * Detect emotion from dialogue text
   * Uses keyword matching and punctuation analysis
   */
  private detectEmotion(text: string): Emotion {
    const lowerText = text.toLowerCase();
    
    // Happy indicators
    const happyKeywords = ['haha', 'lol', 'great', 'awesome', 'love', 'thanks', 'perfect', 'excellent', 'nice', 'good'];
    const hasHappyKeyword = happyKeywords.some(keyword => lowerText.includes(keyword));
    const hasExclamation = text.includes('!') && !text.includes('?');
    
    if (hasHappyKeyword || (hasExclamation && !lowerText.includes('no') && !lowerText.includes('not'))) {
      return 'happy';
    }
    
    // Angry indicators
    const angryKeywords = ['damn', 'wtf', 'stupid', 'hate', 'angry', 'annoying', 'terrible', 'worst', 'broken', 'bug'];
    const hasAngryKeyword = angryKeywords.some(keyword => lowerText.includes(keyword));
    const hasMultipleExclamations = (text.match(/!/g) || []).length > 1;
    
    if (hasAngryKeyword || hasMultipleExclamations) {
      return 'angry';
    }
    
    // Surprised indicators
    const surprisedKeywords = ['wow', 'whoa', 'really', 'seriously', 'what', 'omg', 'wait'];
    const hasSurprisedKeyword = surprisedKeywords.some(keyword => lowerText.includes(keyword));
    const hasQuestionExclamation = text.includes('?!') || text.includes('!?');
    
    if (hasSurprisedKeyword || hasQuestionExclamation) {
      return 'surprised';
    }
    
    // Sad indicators
    const sadKeywords = ['sad', 'sorry', 'unfortunately', 'failed', 'error', 'problem', 'issue', 'wrong'];
    const hasSadKeyword = sadKeywords.some(keyword => lowerText.includes(keyword));
    
    if (hasSadKeyword) {
      return 'sad';
    }
    
    return 'neutral';
  }

  /**
   * Combine consecutive messages from the same user
   * Only combines if total word count is under the limit
   */
  private combineConsecutiveMessages(messages: ParsedMessage[]): ParsedMessage[] {
    if (messages.length === 0) {
      return [];
    }
    
    const combined: ParsedMessage[] = [];
    let currentGroup: ParsedMessage[] = [messages[0]];
    
    for (let i = 1; i < messages.length; i++) {
      const current = messages[i];
      const previous = messages[i - 1];
      
      // Check if messages are from same user and within time proximity (5 minutes)
      const sameUser = current.userId === previous.userId;
      const timeDiff = current.timestamp.getTime() - previous.timestamp.getTime();
      const withinTimeWindow = timeDiff < 5 * 60 * 1000; // 5 minutes
      
      if (sameUser && withinTimeWindow) {
        currentGroup.push(current);
      } else {
        // Process current group
        if (currentGroup.length > 1) {
          const combinedMessage = this.mergeMessages(currentGroup);
          combined.push(combinedMessage);
        } else {
          combined.push(currentGroup[0]);
        }
        
        // Start new group
        currentGroup = [current];
      }
    }
    
    // Process final group
    if (currentGroup.length > 1) {
      const combinedMessage = this.mergeMessages(currentGroup);
      combined.push(combinedMessage);
    } else {
      combined.push(currentGroup[0]);
    }
    
    return combined;
  }

  /**
   * Merge multiple messages into one
   */
  private mergeMessages(messages: ParsedMessage[]): ParsedMessage {
    const combinedContent = messages.map(m => m.content).join(' ');
    const wordCount = this.countWords(combinedContent);
    
    // If combined content exceeds word limit, don't combine
    if (wordCount > this.maxWordsPerPanel) {
      return messages[0]; // Return first message only
    }
    
    // Combine all code blocks
    const allCodeBlocks = messages
      .flatMap(m => m.codeBlocks || [])
      .filter(cb => cb !== undefined);
    
    // Combine all reactions
    const allReactions = messages
      .flatMap(m => m.reactions || [])
      .filter(r => r !== undefined);
    
    return {
      ...messages[0],
      id: messages.map(m => m.id).join('+'), // Combined ID
      content: combinedContent,
      codeBlocks: allCodeBlocks.length > 0 ? allCodeBlocks : undefined,
      reactions: allReactions.length > 0 ? allReactions : undefined,
    };
  }

  /**
   * Preserve technical terms and code references
   * Simplifies code blocks while maintaining context
   */
  private preserveTechnicalTerms(message: ParsedMessage): string {
    let content = message.content;
    
    // If message has code blocks, add simplified references
    if (message.codeBlocks && message.codeBlocks.length > 0) {
      const codeRefs = message.codeBlocks.map((cb, index) => {
        const lang = cb.language || 'code';
        return `[${lang} snippet ${index + 1}]`;
      }).join(', ');
      
      // Append code references if not already mentioned
      if (!content.toLowerCase().includes('code')) {
        content += ` (includes ${codeRefs})`;
      }
    }
    
    return content;
  }

  /**
   * Optimize dialogue for comic format
   * Applies all optimization rules: word limits, message combination, technical term preservation
   */
  private optimizeDialogue(messages: ParsedMessage[]): ParsedMessage[] {
    // Step 1: Combine consecutive messages from same user
    const combined = this.combineConsecutiveMessages(messages);
    
    // Step 2: Preserve technical terms and simplify code references
    const optimized = combined.map(msg => ({
      ...msg,
      content: this.preserveTechnicalTerms(msg),
    }));
    
    return optimized;
  }

  /**
   * Convert chat messages to comic dialogue using LLM
   * Processes messages in batches with rate limiting
   */
  async convertToDialogue(request: NarrativeRequest): Promise<ComicDialogue[]> {
    const { messages, context } = request;
    
    if (messages.length === 0) {
      return [];
    }
    
    // Optimize messages before conversion
    const optimizedMessages = this.optimizeDialogue(messages);
    
    const allDialogues: ComicDialogue[] = [];
    
    // Process messages in batches
    for (let i = 0; i < optimizedMessages.length; i += this.batchSize) {
      const batch = optimizedMessages.slice(i, i + this.batchSize);
      
      // Apply rate limiting (except for first batch)
      if (i > 0) {
        await this.applyRateLimit();
      }
      
      try {
        // Build prompt for this batch
        const prompt = this.buildPrompt(batch, context);
        
        // Get OpenAI client
        const openai = this.getOpenAIClient();
        
        // Call OpenAI API
        const completion = await openai.chat.completions.create({
          model: 'gpt-4',
          messages: [
            {
              role: 'system',
              content: 'You are a comic book dialogue expert. Convert chat messages into comic-appropriate dialogue. Always respond with valid JSON only.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 2000,
        });
        
        // Extract response
        const responseText = completion.choices[0]?.message?.content;
        if (!responseText) {
          throw new LLMError('No response from LLM');
        }
        
        // Parse response into structured format
        const messageIds = batch.map(m => m.id);
        const dialogues = this.parseResponse(responseText, messageIds);
        
        // Enforce word limits and detect emotions
        const optimizedDialogues = dialogues.map(d => {
          const limitedDialogue = this.enforceWordLimit(d.dialogue);
          const detectedEmotion = d.emotion === 'neutral' 
            ? this.detectEmotion(limitedDialogue) 
            : d.emotion;
          
          return {
            ...d,
            dialogue: limitedDialogue,
            emotion: detectedEmotion,
          };
        });
        
        allDialogues.push(...optimizedDialogues);
        
      } catch (error) {
        if (error instanceof NarrativeConverterError) {
          throw error;
        }
        
        if (error instanceof OpenAI.APIError) {
          throw new LLMError(
            `OpenAI API error: ${error.message}`,
            { status: error.status, type: error.type }
          );
        }
        
        throw new LLMError(
          `Unexpected error during conversion: ${error instanceof Error ? error.message : 'Unknown error'}`,
          { error }
        );
      }
    }
    
    return allDialogues;
  }
}
