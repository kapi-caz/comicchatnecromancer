# Implementation Plan

- [x] 1. Initialize Next.js project and core infrastructure
  - Create Next.js 14+ project with App Router configuration
  - Set up TypeScript with strict mode enabled
  - Configure CSS Modules for component styling
  - Create project directory structure (components, services, lib, types)
  - _Requirements: 10.1, 10.2, 10.3, 10.4_

- [x] 2. Implement core data models and TypeScript interfaces
  - Define ParsedMessage, ParsedConversation, and Participant interfaces
  - Define CharacterProfile and CharacterCache interfaces
  - Define ComicPanel and ComicDialogue interfaces
  - Define AppState interface for state management
  - Create Zod schemas for runtime validation
  - _Requirements: 1.1, 2.1, 3.1, 5.1_

- [x] 3. Build Retro UI component library
  - [x] 3.1 Create RetroWindow component with Windows 95 chrome styling
    - Implement title bar with close/minimize buttons
    - Add 3D beveled border effects using CSS
    - Create draggable window functionality
    - _Requirements: 7.1, 7.2_
  
  - [x] 3.2 Create RetroButton component with pixel-art styling
    - Implement pressed/unpressed states with border effects
    - Add hover and active state styling
    - _Requirements: 7.1_
  
  - [x] 3.3 Create RetroScrollbar component with custom styling
    - Style scrollbar track and thumb with retro appearance
    - Implement arrow buttons at ends
    - _Requirements: 7.3_
  
  - [x] 3.4 Create SplashScreen component for application loading
    - Design 1990s-style splash screen with pixel art
    - Add loading progress bar animation
    - _Requirements: 7.4_
  
  - [x] 3.5 Set up CSS custom properties for retro color palette
    - Define Windows 95 color scheme variables
    - Configure pixel fonts (MS Sans Serif, Comic Sans MS)
    - Create dithered background patterns
    - _Requirements: 7.1_

- [x] 4. Implement Chat Parser Service for Slack
  - [x] 4.1 Create ChatParserService class with Slack parser
    - Implement parseSlack method to extract messages, users, timestamps
    - Handle threaded replies and preserve hierarchy
    - Implement file size validation (10MB limit)
    - _Requirements: 1.1, 1.2, 1.4_
  
  - [x] 4.2 Add Slack JSON schema validation
    - Create Zod schema for Slack export format
    - Implement validateFormat method with detailed error messages
    - Handle invalid or corrupted data gracefully
    - _Requirements: 1.3_
  
  - [ ]* 4.3 Write unit tests for Slack parser
    - Test valid Slack JSON parsing
    - Test threaded conversation handling
    - Test error cases (invalid format, oversized files)
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 5. Implement Chat Parser Service for Discord and GitHub
  - [x] 5.1 Add Discord parser to ChatParserService
    - Implement parseDiscord method to extract messages and users
    - Handle reactions and emojis preservation
    - Implement file size validation (10MB limit)
    - _Requirements: 2.1, 2.2, 2.4_
  
  - [x] 5.2 Add Discord JSON schema validation
    - Create Zod schema for Discord export format
    - Implement format version detection and error handling
    - _Requirements: 2.3_
  
  - [x] 5.3 Add GitHub PR parser to ChatParserService
    - Implement parseGitHub method to extract PR comments
    - Handle code blocks and preserve them as structured data
    - Maintain chronological order of comments
    - _Requirements: 3.1, 3.2, 3.4_
  
  - [ ]* 5.4 Write unit tests for Discord and GitHub parsers
    - Test Discord parsing with reactions
    - Test GitHub PR parsing with code blocks
    - Test error handling for both formats
    - _Requirements: 2.1, 2.2, 3.1, 3.2_

- [x] 6. Set up LLM integration infrastructure
  - Create API route for LLM requests (/api/narrative/convert)
  - Configure OpenAI or Anthropic API client with error handling
  - Implement rate limiting middleware (3 seconds per message)
  - Add retry logic with exponential backoff (max 3 attempts)
  - _Requirements: 4.1_

- [x] 7. Implement Narrative Converter service
  - [x] 7.1 Create NarrativeConverter class with LLM integration
    - Implement convertToDialogue method with batch processing
    - Build LLM prompt for comic dialogue conversion
    - Parse LLM response into ComicDialogue objects
    - _Requirements: 4.1, 4.2_
  
  - [x] 7.2 Add dialogue optimization logic
    - Implement 50-word limit enforcement per panel
    - Add message combination logic for consecutive same-user messages
    - Preserve technical terms and code references
    - Detect emotion from dialogue for character expressions
    - _Requirements: 4.3, 4.4, 4.2_
  
  - [ ]* 7.3 Write unit tests for Narrative Converter
    - Test prompt building logic
    - Test response parsing
    - Test word limit enforcement
    - Test message combination logic
    - _Requirements: 4.1, 4.3, 4.4_

- [x] 8. Set up image generation infrastructure
  - Create API route for image generation (/api/character/generate)
  - Configure Stable Diffusion or DALL-E API client
  - Implement 10-second timeout per generation
  - Add fallback placeholder avatar for failures
  - _Requirements: 5.1_

- [x] 9. Implement Character Generator service
  - [x] 9.1 Create CharacterGenerator class with image API integration
    - Implement generateCharacter method with retro style prompts
    - Build deterministic character prompt based on username hash
    - Implement getCharacter method for cache retrieval
    - _Requirements: 5.1, 5.4_
  
  - [x] 9.2 Add IndexedDB caching for character avatars
    - Create IndexedDB schema for character profiles
    - Implement cacheCharacter method to store generated avatars
    - Add cache retrieval to avoid regenerating characters
    - _Requirements: 5.2_
  
  - [x] 9.3 Implement character consistency logic
    - Store visual descriptions with each character profile
    - Use descriptions in subsequent generation prompts
    - Support up to 20 distinct characters per conversation
    - _Requirements: 5.2, 5.3_
  
  - [ ]* 9.4 Write unit tests for Character Generator
    - Test character generation with mocked API
    - Test caching behavior
    - Test character limit enforcement
    - _Requirements: 5.1, 5.2, 5.3_

- [ ] 10. Implement Comic Renderer service
  - [ ] 10.1 Create ComicRenderer class with panel composition
    - Implement renderPanel method using Canvas API
    - Create SVG speech bubble generation with retro styling
    - Add speech bubble tails pointing to characters
    - Set panel dimensions to 800x600px (4:3 ratio)
    - _Requirements: 6.1, 6.2_
  
  - [ ] 10.2 Add emotion-based character expression rendering
    - Implement expression overlays for different emotions
    - Apply expressions based on ComicDialogue emotion field
    - _Requirements: 4.1_
  
  - [ ] 10.3 Implement progressive rendering system
    - Create renderStrip method for batch panel rendering
    - Add 2-second interval between panel renders
    - Emit progress events for UI updates
    - _Requirements: 6.1, 6.2_
  
  - [ ]* 10.4 Write unit tests for Comic Renderer
    - Test panel composition
    - Test speech bubble generation
    - Test progressive rendering timing
    - _Requirements: 6.1, 6.2_

- [ ] 11. Implement Ghost Mode feature
  - [ ] 11.1 Add ghost mode rendering logic to ComicRenderer
    - Implement applyGhostEffect method with 50% opacity
    - Add "DELETED" watermark to ghost panels
    - Filter deleted messages based on ghost mode state
    - _Requirements: 8.1, 8.2, 8.3_
  
  - [ ] 11.2 Create GhostModeToggle UI component
    - Build toggle control with retro styling
    - Connect toggle to application state
    - Trigger re-render when ghost mode changes
    - _Requirements: 8.4_
  
  - [ ]* 11.3 Write unit tests for Ghost Mode
    - Test ghost panel rendering
    - Test deleted message filtering
    - Test toggle behavior
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

- [ ] 12. Build main application state management
  - Create React Context for AppState
  - Implement useReducer for state transitions
  - Define actions: UPLOAD_FILE, PARSE_COMPLETE, PANEL_READY, GENERATION_COMPLETE, ERROR
  - Connect state to UI components
  - _Requirements: 6.1, 6.3_

- [ ] 13. Create file upload and control panel UI
  - [ ] 13.1 Build ControlPanel component
    - Create file upload input with drag-and-drop support
    - Add platform selector (Slack, Discord, GitHub)
    - Implement file validation before upload
    - _Requirements: 1.1, 2.1, 3.1_
  
  - [ ] 13.2 Add ProgressIndicator component
    - Display current generation status
    - Show loading animations for panels being generated
    - Display completion notification
    - _Requirements: 6.3, 6.4_
  
  - [ ]* 13.3 Write integration tests for upload flow
    - Test file upload with valid data
    - Test error handling for invalid files
    - Test progress indicator updates
    - _Requirements: 1.1, 1.3, 6.3_

- [ ] 14. Create ComicStrip display component
  - Build ComicStrip container with vertical scrollable layout
  - Implement progressive panel appending as they're generated
  - Add retro-styled scrollbar integration
  - Display loading indicators for pending panels
  - _Requirements: 6.1, 6.2, 7.3_

- [ ] 15. Implement Export Service
  - [ ] 15.1 Create ExportService class with PNG export
    - Implement exportToPNG method using html2canvas
    - Stitch panels into single canvas
    - Set minimum 1200px width for quality
    - Handle up to 100 panels per export
    - _Requirements: 9.1, 9.3, 9.4_
  
  - [ ] 15.2 Add PDF export functionality
    - Implement exportToPDF method using jsPDF
    - Add proper page breaks between panels
    - Maintain visual quality in PDF output
    - _Requirements: 9.2, 9.3, 9.4_
  
  - [ ] 15.3 Add export UI controls
    - Create export button in ControlPanel
    - Add format selector (PNG/PDF)
    - Show export progress and completion
    - _Requirements: 9.1, 9.2_
  
  - [ ]* 15.4 Write unit tests for Export Service
    - Test PNG generation
    - Test PDF generation with page breaks
    - Test panel limit enforcement
    - _Requirements: 9.1, 9.2, 9.3_

- [ ] 16. Implement comprehensive error handling
  - Add error boundaries for React components
  - Create error toast notification system with retro styling
  - Implement error modal dialogs for critical failures
  - Add retry buttons for recoverable errors
  - Display inline error messages with specific guidance
  - _Requirements: 1.3, 2.3_

- [ ] 17. Add mobile responsive design
  - Create responsive breakpoints for screen widths 375-430px
  - Adapt RetroWindow component for mobile layout
  - Optimize ComicStrip display for vertical scrolling on mobile
  - Adjust panel sizing for smaller screens
  - _Requirements: 10.5_

- [ ] 18. Optimize performance and caching
  - Implement lazy loading for comic panels
  - Add service worker for offline character avatar caching
  - Optimize image compression for generated characters
  - Batch API requests to reduce latency
  - _Requirements: 1.5, 5.1_

- [ ] 19. Cross-browser compatibility testing and fixes
  - Test and fix issues in Chrome 120+
  - Test and fix issues in Firefox 120+
  - Test and fix issues in Safari 17+
  - Test and fix issues in Edge 120+
  - Address any browser-specific CSS or API differences
  - _Requirements: 10.1, 10.2, 10.3, 10.4_

- [ ]* 20. Create end-to-end integration tests
  - Write Playwright tests for complete upload-to-export flow
  - Test character consistency across multiple panels
  - Test ghost mode toggle behavior
  - Test export functionality for both formats
  - _Requirements: 1.1, 5.2, 8.4, 9.1, 9.2_
