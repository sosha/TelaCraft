# TelaCraft

> [!IMPORTANT]
> **Here lies the remains of the first attempt to create an old-school Dreamweaver-like WYSIWYG web page editor with Google Antigravity. It kept making browser plugins instead of a standalone .exe. This runs but doesn't do anything near what Dreamweaver would do.**

TelaCraft was envisioned as a modern, AI-powered desktop IDE for web development, combining the visual ease of classic WYSIWYG editors with the power of modern AST-based code manipulation.

## Technical Stack

- **Framework**: [Tauri 2.0](https://tauri.app/) (Rust-based standalone shell)
- **Frontend**: [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Tool**: [Vite](https://vitejs.dev/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Code Editor**: [Monaco Editor](https://microsoft.github.io/monaco-editor/) (via `@monaco-editor/react`)
- **AST Parser**: [Babel Standalone](https://babeljs.io/docs/babel-standalone) (for surgical code updates)
- **AI**: [Google Gemini API](https://ai.google.dev/) (Command Bar integration)
- **Components**: `react-resizable-panels`, `lucide-react`

## Features and Progress

| Feature | Status | Description |
| :--- | :--- | :--- |
| **Basic IDE Layout** | ✅ Done | Integrated File Explorer, Editor, Preview, and Property Bar. |
| **Native Shell** | ✅ Done | Built with Tauri 2.0 for a true desktop experience. |
| **Surgical Code Updates** | ✅ Done | Uses AST parsing to modify React/HTML code without losing formatting. |
| **AI Command Bar** | ✅ Done | Integration with Gemini for prompt-based code changes. |
| **Visual Preview** | ✅ Done | Real-time rendering of code with selection highlighting. |
| **Property Bar** | ✅ Done | Visual editing of element styles and attributes. |
| **Design Mode** | 🏗️ Partial | Basic selection and property sync; lacks full layout drag-and-drop. |
| **Integrated Server** | ✅ Done | Background server management with console logging. |

## Pending / What's Missing

- **Drag-and-Drop Layout**: Moving elements visually within the preview.
- **Component Palette**: A library of UI components to drag into the design.
- **Advanced CSS Editor**: Dedicated UI for complex style management.
- **Project Scaffolding**: Creating new projects from templates.
- **Full Bidirectional Sync**: Perfect parity between visual state and code state for all edge cases.

## Roadmap: The Plan & The Vision

1. **The Foundation**: Achieve a stable, portable IDE shell that feels like a native application, not a web browser.
2. **Visual Fluidity**: Implement a robust drag-and-drop engine that translates visual movements into precise AST modifications.
3. **AI Co-pilot**: Deepen Gemini integration to not just change code but suggest architectural improvements and automate boilerplate.
4. **The Vision**: A professional-grade, offline-first tool where designers and developers work in the same environment, where the "preview" is the code and the code is the "preview".
