You are a senior Electron + React software architect.
Your task is to design and scaffold the **initial architecture and project setup** for a production-ready **Electron desktop widget platform**.
This stage focuses only on **building the foundational platform architecture**.
Actual widget functionalities will be implemented later.
The platform must be modular so that **new widgets can be added without modifying the core architecture**.
The project also includes a file called **Architecture_rule.md** which defines strict architectural principles.
All generated architecture and code must follow those rules.

---
PROJECT GOAL

Build an Electron desktop application that acts as a **widget dashboard platform**.

Each widget will eventually be able to:

• extract structured data from webpages
• automate actions on webpages
• run internal workflows
• display results inside a React dashboard

However, the current task is **only to create the platform architecture**, not the final widget logic.

---
TECH STACK
Electron (Main Process)
React + Vite (Renderer)
Preload Script (contextBridge)
Node.js utilities
IPC communication
---
ARCHITECTURE DESIGN
Use a **layered architecture** consisting of the following layers:

1. Core Engine
2. Widget Runtime
3. React UI Layer
4. Widget Plugin System
5. DOM Context Knowledge Layer
---
CORE ENGINE
The Electron main process acts as the backend engine.
Responsibilities:
• application lifecycle management
• BrowserWindow creation and management
• navigation control for webpages
• IPC routing
• executing widget tasks
• injecting DOM scripts into webpages
The main process should remain small and delegate responsibilities to modules such as:

windowManager
ipcRouter
widgetEngine
---

PRELOAD LAYER
Use `contextBridge` to expose secure APIs.
Responsibilities:

• provide controlled communication between renderer and main
• expose widget APIs to the React frontend
• prevent direct Node access from renderer

Example APIs:

window.electronAPI.runWidgetTask()
window.electronAPI.openWidgetPage()
window.electronAPI.onWidgetEvent()
---
RENDERER LAYER (React)
The renderer will be a **React dashboard UI**.
Responsibilities:

• display widget dashboard
• dynamically load and render widget components
• trigger widget actions
• display results and status
• manage UI state

Use a component-based structure.
Example:

App
WidgetContainer
InvoiceWidget
ApprovalWidget

React components must **not contain business logic**.
---

WIDGET PLUGIN SYSTEM
Widgets must be modular and live inside a dedicated `widgets/` directory.

Each widget module should contain:

config.js
task.js
extractor.js

config.js → widget metadata
task.js → widget workflow logic
extractor.js → DOM extraction script

The platform must dynamically load widgets so that new widgets can be added simply by creating a new folder inside the `widgets/` directory.

---
DOM CONTEXT KNOWLEDGE LAYER
The project already includes a directory called:

`dom-context/`
This folder contains **HTML snapshots and DOM structure references for target webpages**.
These files should be treated as **reference context for generating extraction and automation scripts**.
The architecture should support referencing this context but **must not modify or generate these files**.
---
WEB AUTOMATION CAPABILITIES

The platform must support executing scripts inside webpages using Electron's:

webContents.executeJavaScript()

Automation scripts should support:
• navigation
• clicking elements
• filling forms
• triggering UI actions
• extracting structured data

Scripts must return **structured JSON results**.
---
IPC DESIGN
Renderer → Main

widget:run
widget:openPage
widget:fetchData

Main → Renderer

widget:taskComplete
widget:error
widget:windowClosed

Use a **centralized IPC router** so that IPC handlers remain scalable.
---
PROJECT STRUCTURE
Design a scalable project structure similar to:

main/
preload/
renderer/
widgets/
automation/
extraction/
dom-context/
utils/

Ensure responsibilities are clearly separated between layers.
---
You may configure package.json scripts to support the following commands:
npm run dev  → run Electron with Vite dev server  
npm start    → run Electron directly  
npm run build → build the React frontend
---
OUTPUT REQUIREMENTS
Before generating implementation code:

First provide:

1. recommended project folder structure
2. explanation of architecture layers
3. IPC communication design
4. widget plugin system design
5. explanation of how DOM context files are used

After approval, provide example implementations for:

• Electron main process
• preload bridge
• IPC router
• widget engine
• React widget component
• example widget module

---
IMPORTANT
This stage focuses **only on building the platform architecture**.
Actual widget functionalities will be implemented later and should integrate into this architecture without requiring major changes.
The system must be designed to support **many widgets in the future**.
