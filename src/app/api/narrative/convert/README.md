# Narrative Converter API

## Endpoint

`POST /api/narrative/convert`

## Description

Converts chat messages into comic-appropriate dialogue using the NarrativeConverterService with OpenAI's GPT-4 model.

## Features

- **Dialogue Optimization**: 
  - 50-word limit enforcement per panel
  - Message combination for consecutive same-user messages
  - Technical term preservation with simplified code references
  - Emotion detection from dialogue content
- **Rate Limiting**: 3-second minimum interval between requests per client
- **Batch Processing**: Processes messages in batches of 10 with rate limiting
- **Error Handling**: Comprehensive error handling for API failures
- **Validation**: Request and response validation using Zod schemas

## Configuration

Set the following environment variable:

```bash
OPENAI_API_KEY=your_openai_api_key_here
```

## Request Format

```json
{
  "messages": [
    {
      "id": "msg-1",
      "userId": "user-123",
      "username": "john_doe",
      "content": "Hey, how's the project going?",
      "timestamp": "2024-01-01T12:00:00Z",
      "isDeleted": false,
      "threadId": "thread-1",
      "parentId": "msg-0",
      "reactions": [
        {
          "emoji": "👍",
          "count": 2,
          "users": ["user-456"]
        }
      ],
      "codeBlocks": [
        {
          "language": "typescript",
          "code": "const x = 42;",
          "startLine": 10,
          "endLine": 10
        }
      ]
    }
  ],
  "context": "Optional context about the conversation"
}
```

## Response Format

### Success (200)

```json
{
  "success": true,
  "dialogues": [
    {
      "messageId": "msg-1",
      "dialogue": "Hey! How's the project coming along?",
      "narrativeBox": "John checks in on progress",
      "emotion": "happy",
      "shouldCombineWithNext": false
    }
  ],
  "messageCount": 1,
  "dialogueCount": 1
}
```

### Error Responses

#### Rate Limit (429)
```json
{
  "error": "Rate limit exceeded",
  "message": "Please wait 3 seconds between requests",
  "retryAfter": 3
}
```

#### Validation Error (400)
```json
{
  "error": "Invalid request format",
  "details": [...]
}
```

#### Server Error (500)
```json
{
  "error": "LLM_ERROR",
  "message": "OpenAI API error: ...",
  "details": {...}
}
```

## Dialogue Optimization

The NarrativeConverterService automatically:

1. **Combines consecutive messages** from the same user if:
   - Messages are from the same user
   - Messages are within 5 minutes of each other
   - Combined word count is under 50 words

2. **Enforces word limits**:
   - Maximum 50 words per panel
   - Truncates with ellipsis if exceeded

3. **Preserves technical terms**:
   - Simplifies code blocks to references like "[typescript snippet 1]"
   - Maintains technical context without overwhelming dialogue

4. **Detects emotions** from dialogue:
   - Happy: exclamations, positive keywords
   - Angry: negative keywords, multiple exclamations
   - Surprised: question marks with exclamations
   - Sad: negative sentiment keywords
   - Neutral: default

## Implementation Details

- **Model**: GPT-4
- **Temperature**: 0.7
- **Max Tokens**: 2000
- **Rate Limit**: 3 seconds per request
- **Batch Size**: 10 messages per batch
- **Max Words Per Panel**: 50

## Error Codes

- `LLM_ERROR`: OpenAI API error or LLM response issues
- `PARSE_ERROR`: Failed to parse LLM response into structured format

## Requirements Satisfied

- Requirement 4.1: Narrative conversion within 3 seconds per message
- Requirement 4.2: Preserve technical terms and code references
- Requirement 4.3: 50-word limit per panel
- Requirement 4.4: Message combination for consecutive same-user messages
