import { z } from 'zod';
import type {
  ParsedConversation,
  ParsedMessage,
  Participant,
  Reaction,
  CodeBlock,
} from '@/types';

// ============================================================================
// Slack JSON Schema Definitions
// ============================================================================

const SlackUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  real_name: z.string().optional(),
  profile: z.object({
    display_name: z.string().optional(),
    image_72: z.string().optional(),
  }).optional(),
});

const SlackReactionSchema = z.object({
  name: z.string(),
  count: z.number().int().positive(),
  users: z.array(z.string()),
});

const SlackMessageSchema = z.object({
  type: z.string(),
  user: z.string().optional(),
  text: z.string(),
  ts: z.string(),
  thread_ts: z.string().optional(),
  parent_user_id: z.string().optional(),
  reactions: z.array(SlackReactionSchema).optional(),
  subtype: z.string().optional(),
});

const SlackChannelSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  created: z.number().optional(),
  members: z.array(z.string()).optional(),
});

const SlackExportSchema = z.object({
  messages: z.array(SlackMessageSchema),
  channel: SlackChannelSchema.optional(),
  users: z.array(SlackUserSchema).optional(),
});

// ============================================================================
// Discord JSON Schema Definitions
// ============================================================================

const DiscordEmojiSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  animated: z.boolean().optional(),
});

const DiscordReactionSchema = z.object({
  emoji: DiscordEmojiSchema,
  count: z.number().int().positive(),
  me: z.boolean().optional(),
});

const DiscordAuthorSchema = z.object({
  id: z.string(),
  username: z.string(),
  discriminator: z.string().optional(),
  avatar: z.string().optional(),
  bot: z.boolean().optional(),
  global_name: z.string().optional(),
});

const DiscordMessageSchema = z.object({
  id: z.string(),
  type: z.number().int(),
  content: z.string(),
  author: DiscordAuthorSchema,
  timestamp: z.string(),
  edited_timestamp: z.string().nullable().optional(),
  reactions: z.array(DiscordReactionSchema).optional(),
  message_reference: z.object({
    message_id: z.string().optional(),
    channel_id: z.string().optional(),
  }).optional(),
  referenced_message: z.any().optional(),
  flags: z.number().int().optional(),
});

const DiscordChannelSchema = z.object({
  id: z.string(),
  type: z.number().int(),
  name: z.string().optional(),
  guild_id: z.string().optional(),
});

const DiscordExportSchema = z.object({
  messages: z.array(DiscordMessageSchema),
  channel: DiscordChannelSchema.optional(),
  guild: z.object({
    id: z.string(),
    name: z.string(),
  }).optional(),
  dateRange: z.object({
    after: z.string().optional(),
    before: z.string().optional(),
  }).optional(),
});

// ============================================================================
// GitHub PR JSON Schema Definitions
// ============================================================================

const GitHubUserSchema = z.object({
  login: z.string(),
  id: z.number().int(),
  avatar_url: z.string().optional(),
  type: z.string().optional(),
});

const GitHubCommentSchema = z.object({
  id: z.number().int(),
  user: GitHubUserSchema,
  body: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  html_url: z.string().optional(),
  in_reply_to_id: z.number().int().optional(),
  path: z.string().optional(),
  position: z.number().int().optional(),
  line: z.number().int().optional(),
});

const GitHubPRSchema = z.object({
  number: z.number().int(),
  title: z.string(),
  user: GitHubUserSchema,
  body: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  state: z.string(),
  html_url: z.string().optional(),
});

const GitHubExportSchema = z.object({
  pull_request: GitHubPRSchema,
  comments: z.array(GitHubCommentSchema),
  review_comments: z.array(GitHubCommentSchema).optional(),
});

// ============================================================================
// Error Classes
// ============================================================================

export class ChatParserError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ChatParserError';
  }
}

export class FileSizeError extends ChatParserError {
  constructor(size: number, maxSize: number) {
    super(
      `File size ${(size / 1024 / 1024).toFixed(2)}MB exceeds maximum allowed size of ${maxSize}MB`,
      'FILE_TOO_LARGE',
      { size, maxSize }
    );
  }
}

export class ValidationError extends ChatParserError {
  constructor(message: string, details?: unknown) {
    super(message, 'VALIDATION_ERROR', details);
  }
}

// ============================================================================
// Chat Parser Service
// ============================================================================

export class ChatParserService {
  private static readonly MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB in bytes

  /**
   * Validates file size before processing
   */
  private validateFileSize(data: string | ArrayBuffer): void {
    const size = typeof data === 'string' 
      ? new Blob([data]).size 
      : data.byteLength;
    
    if (size > ChatParserService.MAX_FILE_SIZE) {
      throw new FileSizeError(size, ChatParserService.MAX_FILE_SIZE / 1024 / 1024);
    }
  }

  /**
   * Validates JSON format for specified platform
   */
  validateFormat(jsonData: unknown, platform: 'slack' | 'discord' | 'github'): boolean {
    try {
      if (platform === 'slack') {
        SlackExportSchema.parse(jsonData);
        return true;
      } else if (platform === 'discord') {
        DiscordExportSchema.parse(jsonData);
        return true;
      } else if (platform === 'github') {
        GitHubExportSchema.parse(jsonData);
        return true;
      }
      return false;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const issues = error.issues.map(issue => 
          `${issue.path.join('.')}: ${issue.message}`
        ).join('; ');
        throw new ValidationError(
          `Invalid ${platform} JSON format: ${issues}`,
          error.issues
        );
      }
      throw error;
    }
  }

  /**
   * Parses Slack JSON export into unified ParsedConversation format
   */
  parseSlack(jsonData: unknown): ParsedConversation {
    // Validate file size if jsonData is string or ArrayBuffer
    if (typeof jsonData === 'string') {
      this.validateFileSize(jsonData);
    }

    // Parse and validate JSON structure
    let parsedData: z.infer<typeof SlackExportSchema>;
    try {
      parsedData = SlackExportSchema.parse(jsonData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const issues = error.issues.map(issue => 
          `${issue.path.join('.')}: ${issue.message}`
        ).join('; ');
        throw new ValidationError(
          `Invalid Slack JSON format: ${issues}`,
          error.issues
        );
      }
      throw error;
    }

    // Build participants map
    const participants = new Map<string, Participant>();
    if (parsedData.users) {
      for (const user of parsedData.users) {
        participants.set(user.id, {
          userId: user.id,
          username: user.name,
          displayName: user.profile?.display_name || user.real_name || user.name,
          avatarUrl: user.profile?.image_72,
        });
      }
    }

    // Parse messages and build thread hierarchy
    const messages: ParsedMessage[] = [];
    const threadMap = new Map<string, ParsedMessage[]>();

    for (const slackMsg of parsedData.messages) {
      // Skip system messages without user
      if (!slackMsg.user) {
        continue;
      }

      // Ensure participant exists
      if (!participants.has(slackMsg.user)) {
        participants.set(slackMsg.user, {
          userId: slackMsg.user,
          username: slackMsg.user,
          displayName: slackMsg.user,
        });
      }

      const participant = participants.get(slackMsg.user);
      if (!participant) {
        continue; // Skip if participant not found
      }

      // Convert Slack timestamp to Date
      const timestamp = new Date(parseFloat(slackMsg.ts) * 1000);

      // Convert reactions
      const reactions: Reaction[] | undefined = slackMsg.reactions?.map(r => ({
        emoji: r.name,
        count: r.count,
        users: r.users,
      }));

      // Determine if message is deleted
      const isDeleted = slackMsg.subtype === 'tombstone' || 
                        slackMsg.subtype === 'message_deleted';

      // Create parsed message
      const parsedMessage: ParsedMessage = {
        id: slackMsg.ts,
        userId: slackMsg.user,
        username: participant.username,
        content: slackMsg.text,
        timestamp,
        threadId: slackMsg.thread_ts,
        parentId: slackMsg.thread_ts !== slackMsg.ts ? slackMsg.thread_ts : undefined,
        isDeleted,
        reactions,
      };

      messages.push(parsedMessage);

      // Track threaded messages
      if (slackMsg.thread_ts) {
        if (!threadMap.has(slackMsg.thread_ts)) {
          threadMap.set(slackMsg.thread_ts, []);
        }
        const thread = threadMap.get(slackMsg.thread_ts);
        if (thread) {
          thread.push(parsedMessage);
        }
      }
    }

    // Sort messages chronologically
    messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    // Sort threaded messages within each thread
    for (const thread of threadMap.values()) {
      thread.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    }

    return {
      messages,
      participants,
      platform: 'slack',
    };
  }

  /**
   * Parses Discord JSON export into unified ParsedConversation format
   */
  parseDiscord(jsonData: unknown): ParsedConversation {
    // Validate file size if jsonData is string or ArrayBuffer
    if (typeof jsonData === 'string') {
      this.validateFileSize(jsonData);
    }

    // Parse and validate JSON structure
    let parsedData: z.infer<typeof DiscordExportSchema>;
    try {
      parsedData = DiscordExportSchema.parse(jsonData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const issues = error.issues.map(issue => 
          `${issue.path.join('.')}: ${issue.message}`
        ).join('; ');
        throw new ValidationError(
          `Invalid Discord JSON format: ${issues}`,
          error.issues
        );
      }
      throw error;
    }

    // Build participants map from message authors
    const participants = new Map<string, Participant>();
    const messages: ParsedMessage[] = [];

    for (const discordMsg of parsedData.messages) {
      const author = discordMsg.author;
      
      // Add participant if not already present
      if (!participants.has(author.id)) {
        const displayName = author.global_name || 
                           (author.discriminator ? `${author.username}#${author.discriminator}` : author.username);
        
        // Construct avatar URL if avatar hash is present
        const avatarUrl = author.avatar 
          ? `https://cdn.discordapp.com/avatars/${author.id}/${author.avatar}.png`
          : undefined;

        participants.set(author.id, {
          userId: author.id,
          username: author.username,
          displayName,
          avatarUrl,
        });
      }

      // Convert Discord timestamp to Date
      const timestamp = new Date(discordMsg.timestamp);

      // Convert reactions and preserve emojis
      const reactions: Reaction[] | undefined = discordMsg.reactions?.map(r => {
        // Handle custom emojis (with ID) and standard emojis (name only)
        const emojiDisplay = r.emoji.id 
          ? `<:${r.emoji.name}:${r.emoji.id}>`
          : r.emoji.name;
        
        return {
          emoji: emojiDisplay,
          count: r.count,
          users: [], // Discord export doesn't include user list in reactions
        };
      });

      // Determine if message is deleted (type 0 = default, other types may indicate deletion)
      // Discord doesn't typically include deleted messages in exports, but we check flags
      const isDeleted = (discordMsg.flags && (discordMsg.flags & 64) === 64) || false;

      // Handle threaded messages via message_reference
      const threadId = discordMsg.message_reference?.message_id;
      const parentId = threadId;

      // Create parsed message
      const parsedMessage: ParsedMessage = {
        id: discordMsg.id,
        userId: author.id,
        username: author.username,
        content: discordMsg.content,
        timestamp,
        threadId,
        parentId,
        isDeleted,
        reactions,
      };

      messages.push(parsedMessage);
    }

    // Sort messages chronologically
    messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    return {
      messages,
      participants,
      platform: 'discord',
    };
  }

  /**
   * Parses GitHub PR JSON export into unified ParsedConversation format
   */
  parseGitHub(jsonData: unknown): ParsedConversation {
    // Validate file size if jsonData is string or ArrayBuffer
    if (typeof jsonData === 'string') {
      this.validateFileSize(jsonData);
    }

    // Parse and validate JSON structure
    let parsedData: z.infer<typeof GitHubExportSchema>;
    try {
      parsedData = GitHubExportSchema.parse(jsonData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const issues = error.issues.map(issue => 
          `${issue.path.join('.')}: ${issue.message}`
        ).join('; ');
        throw new ValidationError(
          `Invalid GitHub JSON format: ${issues}`,
          error.issues
        );
      }
      throw error;
    }

    // Build participants map
    const participants = new Map<string, Participant>();
    const messages: ParsedMessage[] = [];

    // Helper function to add participant
    const addParticipant = (user: z.infer<typeof GitHubUserSchema>) => {
      if (!participants.has(user.id.toString())) {
        participants.set(user.id.toString(), {
          userId: user.id.toString(),
          username: user.login,
          displayName: user.login,
          avatarUrl: user.avatar_url,
        });
      }
    };

    // Helper function to extract code blocks from markdown
    const extractCodeBlocks = (text: string): { content: string; codeBlocks: CodeBlock[] } => {
      const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
      const codeBlocks: CodeBlock[] = [];
      let contentWithoutCode = text;
      
      const matches = text.matchAll(codeBlockRegex);
      for (const match of matches) {
        const language = match[1] || undefined;
        const code = match[2];
        
        codeBlocks.push({
          language,
          code: code.trim(),
        });

        // Replace code block with placeholder in content
        contentWithoutCode = contentWithoutCode.replace(match[0], `[CODE BLOCK: ${language || 'text'}]`);
      }

      return { content: contentWithoutCode, codeBlocks };
    };

    // Add PR author as participant
    addParticipant(parsedData.pull_request.user);

    // Add PR description as first message if it exists
    if (parsedData.pull_request.body) {
      const { content, codeBlocks } = extractCodeBlocks(parsedData.pull_request.body);
      
      messages.push({
        id: `pr-${parsedData.pull_request.number}`,
        userId: parsedData.pull_request.user.id.toString(),
        username: parsedData.pull_request.user.login,
        content: `[PR] ${parsedData.pull_request.title}\n\n${content}`,
        timestamp: new Date(parsedData.pull_request.created_at),
        isDeleted: false,
        codeBlocks: codeBlocks.length > 0 ? codeBlocks : undefined,
      });
    }

    // Process regular comments
    for (const comment of parsedData.comments) {
      addParticipant(comment.user);
      
      const { content, codeBlocks } = extractCodeBlocks(comment.body);

      messages.push({
        id: comment.id.toString(),
        userId: comment.user.id.toString(),
        username: comment.user.login,
        content,
        timestamp: new Date(comment.created_at),
        parentId: comment.in_reply_to_id?.toString(),
        isDeleted: false,
        codeBlocks: codeBlocks.length > 0 ? codeBlocks : undefined,
      });
    }

    // Process review comments (code review comments)
    if (parsedData.review_comments) {
      for (const comment of parsedData.review_comments) {
        addParticipant(comment.user);
        
        const { content, codeBlocks } = extractCodeBlocks(comment.body);
        
        // Add context about which file/line the comment is on
        let contextPrefix = '';
        if (comment.path) {
          contextPrefix = `[${comment.path}`;
          if (comment.line) {
            contextPrefix += `:${comment.line}`;
          }
          contextPrefix += '] ';
        }

        messages.push({
          id: `review-${comment.id}`,
          userId: comment.user.id.toString(),
          username: comment.user.login,
          content: contextPrefix + content,
          timestamp: new Date(comment.created_at),
          parentId: comment.in_reply_to_id?.toString(),
          isDeleted: false,
          codeBlocks: codeBlocks.length > 0 ? codeBlocks : undefined,
        });
      }
    }

    // Sort messages chronologically to maintain order
    messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    return {
      messages,
      participants,
      platform: 'github',
    };
  }
}
