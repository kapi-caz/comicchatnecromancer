// Core type definitions for Comic Chat Necromancer
import { z } from 'zod';

// ============================================================================
// Enums and Basic Types
// ============================================================================

export type Platform = 'slack' | 'discord' | 'github';
export type GenerationStatus = 'idle' | 'parsing' | 'converting' | 'rendering' | 'complete';
export type Emotion = 'neutral' | 'happy' | 'angry' | 'surprised' | 'sad';

// ============================================================================
// Zod Schemas for Runtime Validation
// ============================================================================

export const PlatformSchema = z.enum(['slack', 'discord', 'github']);

export const EmotionSchema = z.enum(['neutral', 'happy', 'angry', 'surprised', 'sad']);

export const GenerationStatusSchema = z.enum(['idle', 'parsing', 'converting', 'rendering', 'complete']);

// Reaction Schema
export const ReactionSchema = z.object({
  emoji: z.string(),
  count: z.number().int().positive(),
  users: z.array(z.string()),
});

// Code Block Schema
export const CodeBlockSchema = z.object({
  language: z.string().optional(),
  code: z.string(),
  startLine: z.number().int().optional(),
  endLine: z.number().int().optional(),
});

// Parsed Message Schema
export const ParsedMessageSchema = z.object({
  id: z.string(),
  userId: z.string(),
  username: z.string(),
  content: z.string(),
  timestamp: z.date(),
  threadId: z.string().optional(),
  parentId: z.string().optional(),
  isDeleted: z.boolean(),
  reactions: z.array(ReactionSchema).optional(),
  codeBlocks: z.array(CodeBlockSchema).optional(),
});

// Participant Schema
export const ParticipantSchema = z.object({
  userId: z.string(),
  username: z.string(),
  displayName: z.string().optional(),
  avatarUrl: z.string().optional(),
});

// Parsed Conversation Schema
export const ParsedConversationSchema = z.object({
  messages: z.array(ParsedMessageSchema),
  participants: z.map(z.string(), ParticipantSchema),
  platform: PlatformSchema,
});

// Character Profile Schema
export const CharacterProfileSchema = z.object({
  userId: z.string(),
  username: z.string(),
  avatarUrl: z.string(),
  visualDescription: z.string(),
  stylePrompt: z.string(),
});

// Character Cache Schema
export const CharacterCacheSchema = z.record(z.string(), CharacterProfileSchema);

// Comic Dialogue Schema
export const ComicDialogueSchema = z.object({
  messageId: z.string(),
  dialogue: z.string().max(50 * 10), // 50 words * ~10 chars per word
  narrativeBox: z.string().optional(),
  emotion: EmotionSchema,
  shouldCombineWithNext: z.boolean(),
});

// Comic Panel Schema
export const ComicPanelSchema = z.object({
  id: z.string(),
  character: CharacterProfileSchema,
  dialogue: ComicDialogueSchema,
  isGhost: z.boolean(),
  timestamp: z.date(),
});

// App State Schema
export const AppStateSchema = z.object({
  conversation: ParsedConversationSchema.nullable(),
  panels: z.array(ComicPanelSchema),
  characters: z.map(z.string(), CharacterProfileSchema),
  generationStatus: GenerationStatusSchema,
  currentPanelIndex: z.number().int().nonnegative(),
  ghostMode: z.boolean(),
  error: z.string().nullable(),
});

// ============================================================================
// TypeScript Interfaces (derived from Zod schemas)
// ============================================================================

export interface Reaction extends z.infer<typeof ReactionSchema> {}

export interface CodeBlock extends z.infer<typeof CodeBlockSchema> {}

export interface ParsedMessage extends z.infer<typeof ParsedMessageSchema> {}

export interface Participant extends z.infer<typeof ParticipantSchema> {}

export interface ParsedConversation {
  messages: ParsedMessage[];
  participants: Map<string, Participant>;
  platform: Platform;
}

export interface CharacterProfile extends z.infer<typeof CharacterProfileSchema> {}

export interface CharacterCache {
  [userId: string]: CharacterProfile;
}

export interface ComicDialogue extends z.infer<typeof ComicDialogueSchema> {}

export interface ComicPanel extends z.infer<typeof ComicPanelSchema> {}

export interface AppState {
  conversation: ParsedConversation | null;
  panels: ComicPanel[];
  characters: Map<string, CharacterProfile>;
  generationStatus: GenerationStatus;
  currentPanelIndex: number;
  ghostMode: boolean;
  error: string | null;
}
