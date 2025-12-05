import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { NarrativeConverterService, type NarrativeConverterError } from '@/services/NarrativeConverterService';
import type { ParsedMessage } from '@/types';

// Request validation schema
const ConvertRequestSchema = z.object({
  messages: z.array(z.object({
    id: z.string(),
    userId: z.string(),
    username: z.string(),
    content: z.string(),
    timestamp: z.string(),
    isDeleted: z.boolean().optional(),
    threadId: z.string().optional(),
    parentId: z.string().optional(),
    reactions: z.array(z.object({
      emoji: z.string(),
      count: z.number(),
      users: z.array(z.string()),
    })).optional(),
    codeBlocks: z.array(z.object({
      language: z.string().optional(),
      code: z.string(),
      startLine: z.number().optional(),
      endLine: z.number().optional(),
    })).optional(),
  })),
  context: z.string().optional(),
});

type ConvertRequest = z.infer<typeof ConvertRequestSchema>;

// Rate limiting state (in-memory for simplicity)
const rateLimitMap = new Map<string, number>();
const RATE_LIMIT_MS = 3000; // 3 seconds per request

/**
 * Rate limiting middleware
 * Ensures minimum 3 seconds between requests from the same client
 */
function checkRateLimit(clientId: string): boolean {
  const now = Date.now();
  const lastRequest = rateLimitMap.get(clientId);
  
  if (lastRequest && now - lastRequest < RATE_LIMIT_MS) {
    return false;
  }
  
  rateLimitMap.set(clientId, now);
  return true;
}

// Initialize service instance
const narrativeConverter = new NarrativeConverterService({
  maxWordsPerPanel: 50,
  batchSize: 10,
  rateLimitMs: 3000,
});

/**
 * POST /api/narrative/convert
 * Convert chat messages to comic dialogue using LLM
 */
export async function POST(request: NextRequest) {
  try {
    // Check API key configuration
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: 'OpenAI API key not configured' },
        { status: 500 }
      );
    }
    
    // Get client identifier for rate limiting
    const clientId = request.headers.get('x-forwarded-for') || 
                     request.headers.get('x-real-ip') || 
                     'default';
    
    // Apply rate limiting
    if (!checkRateLimit(clientId)) {
      return NextResponse.json(
        { 
          error: 'Rate limit exceeded',
          message: 'Please wait 3 seconds between requests',
          retryAfter: 3
        },
        { status: 429 }
      );
    }
    
    // Parse and validate request body
    const body = await request.json();
    const validatedRequest = ConvertRequestSchema.parse(body);
    
    // Convert request messages to ParsedMessage format
    const parsedMessages: ParsedMessage[] = validatedRequest.messages.map(msg => ({
      id: msg.id,
      userId: msg.userId,
      username: msg.username,
      content: msg.content,
      timestamp: new Date(msg.timestamp),
      threadId: msg.threadId,
      parentId: msg.parentId,
      isDeleted: msg.isDeleted || false,
      reactions: msg.reactions,
      codeBlocks: msg.codeBlocks,
    }));
    
    // Use NarrativeConverterService to convert messages
    const dialogues = await narrativeConverter.convertToDialogue({
      messages: parsedMessages,
      context: validatedRequest.context,
    });
    
    return NextResponse.json({
      success: true,
      dialogues,
      messageCount: parsedMessages.length,
      dialogueCount: dialogues.length,
    });
    
  } catch (error) {
    console.error('Error in narrative conversion:', error);
    
    // Handle validation errors
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { 
          error: 'Invalid request format',
          details: error.issues
        },
        { status: 400 }
      );
    }
    
    // Handle NarrativeConverter errors
    const narrativeError = error as NarrativeConverterError;
    if (narrativeError.code) {
      return NextResponse.json(
        { 
          error: narrativeError.code,
          message: narrativeError.message,
          details: narrativeError.details
        },
        { status: narrativeError.code === 'LLM_ERROR' ? 500 : 400 }
      );
    }
    
    // Handle generic errors
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
